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
    if (snapshot.note) parts.push({ kind: "paragraph", text: snapshot.note });
    parts.push({ kind: "paragraph", text: summary });
    for (const section of sections)
      parts.push({ kind: "plain-section", ...section });
    if (emptyMessage) parts.push({ kind: "paragraph", text: emptyMessage });
    return parts;
  }
  const { note, paragraphs, sections, emptyMessage } = shareTextContent(
    snapshot,
    t,
  );
  const parts: JournalSharePart[] = [];
  if (note) parts.push({ kind: "paragraph", text: note });
  for (const text of paragraphs ?? []) parts.push({ kind: "paragraph", text });
  for (const { heading, items } of sections) {
    parts.push({
      kind: "task-section",
      heading,
      items: items.map(({ reference }) => reference),
    });
  }
  if (emptyMessage) parts.push({ kind: "paragraph", text: emptyMessage });
  return parts;
}
