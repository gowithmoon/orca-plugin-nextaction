import type { TaskId } from "../../domain/task/task";
import {
  type ShareCardItems,
  type ShareSnapshot,
  type ShareSnapshotsByKind,
  shareCardItems,
} from "./share-snapshot";
import {
  type StatsShareCardData,
  statsShareCardData,
} from "./stats-share-card-data";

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
    readonly card: Kind extends "stats"
      ? StatsShareCardData
      : ShareCardItems<
          ShareSnapshotsByKind[Kind]["sections"][number]["items"][number]
        >;
  };
};

export type EditedShareSnapshot<Kind extends ShareKind = ShareKind> = Extract<
  EditedSharesByKind[ShareKind],
  { readonly kind: Kind }
>;

export function applyShareEdits<Snapshot extends ShareSnapshot>(
  snapshot: Snapshot,
  edits: ShareEdits,
): EditedShareSnapshot<Snapshot["kind"]>;
export function applyShareEdits(
  snapshot: ShareSnapshot,
  edits: ShareEdits,
): EditedShareSnapshot {
  const title = edits.title.trim() || snapshot.defaultTitle;
  const note = edits.note.trim();
  if (snapshot.kind === "stats") {
    return { ...snapshot, title, note, card: statsShareCardData(snapshot) };
  }
  const sections = snapshot.sections.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => !edits.hiddenTaskIds.has(item.taskId),
    ),
  }));
  return {
    ...snapshot,
    title,
    note,
    sections,
    card: shareCardItems(sections),
  };
}
