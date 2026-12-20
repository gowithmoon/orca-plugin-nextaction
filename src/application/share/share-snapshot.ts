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

export interface MyDayShareItem
  extends ShareItem<"done" | "unfinished" | "skipped"> {
  readonly schedule?: MyDaySchedule;
}

export interface MyDayShareSnapshot {
  readonly kind: "my-day";
  readonly defaultTitle: string;
  readonly date: CalendarDate;
  readonly generatedAt: Date;
  readonly sections: readonly ShareSection<MyDayShareItem>[];
}

export type ShareSnapshot = MyDayShareSnapshot;
