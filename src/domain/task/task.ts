// The task model and the rules for interpreting what the notes hold
// (GLOSSARY: Status, Importance, Urgency, Effort, Start, Due). Pure; no Orca types.
import type { RecurrenceRead } from "../recurrence/recurrence";
import type { ReminderRead } from "../reminder/reminder";
import type { ReviewRead } from "../review/review";
import type { CalendarDate } from "../time/calendar-days";
import type { CustomPropertyValues } from "./custom-property";
import type { StandingScheduleRead } from "./standing-schedule";

// Defined with the calendar arithmetic, so domain/time depends on nothing
// else in domain (#249). Re-exported so existing imports keep working; new
// code imports it from domain/time/calendar-days.
export type { CalendarDate };

/** Identifies a task. It is the ID of the task's (source) block. */
export type TaskId = number;

export const taskStatuses = [
  "inbox",
  "todo",
  "doing",
  "waiting",
  "someday",
  "done",
] as const;
export type TaskStatus = (typeof taskStatuses)[number];

/**
 * How several dependencies are met (GLOSSARY: 依赖模式): every one ("all"),
 * or at least one ("any").
 */
export const dependencyModes = ["all", "any"] as const;
export type DependencyMode = (typeof dependencyModes)[number];

/** Importance, urgency or effort: an integer from 1 to 7. */
export const ratings = [1, 2, 3, 4, 5, 6, 7] as const;
export type Rating = (typeof ratings)[number];
export type Importance = Rating;
export type Urgency = Rating;
export type Effort = Rating;

/** A task's start and due dates, `null` when it lacks one. */
export interface TaskDates {
  readonly start: CalendarDate | null;
  readonly due: CalendarDate | null;
}

/**
 * Something in the notes that could not be taken at face value. The task
 * still reads with a fallback; the original value is kept for the user.
 */
export interface DataAnomaly {
  readonly property: "status";
  /** The value as found in the notes; `null` when it was empty. */
  readonly value: unknown;
}

export interface Task {
  readonly id: TaskId;
  /** The block's own text, without tags or property values. */
  readonly text: string;
  /**
   * The text Orca keeps for the block, its tags and tag property values
   * joined in (tag-operations); empty when it cannot be read. Only for
   * searching (#112): no rule of the plugin reads it.
   */
  readonly searchText: string;
  readonly status: TaskStatus;
  readonly importance: Importance;
  /** How soon it needs moving, apart from any due date (GLOSSARY: 紧急度). */
  readonly urgency: Urgency;
  readonly effort: Effort;
  readonly start: CalendarDate | null;
  readonly due: CalendarDate | null;
  readonly contexts: readonly string[];
  /**
   * The Orca tags put on the block itself (GLOSSARY: 标签), by name, in the
   * order of the block, each once; never the task tag or the project tag.
   * Read-only: tags are put on and taken off in Orca (ADR 0028).
   */
  readonly tags: readonly string[];
  readonly note: string | null;
  /**
   * Its subtasks are done one after another, in note order (GLOSSARY:
   * 顺序执行). Off unless the notes hold it switched on.
   */
  readonly sequential: boolean;
  /**
   * The tasks this one waits for (GLOSSARY: 依赖), by the IDs of their
   * (source) blocks, in the order the notes hold them. A target that is no
   * longer a task (a stale dependency) is still listed; the task graph tells.
   */
  readonly dependencies: readonly TaskId[];
  /**
   * Whether every dependency must be met or one is enough (GLOSSARY:
   * 依赖模式); "all" unless the notes hold "any".
   */
  readonly dependencyMode: DependencyMode;
  /**
   * How many logical days after its dependencies are met the task is let in
   * (GLOSSARY: 依赖延迟): a whole number of days, 0 for none.
   */
  readonly dependencyDelay: number;
  /** When the block was created; read-only, it orders the inbox. */
  readonly created: Date;
  /**
   * Its recurrence rule as read (GLOSSARY: 重复规则): none, a rule (a
   * recurring task), or one this plugin cannot read.
   */
  readonly recurrence: RecurrenceRead;
  /**
   * Its review plan as read (GLOSSARY: 回顾周期, 指定回顾日): none, a plan,
   * or one this plugin cannot read.
   */
  readonly review: ReviewRead;
  /**
   * Its reminders as read (GLOSSARY: 提醒): none, a list, or one this plugin
   * cannot read.
   */
  readonly reminders: ReminderRead;
  /**
   * Its standing schedule as read (GLOSSARY: 常设排期): none, one, or one
   * this plugin cannot read.
   */
  readonly standingSchedule: StandingScheduleRead;
  /**
   * Its custom property values (GLOSSARY: 自定义属性), by property name, for
   * the properties the task tag defines. A record only: no rule reads it.
   */
  readonly customProperties: CustomPropertyValues;
  readonly anomalies: readonly DataAnomaly[];
}

