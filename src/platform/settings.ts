// The single place where plugin settings are defined.
import { maxStartPreviewDays } from "../domain/blocking/start-preview-days";
import { defaultReminderTime } from "../domain/reminder/reminder";
import { defaultDayBoundary } from "../domain/time/logical-day";
import type { TimeOfDay } from "../domain/time/time-of-day";
import type { PluginSettingsSchema } from "../orca.d.ts";
import { t } from "../shared/l10n/l10n";
import {
  myDayLayoutLabel,
  myDayLayouts,
} from "../ui/views/my-day/my-day-layout-store";
import {
  projectLayoutLabel,
  projectLayouts,
} from "../ui/views/projects/project-layout-store";

/** Today at `time`, local: how a `time` setting holds a time of day. */
function localTime({ hours, minutes }: TimeOfDay): Date {
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export interface SettingDefinition {
  /**
   * What Orca shows in the settings page. A function so that `t()` runs after
   * `setupL10N` in `load`, not when this module is imported.
   */
  schema: () => PluginSettingsSchema[string];
  /**
   * Used when Orca holds no value. Needed for items without a `defaultValue`,
   * which Orca leaves `undefined` (spike: plugin-lifecycle-settings).
   */
  fallback?: unknown;
}

export type SettingsDefinition = Record<string, SettingDefinition>;

export const settingsDefinition = {
  // No `defaultValue` and no fallback: the default follows the interface
  // language at first start, is resolved where the tag is looked up and then
  // written back here, so it no longer follows the language (ADR 0002).
  taskTagName: {
    schema: () => ({
      label: t("Task tag name"),
      description: t("Changing it renames the tag; existing tasks keep it."),
      type: "string",
    }),
  },
  // As the task tag name (#143): no default here, resolved where the tag is
  // looked up and written back.
  projectTagName: {
    schema: () => ({
      label: t("Project tag name"),
      description: t("Changing it renames the tag; existing projects keep it."),
      type: "string",
    }),
  },
  // 5:00 shows in the settings page and fills an item without a value
  // (plugin-lifecycle-settings). A `time` item holds a whole `Date`; only its
  // local hours and minutes mean anything. Anything else still reads as 5:00
  // (infra/settings-day-boundary.ts).
  dayBoundary: {
    schema: () => ({
      label: t("Day boundary"),
      description: t("When a new day starts."),
      type: "time",
      defaultValue: localTime(defaultDayBoundary),
    }),
  },
  // 9:00 shows in the settings page and fills an item without a value, as
  // for the day boundary; anything else still reads as 9:00
  // (infra/settings-reminder-default-time).
  reminderDefaultTime: {
    schema: () => ({
      label: t("Reminder default time"),
      description: t("The time of day for the quick reminder options."),
      type: "time",
      defaultValue: localTime(defaultReminderTime),
    }),
  },
  // The layout the project details open in (#166): holds the choice's value,
  // an English key (project-board spike C); anything else reads as the tree
  // (ui/views/projects/project-layout-store.ts). Each load starts from it,
  // and a change overrides the layout in memory at once.
  projectDefaultLayout: {
    schema: () => ({
      label: t("Project view default layout"),
      type: "singleChoice",
      choices: projectLayouts.map((value) => ({
        label: projectLayoutLabel(value),
        value,
      })),
      defaultValue: projectLayouts[0],
    }),
  },
  // The layout the My Day view opens in (#197), beside the project view's:
  // holds the choice's value, an English key; anything else reads as the
  // timeline layout (ui/views/my-day/my-day-layout-store.ts). Each load
  // starts from it, and a change overrides the layout in memory at once.
  myDayDefaultLayout: {
    schema: () => ({
      label: t("My Day default layout"),
      type: "singleChoice",
      choices: myDayLayouts.map((value) => ({
        label: myDayLayoutLabel(value),
        value,
      })),
      defaultValue: myDayLayouts[0],
    }),
  },
  // Read through startPreviewDaysFrom (infra/settings-start-preview-days.ts).
  startPreviewDays: {
    schema: () => ({
      label: t("Start preview days"),
      description: t(
        "Tasks starting within this many days show up in Next actions early. 0–${max}; 0 means today only.",
        { max: String(maxStartPreviewDays) },
      ),
      type: "number",
      defaultValue: 0,
    }),
  },
  // The user's AI instructions (#203): read through
  // createSettingsAiInstructions (infra/settings-ai-instructions.ts), a block
  // ID or ((ID)); anything else names no block. Read on every AI request.
  aiInstructions: {
    schema: () => ({
      label: t("AI instructions block"),
      description: t(
        "A block ID or ((ID)). It and what is below go with every AI request to the AI service set up in Orca.",
      ),
      type: "string",
    }),
  },
} satisfies SettingsDefinition;

export type SettingKey = keyof typeof settingsDefinition;
export type Settings = Readonly<Partial<Record<SettingKey, unknown>>>;

/** Hands the schema to Orca. Skipped when there is nothing to define. */
export async function applySettingsSchema(
  pluginName: string,
  definition: SettingsDefinition,
): Promise<void> {
  const entries = Object.entries(definition);
  if (entries.length === 0) return;
  const schema: PluginSettingsSchema = Object.fromEntries(
    entries.map(([key, item]) => [key, item.schema()]),
  );
  await orca.plugins.setSettingsSchema(pluginName, schema);
}

/** Reads current values; call after `applySettingsSchema`. */
export function readSettings(
  pluginName: string,
  definition: SettingsDefinition,
): Settings {
  const stored = orca.state.plugins[pluginName]?.settings ?? {};
  return Object.fromEntries(
    Object.entries(definition).map(([key, item]) => [
      key,
      stored[key] ?? item.fallback,
    ]),
  ) as Settings;
}

/**
 * Sets one setting of this repo. `setSettings` replaces the whole object
 * (plugin-lifecycle-settings spike), so the others are carried over; the
 * settings subscription fires once for this write, before it returns.
 */
export async function writeSetting(
  pluginName: string,
  key: SettingKey,
  value: unknown,
): Promise<void> {
  const stored = orca.state.plugins[pluginName]?.settings ?? {};
  await orca.plugins.setSettings("repo", pluginName, {
    ...stored,
    [key]: value,
  });
}
