import type { MyDaySchedule } from "../../domain/task/my-day";
import type { CalendarDate, TaskId } from "../../domain/task/task";

export type ShareMark =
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
  /** The count matching the filter, or the visible count after edits. */
  readonly total: number;
}

export type ShareSnapshotsByKind = {
  "my-day": MyDayShareSnapshot;
  "next-actions": NextActionsShareSnapshot;
};

export type ShareSnapshot = ShareSnapshotsByKind[keyof ShareSnapshotsByKind];
