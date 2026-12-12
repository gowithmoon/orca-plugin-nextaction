// Thin Orca side of the startup plan: gathers the plan's input and executes
// its output. Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import type { Block, DbId } from "../../../orca.d.ts";
import { describeError } from "../../../shared/describe-error";
import type { NoteLanguage } from "../codec/names";
import {
  findAliasOwner,
  invokeBackend,
  invokeEditorCommand,
  invokeGroup,
} from "../orca-calls";
import { OrcaError } from "../orca-error";
import {
  nameAfterFailedRename,
  planStartup,
  type StartupAction,
  type StartupInput,
  type StartupPlan,
} from "./startup-plan";
import { renameTagAlias } from "./tag-alias";
import { type TagCache, writeTagCache } from "./tag-cache";
import type { TagSchema } from "./tag-schema";
import type { TagState } from "./tag-state";

/** The block with ID `id`, or `undefined` when there is none. */
async function readBlock(id: number): Promise<Block | undefined> {
  const block = (await invokeBackend("get-block", id)) as
    | Block
    | null
    | undefined;
  return block ?? undefined;
}

/** The block whose alias is `name`, or `undefined` when there is none. */
async function findTagBlock(name: string): Promise<Block | undefined> {
  const id = await findAliasOwner(name);
  return id === undefined ? undefined : readBlock(id);
}

/**
 * Creates the tag block, its alias and its property definitions as one undo
 * step. When a step after `insertBlock` fails, the inserted block is deleted
 * again, so no empty block without an alias is left behind. `invokeGroup`
 * takes back what the group wrote when it fails (group-failure), but that
 * was measured with `setRefData`, not `insertBlock`, so the delete stays.
 */
async function createTag(
  plan: StartupPlan<string>,
  tagName: string,
): Promise<DbId> {
  let tagBlockId: DbId | undefined;
  await invokeGroup(async () => {
    const id = await invokeEditorCommand(
      "core.editor.insertBlock",
      null,
      null,
      [{ t: "t", v: tagName }],
    );
    if (typeof id !== "number") {
      throw new OrcaError(`insertBlock returned ${JSON.stringify(id)}`);
    }
    try {
      // Succeeds with "" (tag-operations); documented to return an error
      // object when the name is taken.
      const aliasError = await invokeEditorCommand(
        "core.editor.createAlias",
        tagName,
        id,
      );
      if (aliasError) {
        throw new OrcaError(
          `createAlias "${tagName}" failed: ${JSON.stringify(aliasError)}`,
        );
      }
      await invokeEditorCommand("core.editor.setProperties", [id], plan.writes);
    } catch (error) {
      try {
        await invokeEditorCommand("core.editor.deleteBlocks", [id]);
      } catch (cleanup) {
        throw new OrcaError(
          `${describeError(error)}; deleting the new block ${id} also failed: ${describeError(cleanup)}`,
        );
      }
      throw error;
    }
    tagBlockId = id;
  });
  if (tagBlockId === undefined) {
    throw new OrcaError(`the tag block "${tagName}" was not created`);
  }
  return tagBlockId;
}

/** What startup settled on. */
export interface StartupOutcome<K extends string> {
  /**
   * Where the tag stands: `ready` (possibly with invalidated properties) or
   * `paused` because the takeover was refused or the block is the other
   * plugin tag's.
   */
  state: TagState<K>;
  /**
   * Set when the tag kept its name although the settings ask for another:
   * the name was changed while the plugin was off to one another block has
   * (`taken`), or renaming the tag failed (`failed`, #256). The caller writes
   * the name in use back to the settings and tells the user.
   */
  reverted?:
    | { requested: string; reason: "taken" }
    | { requested: string; reason: "failed"; error: string };
}

export interface StartupOptions {
  pluginName: string;
  /** The `setData` key of the tag's cache. */
  cacheKey: string;
  uiLanguage: NoteLanguage;
  /** This repo's cache of the tag, read by the caller. */
  cache: TagCache | undefined;
  /** The other plugin tag's block, if known (#253; `StartupInput`). */
  otherTag: StartupInput["otherTag"];
  /**
   * The load is being released: start no further write to the notes (#255).
   * A change already made is still recorded in the cache, which is what
   * finds the tag again after a rename.
   */
  stopped: () => boolean;
}

type ExistingAction<K extends string> = Extract<
  StartupAction<K>,
  { kind: "use" | "rename" | "revert" }
>;

/**
 * Finds or creates the tag of `schema` named `tagName` (renaming the cached
 * tag when the name was changed while the plugin was off, or keeping it when
 * that name is taken or the rename fails) and brings it to the planned
 * structure. Never takes over the other plugin tag's block. Throws an
 * `OrcaError` on failure, and before the next write to the notes once
 * `stopped()`.
 */
