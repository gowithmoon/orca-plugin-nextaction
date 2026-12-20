import type { TaskId } from "../../domain/task/task";
import {
  type MyDayShareItem,
  type ShareCardItems,
  type ShareSnapshot,
  shareCardItems,
} from "./share-snapshot";

export interface ShareEdits {
  readonly hiddenTaskIds: ReadonlySet<TaskId>;
  readonly title: string;
  readonly note: string;
}

export type EditedShareSnapshot = ShareSnapshot & {
  readonly title: string;
  readonly note: string;
  readonly card: ShareCardItems<MyDayShareItem>;
};

export function applyShareEdits(
  snapshot: ShareSnapshot,
  edits: ShareEdits,
): EditedShareSnapshot {
  const sections = snapshot.sections.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => !edits.hiddenTaskIds.has(item.taskId),
    ),
  }));
  return {
    ...snapshot,
    title: edits.title.trim() || snapshot.defaultTitle,
    note: edits.note.trim(),
    sections,
    card: shareCardItems(sections),
  };
}
