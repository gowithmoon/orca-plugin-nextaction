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
      parts.push({ kind: "text-section", ...section });
    if (emptyMessage) parts.push({ kind: "paragraph", text: emptyMessage });
    return parts;
  }
  const { note, summary, sections, emptyMessage } = shareTextContent(
    snapshot,
    t,
  );
  const parts: JournalSharePart[] = [];
  if (note) parts.push({ kind: "paragraph", text: note });
  if (summary) parts.push({ kind: "paragraph", text: summary });
  for (const { heading, items } of sections) {
    parts.push({
      kind: "section",
      heading,
      items: items.map(({ reference }) => reference),
    });
  }
  if (emptyMessage) parts.push({ kind: "paragraph", text: emptyMessage });
  return parts;
}
