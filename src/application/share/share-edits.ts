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
  readonly shareNote: string;
  readonly includeCustomProperties: boolean;
}

type ShareKind = keyof ShareSnapshotsByKind;

type EditedSharesByKind = {
  [Kind in ShareKind]: ShareSnapshotsByKind[Kind] & {
    readonly title: string;
    readonly shareNote: string;
    readonly card: Kind extends "stats"
      ? StatsShareCardData
      : ShareCardItems<
          ShareSnapshotsByKind[Kind]["sections"][number]["items"][number]
        >;
  };
};

export type EditedShareSnapshot<Kind extends ShareKind = ShareKind> =
  Kind extends ShareKind ? EditedSharesByKind[Kind] : never;

function visibleSections<Item extends ShareItem>(
  sections: readonly ShareSection<Item>[],
  hiddenTaskIds: ReadonlySet<TaskId>,
): readonly ShareSection<Item>[] {
  return sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => !hiddenTaskIds.has(item.taskId)),
  }));
}

function editSections<Item extends ShareItem>(
  original: readonly ShareSection<Item>[],
  hidden: ReadonlySet<TaskId>,
) {
  const sections = visibleSections(original, hidden);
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
  const content = {
    title: edits.title.trim() || snapshot.defaultTitle,
    shareNote: edits.shareNote.trim(),
  };
  if (snapshot.kind === "stats") {
    return { ...snapshot, ...content, card: statsShareCardData(snapshot) };
  }
  if (snapshot.kind === "task") {
    return {
      ...snapshot,
      customProperties: edits.includeCustomProperties
        ? snapshot.customProperties
        : [],
      ...editSections(snapshot.sections, edits.hiddenTaskIds),
      ...content,
    };
  }
  if (snapshot.kind === "project") {
    const sections = visibleSections(snapshot.sections, edits.hiddenTaskIds);
    const open = sections.map(({ items, ...section }) => ({
      ...section,
      items: items.filter(({ mark }) => mark !== "done"),
    }));
    return {
      ...snapshot,
      ...content,
      sections,
      card: shareCardItems(open),
    };
  }
  if (snapshot.kind === "next-actions") {
    const edited = editSections(snapshot.sections, edits.hiddenTaskIds);
    return {
      ...snapshot,
      ...edited,
      ...content,
      total: edited.sections.reduce(
        (count, section) => count + section.items.length,
        0,
      ),
    };
  }
  // The same as My Day's below, written out apart: across the union of the
  // two, TypeScript cannot tie `kind` to its own `sections`.
  if (snapshot.kind === "review") {
    return {
      ...snapshot,
      ...editSections(snapshot.sections, edits.hiddenTaskIds),
      ...content,
    };
  }
  const edited = editSections(snapshot.sections, edits.hiddenTaskIds);
  return { ...snapshot, ...edited, ...content };
}
