import type { t as translate } from "../../shared/l10n/l10n";
import type { JournalSharePart } from "../ports/task-repository";
import type { EditedShareSnapshot } from "./share-edits";
import { shareTextContent } from "./share-text";
import { statsShareTextContent } from "./stats-share-text";

export function shareJournalParts(
  snapshot: EditedShareSnapshot,
  t: typeof translate,
): readonly JournalSharePart[] {
  if (snapshot.kind === "stats") {
    const { summary, sections, emptyMessage } = statsShareTextContent(
      snapshot,
      t,
    );
    const parts: JournalSharePart[] = [];
    if (snapshot.shareNote)
      parts.push({ kind: "paragraph", text: snapshot.shareNote });
    parts.push({ kind: "paragraph", text: summary });
    for (const section of sections)
      parts.push({ kind: "plain-section", ...section });
    if (emptyMessage) parts.push({ kind: "paragraph", text: emptyMessage });
    return parts;
  }
  const { shareNote, paragraphs, sections, emptyMessage, closingParagraphs } =
    shareTextContent(snapshot, t);
  const parts: JournalSharePart[] = [];
  if (shareNote) parts.push({ kind: "paragraph", text: shareNote });
  for (const text of paragraphs ?? []) parts.push({ kind: "paragraph", text });
  if (snapshot.kind === "task") {
    parts.push({
      kind: "task-section",
      items: [{ taskId: snapshot.taskId, prefix: "", suffix: "" }],
    });
  }
  for (const { heading, items } of sections) {
    parts.push({
      kind: "task-section",
      heading,
      items: items.map(({ reference }) => reference),
    });
  }
  if (emptyMessage) parts.push({ kind: "paragraph", text: emptyMessage });
  for (const text of closingParagraphs ?? [])
    parts.push({ kind: "paragraph", text });
  return parts;
}
