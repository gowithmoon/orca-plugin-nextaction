import type { ProjectProgress } from "../../domain/project/progress";
import type { ProjectStatus } from "../../domain/project/project";
import type { RecurrenceRule } from "../../domain/recurrence/recurrence";
import type { FullReviewStepId } from "../../domain/review/review-steps";
import type { Distributions } from "../../domain/stats/distributions";
import type { NowCounts } from "../../domain/stats/now-counts";
import type { StatsPeriod } from "../../domain/stats/stats-period";
import type { CustomPropertyValue } from "../../domain/task/custom-property";
import type { MyDaySchedule } from "../../domain/task/my-day";
import type {
  CalendarDate,
  Task,
  TaskId,
  TaskStatus,
} from "../../domain/task/task";

export type ShareMark =
  | "inbox"
  | "done"
  | "unfinished"
  | "skipped"
  | "doing"
  | "waiting"
  | "someday"
  | "todo";

export interface ShareItem<Mark extends ShareMark = ShareMark> {
  readonly taskId: TaskId;
  readonly name: string;
  readonly mark: Mark;
}

export interface ShareSection<Item extends ShareItem> {
  readonly heading?: string;
  readonly items: readonly Item[];
}

export interface ShareCardItems<Item extends ShareItem> {
  readonly sections: readonly ShareSection<Item>[];
  readonly remaining: number;
}

export function shareCardItems<Item extends ShareItem>(
  sections: readonly ShareSection<Item>[],
): ShareCardItems<Item> {
  let slots = 12;
  let remaining = 0;
  const visible = sections.flatMap((section) => {
    const items = section.items.slice(0, slots);
    slots -= items.length;
    remaining += section.items.length - items.length;
    return items.length ? [{ ...section, items }] : [];
  });
  return { sections: visible, remaining };
}

export interface MyDayShareItem
  extends ShareItem<"done" | "unfinished" | "skipped"> {
  readonly schedule?: MyDaySchedule;
}

export interface ShareSnapshotBase<Item extends ShareItem> {
  readonly defaultTitle: string;
  readonly generatedAt: Date;
  readonly sections: readonly ShareSection<Item>[];
}

export interface MyDayShareSnapshot extends ShareSnapshotBase<MyDayShareItem> {
  readonly kind: "my-day";
  readonly date: CalendarDate;
}

export interface NextActionsShareItem extends ShareItem<"doing" | "todo"> {
  readonly projectName: string | null;
  readonly due: {
    readonly date: CalendarDate;
    readonly overdue: boolean;
  } | null;
}

export interface NextActionsShareSnapshot
  extends ShareSnapshotBase<NextActionsShareItem> {
  readonly kind: "next-actions";
  readonly date: CalendarDate;
  readonly filterDescription: string;
  readonly total: number;
}

export interface StatsShareSnapshot extends ShareSnapshotBase<never> {
  readonly kind: "stats";
  readonly sections: readonly [];
  readonly period: Omit<StatsPeriod, "cells">;
  readonly periodLine: string;
  readonly totals: { readonly completions: number; readonly skips: number };
  readonly cells: readonly {
    readonly first: CalendarDate;
    readonly last: CalendarDate;
    readonly completions: number;
    readonly skips: number;
  }[];
  readonly distributions: Distributions;
  readonly now?: NowCounts;
}

export type ProjectShareItem = ShareItem<TaskStatus>;

export interface ProjectShareTaskCounts {
  readonly done: number;
  readonly total: number;
}

export interface ProjectShareSnapshot
  extends ShareSnapshotBase<ProjectShareItem> {
  readonly kind: "project";
  readonly date: CalendarDate;
  readonly status: ProjectStatus;
  readonly goal: string | null;
  readonly progress: ProjectProgress;
  readonly taskCounts: ProjectShareTaskCounts;
}

export interface TaskShareCustomProperty {
  readonly name: string;
  readonly value:
    | Exclude<CustomPropertyValue, { kind: "blockRefs" }>
    | { readonly kind: "blockRefs"; readonly value: readonly string[] };
}

export interface TaskShareSnapshot
  extends ShareSnapshotBase<ShareItem<TaskStatus>>,
    Pick<
      Task,
      "importance" | "urgency" | "effort" | "contexts" | "tags" | "note"
    > {
  readonly kind: "task";
  readonly taskId: TaskId;
  readonly date: CalendarDate;
  readonly status: TaskStatus;
  readonly customProperties: readonly TaskShareCustomProperty[];
  readonly projectName: string | null;
  readonly parentTaskName: string | null;
  readonly timing:
    | { readonly kind: "completed"; readonly day: CalendarDate }
    | {
        readonly kind: "due";
        readonly day: CalendarDate;
        readonly overdue: boolean;
      }
    | null;
  readonly recurrence: {
    readonly rule: RecurrenceRule;
    readonly completions?: {
      readonly count: number;
      readonly latestDay: CalendarDate;
    };
  } | null;
  readonly subtaskCounts: { readonly done: number; readonly total: number };
}

export interface ReviewShareSnapshot
  extends ShareSnapshotBase<ShareItem<"done">> {
  readonly kind: "review";
  readonly date: CalendarDate;
  readonly period: { readonly first: CalendarDate; readonly days: number };
  readonly handledTasks: number;
  readonly completedTasks: number;
  readonly handledSteps: readonly {
    readonly step: Exclude<FullReviewStepId, "summary">;
    readonly count: number;
  }[];
  readonly aiSummary?: string;
}

export type ShareSnapshotsByKind = {
  review: ReviewShareSnapshot;
  stats: StatsShareSnapshot;
  "my-day": MyDayShareSnapshot;
  project: ProjectShareSnapshot;
  task: TaskShareSnapshot;
  "next-actions": NextActionsShareSnapshot;
};

export type ShareSnapshot = ShareSnapshotsByKind[keyof ShareSnapshotsByKind];
