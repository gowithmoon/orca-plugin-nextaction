import type { TaskId } from "../../domain/task/task";
import {
  type ShareCardItems,
  type ShareItem,
  type ShareSection,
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

function editSections<Item extends ShareItem>(
  original: readonly ShareSection<Item>[],
  hidden: ReadonlySet<TaskId>,
) {
  const sections = original.map((section) => ({
    ...section,
    items: section.items.filter((item) => !hidden.has(item.taskId)),
  }));
  return { sections, card: shareCardItems(sections) };
}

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
  if (snapshot.kind === "next-actions") {
    const edited = editSections(snapshot.sections, edits.hiddenTaskIds);
    return {
      ...snapshot,
      ...edited,
      title,
      note,
      total: edited.sections.reduce(
        (count, section) => count + section.items.length,
        0,
      ),
    };
  }
  const edited = editSections(snapshot.sections, edits.hiddenTaskIds);
  return { ...snapshot, ...edited, title, note };
}
