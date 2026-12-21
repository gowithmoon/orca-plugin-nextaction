import { calendarDateOf } from "../../domain/time/time-of-day";
import type { t as translate } from "../../shared/l10n/l10n";
import { ruleText } from "../../shared/l10n/recurrence-text";
import { shareClock, shareDate, shareTimeOfDay } from "./share-format";
import type {
  TaskShareCustomProperty,
  TaskShareSnapshot,
} from "./share-snapshot";

export function taskSharePropertyText(
  property: TaskShareCustomProperty,
  t: typeof translate,
): string {
  const { kind, value } = property.value;
  if (value === null) return "";
  switch (kind) {
    case "boolean":
      return value ? t("Yes") : "";
    case "date":
      return shareDate(value, t);
    case "datetime":
      return `${shareDate(calendarDateOf(value), t)} ${shareClock(value)}`;
    case "time":
      return shareTimeOfDay(value);
    case "multi":
    case "blockRefs":
      return value.join(t(", "));
    default:
      return String(value);
  }
}

export function taskShareSubtaskProgress(
  { done, total }: TaskShareSnapshot["subtaskCounts"],
  t: typeof translate,
): string {
  return t("Done ${done} / ${total}", {
    done: String(done),
    total: String(total),
  });
}

export function taskShareDetails(
  snapshot: TaskShareSnapshot,
  t: typeof translate,
) {
  const { projectName, parentTaskName, timing, recurrence } = snapshot;
  const location = [projectName, parentTaskName].filter(Boolean).join(" › ");
  const overdue = timing?.kind === "due" && timing.overdue;
  let date = "";
  if (timing) {
    const value = shareDate(timing.day, t);
    date =
      timing.kind === "completed"
        ? t("Completed on ${date}", { date: value })
        : t("Due ${date}", { date: value });
    if (overdue) date = t("${due} (overdue)", { due: date });
  }
  const rule = recurrence ? ruleText(recurrence.rule, t) : "";
  const completions = recurrence?.completions;
  const completionSummary = completions
    ? t("Completed ${count} times · Last ${date}", {
        count: String(completions.count),
        date: shareDate(completions.latestDay, t),
      })
    : "";
  return { location, date, overdue, rule, completionSummary };
}
