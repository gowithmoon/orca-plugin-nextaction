import type { TaskId } from "../../domain/task/task";
import type { ShareSnapshot } from "./share-snapshot";

export interface ShareEdits {
  readonly hiddenTaskIds: ReadonlySet<TaskId>;
  readonly title: string;
  readonly note: string;
}

export type EditedShareSnapshot = ShareSnapshot & {
  readonly title: string;
  readonly note: string;
};

export function applyShareEdits(
  snapshot: ShareSnapshot,
  edits: ShareEdits,
): EditedShareSnapshot {
  return {
    ...snapshot,
    title: edits.title.trim() || snapshot.defaultTitle,
    note: edits.note.trim(),
    sections: snapshot.sections.map((section) => ({
      ...section,
      items: section.items.filter(
        (item) => !edits.hiddenTaskIds.has(item.taskId),
      ),
    })),
  };
}
