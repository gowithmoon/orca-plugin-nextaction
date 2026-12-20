import type { TaskId } from "../../domain/task/task";
import {
  type ShareCardItems,
  type ShareSnapshot,
  type ShareSnapshotsByKind,
  shareCardItems,
} from "./share-snapshot";

export interface ShareEdits {
  readonly hiddenTaskIds: ReadonlySet<TaskId>;
  readonly title: string;
  readonly note: string;
}

type ShareKind = keyof ShareSnapshotsByKind;

type EditedSharesByKind = {
  [Kind in ShareKind]: ShareSnapshotsByKind[Kind] & {
    readonly title: string;
    readonly note: string;
    readonly card: ShareCardItems<
      ShareSnapshotsByKind[Kind]["sections"][number]["items"][number]
    >;
  };
};

export type EditedShareSnapshot<Kind extends ShareKind = ShareKind> =
  EditedSharesByKind[Kind];

export function applyShareEdits<Snapshot extends ShareSnapshot>(
  snapshot: Snapshot,
  edits: ShareEdits,
): EditedShareSnapshot<Snapshot["kind"]>;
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