export async function runStartupPlan<K extends string>(
  schema: TagSchema<K>,
  tagName: string,
  options: StartupOptions,
): Promise<StartupOutcome<K>> {
  const { pluginName, cacheKey, uiLanguage, cache, otherTag } = options;
  const beforeWrite = () => {
    if (options.stopped()) {
      throw new OrcaError("the plugin is being released");
    }
  };

  /** Renames (for `rename`) and aligns an existing tag, used as `nameInUse`. */
  const alignExisting = async (
    plan: StartupPlan<K>,
    action: ExistingAction<K>,
    nameInUse: string,
  ): Promise<StartupOutcome<K>> => {
    // Nothing to write needs no editor, so a tag kept as it is stays usable
    // with no note panel open (#256).
    if (action.kind === "rename" || plan.writes.length > 0) {
      beforeWrite();
      // One undo step for the rename and the alignment (ARCHITECTURE §4).
      await invokeGroup(async () => {
        if (action.kind === "rename") {
          await renameTagAlias(action.tagBlockId, action.from, action.to);
          // Recorded at once, even when unloading: the cache is what finds
          // the renamed tag again (#255).
          await writeTagCache(pluginName, cacheKey, cache, {
            tagBlockId: action.tagBlockId,
            tagName: action.to,
          });
        }
        if (plan.writes.length > 0) {
          beforeWrite();
          await invokeEditorCommand(
            "core.editor.setProperties",
            [action.tagBlockId],
            plan.writes,
          );
        }
      });
    }
    // Recorded after alignment, so a takeover that failed half-way is
    // checked as a first takeover again next time.
    await writeTagCache(pluginName, cacheKey, cache, {
      tagBlockId: action.tagBlockId,
      tagName: nameInUse,
    });
    return {
      state: {
        kind: "ready",
        tagBlockId: action.tagBlockId,
        tagName: nameInUse,
        language: action.language,
        invalidated: action.invalidated,
      },
      ...(action.kind === "revert"
        ? { reverted: { requested: action.requested, reason: "taken" } }
        : {}),
    };
  };

  /**
   * Renaming the cached tag failed (#256): use it under the name it has now,
   * the old one (set back in the settings) or the new one if the rename went
   * through after all. Rethrows `error` when it is not the tag's any more.
   */
  const afterFailedRename = async (
    action: Extract<StartupAction<K>, { kind: "rename" }>,
    error: unknown,
  ): Promise<StartupOutcome<K>> => {
    const name = nameAfterFailedRename(action, {
      from: await findAliasOwner(action.from),
      to: await findAliasOwner(action.to),
    });
    const tagBlock =
      name === undefined ? undefined : await readBlock(action.tagBlockId);
    if (name === undefined || tagBlock === undefined) throw error;
    const plan = planStartup(schema, {
      tagName: name,
      tagBlock,
      cache,
      otherTag,
      uiLanguage,
    });
    if (
      plan.action.kind !== "use" ||
      plan.action.tagBlockId !== action.tagBlockId
    ) {
      throw error;
    }
    const outcome = await alignExisting(plan, plan.action, name);
    if (name === action.to) return outcome;
    return {
      ...outcome,
      reverted: {
        requested: action.to,
        reason: "failed",
        error: describeError(error),
      },
    };
  };

  try {
    const tagBlock = await findTagBlock(tagName);
    // Only needed when the name from the settings is not the cached tag's:
    // to rename the cached tag, or to keep it when the name is taken.
    const cachedBlock =
      cache !== undefined && tagBlock?.id !== cache.tagBlockId
        ? await readBlock(cache.tagBlockId)
        : undefined;
    const plan = planStartup(schema, {
      tagName,
      tagBlock,
      cache,
      cachedBlock,
      otherTag,
      uiLanguage,
    });
    const { action } = plan;
    switch (action.kind) {
      case "refuse":
        // Nothing is written, not even the cache: the tag is not ours.
        return {
          state: {
            kind: "paused",
            reason: "refused",
            tagName,
            language: action.language,
            conflicts: action.conflicts,
          },
        };
      case "otherTag":
        // Nothing is written: the block is the other plugin tag's.
        return { state: { kind: "paused", reason: "otherTag", tagName } };
      case "create": {
        beforeWrite();
        const tagBlockId = await createTag(plan, action.tagName);
        // Recorded even when unloading, so the new tag is found again.
        await writeTagCache(pluginName, cacheKey, cache, {
          tagBlockId,
          tagName,
        });
        return {
          state: {
            kind: "ready",
            tagBlockId,
            tagName,
            language: uiLanguage,
            invalidated: [],
          },
        };
      }
      case "rename":
        try {
          return await alignExisting(plan, action, tagName);
        } catch (error) {
          beforeWrite();
          return await afterFailedRename(action, error);
        }
      case "revert":
        // A kept tag keeps its name; the name from the settings is not used.
        return await alignExisting(plan, action, action.tagName);
      case "use":
        return await alignExisting(plan, action, tagName);
    }
  } catch (error) {
    throw error instanceof OrcaError
      ? error
      : new OrcaError(describeError(error));
  }
}
