import type { NoteLanguage } from "../infra/orca/codec/names";
import type { RenamePlan } from "../infra/orca/schema/rename-plan";
import {
  runStartupPlan,
  type StartupOutcome,
} from "../infra/orca/schema/run-startup-plan";
import { applyRename } from "../infra/orca/schema/tag-alias";
import { readTagCache } from "../infra/orca/schema/tag-cache";
import { resolveTagName } from "../infra/orca/schema/tag-name";
import type { TagSchema } from "../infra/orca/schema/tag-schema";
import type { TagState } from "../infra/orca/schema/tag-state";
import { describeError } from "../shared/describe-error";
import type { FeatureContext } from "./bootstrap";
import { type SettingKey, writeSetting } from "./settings";

/** Text settings change on every keystroke; act once typing has stopped. */
const settleMs = 1000;

const isBlank = (value: unknown) =>
  typeof value !== "string" || value.trim() === "";

/**
 * What the user is told about one tag. Each tag words its own messages, so
 * every `t()` key stays a literal (tests/translations.test.ts).
 */
export interface TagMessages {
  listenerFailed(reason: string): string;
  setupFailed(name: string, reason: string): string;
  /** Renaming to `requested` failed; the tag kept `name` (#256). */
  renameKept(requested: string, name: string, reason: string): string;
  empty(name: string): string;
  taken(requested: string, name: string): string;
  /** `name` is the other plugin tag's (#253). */
  otherTag(name: string): string;
  /** `properties` are the conflicting property names, as on the tag. */
  refused(name: string, properties: string): string;
  invalidated(name: string, properties: string): string;
}

/**
 * Runs the settles of both plugin tags one at a time (#253): a tag looks at
 * the other's block before taking one over, so two tags starting at once
 * could otherwise both take over the same block.
 */
export interface TagQueue {
  /** Runs `task` after every task queued before it; `task` must not reject. */
  run(task: () => Promise<void>): void;
  /** Settles once every task queued so far has run. */
  idle(): Promise<void>;
}

export function createTagQueue(): TagQueue {
  let tail: Promise<void> = Promise.resolve();
  return {
    run(task) {
      tail = tail.then(task);
    },
    idle: () => tail,
  };
}

export interface TagLifecycleOptions<K extends string> {
  schema: TagSchema<K>;
  /** The setting holding the tag name. */
  settingKey: Extract<SettingKey, "taskTagName" | "projectTagName">;
  /** The `setData` key of the tag's cache. */
  cacheKey: string;
  messages: TagMessages;
  /** Names the tag in console output. */
  logName: string;
  /**
   * The other plugin tag, whose block this one never takes over (#253): its
   * state, and the `setData` key of its cache for before it has started.
   */
  otherTag: { state: () => TagState<string>; cacheKey: string };
  /** Shared with the other plugin tag. */
  queue: TagQueue;
}

export interface TagLifecycle<K extends string> {
  /** Where the tag stands now; read on every call. */
  state(): TagState<K>;
  /** Called after every change of `state()`; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /**
   * Finds or creates the tag and aligns it, then follows renames in the
   * settings until unload (ADR 0002).
   */
  load(context: FeatureContext, uiLanguage: NoteLanguage): Promise<void>;
}

/**
 * The startup and rename mechanism of one plugin tag (#141). Every tag has
 * its own setting, cache and state; a failure, a refused takeover or
 * invalidated properties of one are reported to the user but do not fail the
 * load or touch another tag, so the settings page stays usable (e.g. to pick
 * another name).
 */