/**
 * What a task's descendants take from it as an ancestor task: its importance
 * and urgency, which the score inherits (GLOSSARY: 评分, ADR 0019).
 */
export type AncestorRatings = Pick<Task, "importance" | "urgency">;

/** What the notes hold for a task, already translated into domain terms. */
export interface TaskInNotes {
  id: TaskId;
  text: string;
  searchText: string;
  status: {
    /** The status the note value stands for, if it is one. */
    key: TaskStatus | undefined;
    /** The value as found in the notes; `null` when empty. */
    value: unknown;
  };
  /** A number, or `null` when the notes hold none. */
  importance: number | null;
  urgency: number | null;
  effort: number | null;
  start: CalendarDate | null;
  due: CalendarDate | null;
  contexts: readonly string[];
  tags: readonly string[];
  note: string | null;
  sequential: boolean;
  dependencies: readonly TaskId[];
  dependencyMode: DependencyMode;
  /** A number, or `null` when the notes hold none. */
  dependencyDelay: number | null;
  created: Date;
  recurrence: RecurrenceRead;
  review: ReviewRead;
  reminders: ReminderRead;
  standingSchedule: StandingScheduleRead;
  customProperties: CustomPropertyValues;
}

/** Importance, urgency and effort default to 4 (GLOSSARY). */
export const defaultRating: Rating = 4;

/**
 * The notes hold an empty or unknown status for the task: it reads as inbox,
 * but no status of the plugin is stored yet.
 */
export function hasStatusAnomaly(task: Pick<Task, "anomalies">): boolean {
  return task.anomalies.some((anomaly) => anomaly.property === "status");
}

/**
 * A dependency delay as whole days: one that is empty, negative or not a
 * whole number reads as 0 (#77), so data spoilt by hand never holds a task
 * back.
 */
function delayDays(value: number | null): number {
  return value !== null && Number.isInteger(value) && value > 0 ? value : 0;
}

/** An integer from 1 to 7: importance, urgency or effort. */
export function isRating(value: number | null): value is Rating {
  return value !== null && (ratings as readonly number[]).includes(value);
}

/**
 * Reads a task from what the notes hold. An empty or unknown status reads as
 * inbox and is recorded as an anomaly; an importance, urgency or effort that
 * is empty, not an integer, or outside 1–7 reads as 4. Nothing is written back.
 */
export function taskFromNotes(input: TaskInNotes): Task {
  const anomalies: DataAnomaly[] = [];
  if (input.status.key === undefined) {
    anomalies.push({ property: "status", value: input.status.value });
  }
  return {
    id: input.id,
    text: input.text,
    searchText: input.searchText,
    status: input.status.key ?? "inbox",
    importance: isRating(input.importance) ? input.importance : defaultRating,
    urgency: isRating(input.urgency) ? input.urgency : defaultRating,
    effort: isRating(input.effort) ? input.effort : defaultRating,
    start: input.start,
    due: input.due,
    contexts: [...input.contexts],
    tags: [...input.tags],
    note: input.note,
    sequential: input.sequential,
    dependencies: [...input.dependencies],
    dependencyMode: input.dependencyMode,
    dependencyDelay: delayDays(input.dependencyDelay),
    created: input.created,
    recurrence: input.recurrence,
    review: input.review,
    reminders: input.reminders,
    standingSchedule: input.standingSchedule,
    customProperties: input.customProperties,
    anomalies,
  };
}
