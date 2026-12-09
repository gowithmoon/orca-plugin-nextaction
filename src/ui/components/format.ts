// How task values read in the plugin panel. Display only: nothing here
// changes what the notes hold.
import type { StandingSchedule } from "../../domain/task/standing-schedule";
import type { CalendarDate, Rating, Task } from "../../domain/task/task";
import type { TimeOfDay } from "../../domain/time/time-of-day";
import { t } from "../../shared/l10n/l10n";

/**
 * The task's text as shown: a placeholder when it is blank, which `empty`
 * marks so it can be styled apart.
 */
export function shownText(task: Pick<Task, "text">): {
  text: string;
  empty: boolean;
} {
  return task.text.trim() === ""
    ? { text: t("(No text)"), empty: true }
    : { text: task.text, empty: false };
}

/** The short name of the date's weekday, e.g. "周四". */
export function weekday(date: CalendarDate): string {
  // Local calendar arithmetic only (ADR 0012); no current time involved.
  switch (new Date(date.year, date.month - 1, date.day).getDay()) {
    case 0:
      return t("Sun");
    case 1:
      return t("Mon");
    case 2:
      return t("Tue");
    case 3:
      return t("Wed");
    case 4:
      return t("Thu");
    case 5:
      return t("Fri");
    default:
      return t("Sat");
  }
}

/**
 * A date's day and weekday apart, for columns that align each: the day as
 * "10月15日", with the year when it is not the year of `today` (the current
 * logical day), and the weekday as "周四".
 */
export function formatDateParts(
  date: CalendarDate,
  today: CalendarDate,
): { date: string; weekday: string } {
  const values = {
    year: String(date.year),
    month: String(date.month),
    day: String(date.day),
  };
  const day =
    date.year === today.year
      ? t("${month}/${day}", values)
      : t("${year}/${month}/${day}", values);
  return { date: day, weekday: weekday(date) };
}

/**
 * A date as "10月15日 周四"; with the year when it is not the year of
 * `today` (the current logical day).
 */
export function formatDate(date: CalendarDate, today: CalendarDate): string {
  const parts = formatDateParts(date, today);
  return `${parts.date} ${parts.weekday}`;
}

/** A time of the local clock as "9:05" (a schedule's times, the timeline's hours). */
export function formatClock(at: Date): string {
  return formatTimeOfDay({ hours: at.getHours(), minutes: at.getMinutes() });
}

export function formatTimeOfDay(time: TimeOfDay): string {
  return `${time.hours}:${String(time.minutes).padStart(2, "0")}`;
}

export function timeInputValue(time: TimeOfDay): string {
  return `${String(time.hours).padStart(2, "0")}:${String(time.minutes).padStart(2, "0")}`;
}

/** A schedule's times as "9:00–10:30". */
export function formatTimeRange(range: {
  readonly start: Date;
  readonly end: Date;
}): string {
  return t("${start}–${end}", {
    start: formatClock(range.start),
    end: formatClock(range.end),
  });
}

/** A standing schedule's times of day (GLOSSARY: 常设排期) as "8:45–9:15". */
export function formatStandingSchedule(schedule: StandingSchedule): string {
  return t("${start}–${end}", {
    start: formatTimeOfDay(schedule.start),
    end: formatTimeOfDay(schedule.end),
  });
}

/** A context always reads with `@` (GLOSSARY: 上下文); a label never gets one. */
export function formatContext(context: string): string {
  return context.startsWith("@") ? context : `@${context}`;
}

/** A tag as Orca shows one (GLOSSARY: 标签, #224): `#` and its name. */
export function formatTag(tag: string): string {
  return `#${tag}`;
}

/** The name of an importance level (GLOSSARY: 重要性). */
export function importanceName(level: Rating): string {
  switch (level) {
    case 1:
      return t("Lowest");
    case 2:
      return t("Very low");
    case 3:
      return t("Low");
    case 4:
      return t("Medium");
    case 5:
      return t("High");
    case 6:
      return t("Very high");
    case 7:
      return t("Highest");
  }
}

/** The name of an urgency level (GLOSSARY: 紧急度): the importance's names. */
export function urgencyName(level: Rating): string {
  return importanceName(level);
}

/** The name of an effort level (GLOSSARY: 工作量). */
export function effortName(level: Rating): string {
  switch (level) {
    case 1:
      return t("Tiny");
    case 2:
      return t("Very small");
    case 3:
      return t("Small");
    case 4:
      return t("Medium");
    case 5:
      return t("Large");
    case 6:
      return t("Very large");
    case 7:
      return t("Huge");
  }
}