export function createTagLifecycle<K extends string>(
  options: TagLifecycleOptions<K>,
): TagLifecycle<K> {
  const { schema, settingKey, cacheKey, messages, logName, otherTag, queue } =
    options;
  let state: TagState<K> = { kind: "paused", reason: "starting" };
  const listeners = new Set<() => void>();
  /** Property names as they appear on the tag, for messages. */
  const namesOnTag = (keys: readonly K[], language: NoteLanguage) =>
    keys.map((key) => schema.propertyName(key, language)).join(", ");
  /**
   * Called after every assignment to `state`: startup (which passes through
   * `starting`), its outcome (alignment, invalidated properties, refusal,
   * failure) and renames.
   */
  const stateChanged = (pluginName: string) => {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        // Kept for the stack; the notice tells the user.
        console.error(`[nextaction] ${logName} state listener failed`, error);
        orca.notify("error", messages.listenerFailed(describeError(error)), {
          title: pluginName,
        });
      }
    }
  };

  /**
   * The other plugin tag's block (#253): the one it uses when ready; none
   * while it is refused or on another tag's block; otherwise (starting or
   * failed) the one in its cache, which counts only while it still has the
   * cached name.
   */
  const otherTagBlock = async (pluginName: string) => {
    const other = otherTag.state();
    if (other.kind === "ready") return { tagBlockId: other.tagBlockId };
    if (other.reason === "refused" || other.reason === "otherTag") {
      return undefined;
    }
    return readTagCache(pluginName, otherTag.cacheKey);
  };

  /**
   * Startup: find, recover, create or align the tag, and report on it.
   * Returns the setting as startup left it (what it read, or what it wrote
   * back), so a change the user made meanwhile is followed up (#254).
   */
  const start = async (
    { pluginName, settings, releasing }: FeatureContext,
    uiLanguage: NoteLanguage,
  ): Promise<unknown> => {
    // The block last known as the tag stays known while paused (#224).
    const previousId = "tagBlockId" in state ? state.tagBlockId : undefined;
    state = { kind: "paused", reason: "starting", tagBlockId: previousId };
    stateChanged(pluginName);
    const setting = settings()[settingKey];
    const cache = await readTagCache(pluginName, cacheKey);
    const otherBlock = await otherTagBlock(pluginName);
    let tagName = resolveTagName(schema, setting, uiLanguage, cache);
    let outcome: StartupOutcome<K>;
    try {
      outcome = await runStartupPlan(schema, tagName, {
        pluginName,
        cacheKey,
        uiLanguage,
        cache,
        otherTag: otherBlock,
        stopped: releasing,
      });
    } catch (error) {
      // Stopped for unload (#255): nothing more is written or reported.
      if (releasing()) return setting;
      state = {
        kind: "paused",
        reason: "failed",
        tagBlockId: previousId ?? cache?.tagBlockId,
      };
      stateChanged(pluginName);
      orca.notify(
        "error",
        messages.setupFailed(tagName, describeError(error)),
        { title: pluginName },
      );
      return setting;
    }
    if (releasing()) return setting;
    state = outcome.state;
    stateChanged(pluginName);
    const { reverted } = outcome;
    // The tag kept its own name although the settings ask for another: the
    // name is taken, or renaming failed (ADR 0002).
    if (reverted && state.kind === "ready") tagName = state.tagName;
    // A name typed while starting is not overwritten: it is renamed to once
    // startup is done (#254).
    const settingKept = settings()[settingKey] === setting;
    let settled = setting;
    // The name is settled only now, so the default (or the cached name) is
    // written back after the tag is, and from then on no longer follows the
    // interface language. A name the user typed is left as it is, unless it
    // had to be set back.
    if (settingKept && (isBlank(setting) || reverted)) {
      try {
        await writeSetting(pluginName, settingKey, tagName);
        settled = tagName;
      } catch (error) {
        console.warn(
          `[${pluginName}] could not write the ${logName} name: ${describeError(error)}`,
        );
      }
    }
    if (releasing()) return settled;
    if (reverted && settingKept) {
      if (reverted.reason === "taken") {
        orca.notify("warn", messages.taken(reverted.requested, tagName), {
          title: pluginName,
        });
      } else {
        orca.notify(
          "error",
          messages.renameKept(reverted.requested, tagName, reverted.error),
          { title: pluginName },
        );
      }
    }
    // Reported on every start until the user resolves it (ADR 0008).
    if (state.kind === "paused" && state.reason === "refused") {
      orca.notify(
        "error",
        messages.refused(tagName, namesOnTag(state.conflicts, state.language)),
        { title: pluginName },
      );
    } else if (state.kind === "paused" && state.reason === "otherTag") {
      orca.notify("error", messages.otherTag(tagName), { title: pluginName });
    } else if (state.kind === "ready" && state.invalidated.length > 0) {
      orca.notify(
        "warn",
        messages.invalidated(
          tagName,
          namesOnTag(state.invalidated, state.language),
        ),
        { title: pluginName },
      );
    }
    return settled;
  };

  /** The name in the settings has stopped changing: rename, revert or retry. */
  const settle = async (context: FeatureContext, uiLanguage: NoteLanguage) => {
    const { pluginName, settings, releasing } = context;
    if (releasing()) return;
    const requested = settings()[settingKey];
    if (state.kind !== "ready") {
      // No tag in use yet (refused, on the other tag's block, or failed): a
      // new name is looked up as at startup. The refused name itself is not
      // looked up again.
      if (state.kind === "paused" && state.reason === "starting") return;
      if (
        (state.reason === "refused" || state.reason === "otherTag") &&
        resolveTagName(schema, requested, uiLanguage) === state.tagName
      ) {
        return;
      }
      await start(context, uiLanguage);
      return;
    }
    const current = { tagBlockId: state.tagBlockId, tagName: state.tagName };
    let plan: RenamePlan;
    try {
      plan = await applyRename(
        pluginName,
        cacheKey,
        current,
        requested,
        releasing,
      );
    } catch (error) {
      if (releasing()) return;
      // Whether the alias was renamed is unknown. The new name passed the
      // checks, so startup settles it: by name, by rename recovery, or by
      // keeping the old name and telling the user (#256).
      console.warn(
        `[${pluginName}] ${logName} rename failed, starting again: ${describeError(error)}`,
      );
      await start(context, uiLanguage);
      return;
    }
    if (releasing()) return;
    switch (plan.kind) {
      case "none":
        return;
      case "rename":
        // Readers call `state()` every time, so they see it at once.
        if (state.kind === "ready" && state.tagBlockId === current.tagBlockId) {
          state = { ...state, tagName: plan.to };
          stateChanged(pluginName);
        }
        return;
      case "revert":
        try {
          // This write comes back through the subscription as "none".
          await writeSetting(pluginName, settingKey, plan.tagName);
        } catch (error) {
          // The tag keeps its name either way; the notice below still applies.
          console.warn(
            `[${pluginName}] could not set the ${logName} name back: ${describeError(error)}`,
          );
        }
        orca.notify(
          "warn",
          plan.reason === "empty"
            ? messages.empty(plan.tagName)
            : messages.taken(plan.requested, plan.tagName),
          { title: pluginName },
        );
        return;
    }
  };

  return {
    state: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async load(context, uiLanguage) {
      const startedWith = await start(context, uiLanguage);
      const { pluginName, registry, settings, releasing } = context;
      const pluginState = orca.state.plugins[pluginName];
      if (!pluginState) return;
      // One settle at a time across both tags, in order, so renames and
      // takeovers never overlap. Unload waits for the settle under way
      // (#255); recorded before the subscription, so it is released after it
      // and its timers.
      registry.add(`${pluginName}.${cacheKey}Renames`, () => queue.idle());
      let cancelPending: (() => void) | undefined;
      const schedule = () => {
        cancelPending?.();
        cancelPending = registry.timeout(() => {
          cancelPending = undefined;
          if (releasing()) return;
          queue.run(() =>
            settle(context, uiLanguage).catch((error: unknown) => {
              console.error(`[${pluginName}] ${logName} rename failed`, error);
            }),
          );
        }, settleMs);
      };
      registry.subscribe(pluginState, schedule);
      // The name was changed while starting (#254).
      if (settings()[settingKey] !== startedWith) schedule();
    },
  };
}
