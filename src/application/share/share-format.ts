import type { CalendarDate } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";

export function shareName(name: string, translate: typeof t = t): string {
  return name.trim() ? name : translate("(No text)");
}

export function shareDate(
  { year, month, day }: CalendarDate,
  t: typeof import("../../shared/l10n/l10n").t,
): string {
  return t("${year}/${month}/${day}", {
    year: String(year),
    month: String(month),
    day: String(day),
  });
}

export function shareClock(at: Date): string {
  return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
}
