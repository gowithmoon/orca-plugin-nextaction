import type { t as translate } from "../../shared/l10n/l10n";
import type { JournalSharePart } from "../ports/task-repository";
import type { EditedShareSnapshot } from "./share-edits";
import { shareTextContent } from "./share-text";

export function shareJournalParts(
  snapshot: EditedShareSnapshot,
  t: typeof translate,
): readonly JournalSharePart[] {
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
