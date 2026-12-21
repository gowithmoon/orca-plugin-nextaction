import type { CalendarDate } from "../../domain/task/task";
import type { t as translate } from "../../shared/l10n/l10n";
import type { EditedShareSnapshot } from "./share-edits";

export function shareJournalTitle(
  share: EditedShareSnapshot,
  formatDate: (day: CalendarDate) => string,
  t: typeof translate,
): string {
  return t("NextAction ${title} (${day})", {
    title: share.title,
    day: share.kind === "stats" ? share.periodLine : formatDate(share.date),
  });
}
