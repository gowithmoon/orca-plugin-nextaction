// The recurrence rule (GLOSSARY: 重复规则) as stored in the plugin block
// property `nextaction.recurrence`:
// `{ v: 1, rule: { period: { interval, unit }, basis } }`, or `{ v: 1, rule:
// null }` once the rule is removed (the property is kept, so there is one
// write path, as for the My Day entries in ADR 0020). `interval` is a whole
// number from 1 to 999, `unit` one of `day` / `week` / `month` / `year` /
// `weekday`, `basis` `schedule` (按固定日程) or `completion` (按完成日期). An optional
// `period.placement` (#88) says where in the unit the period falls: for a
// week `{ kind: "daysOfWeek", days: [1–7, …] }` (at least one, Monday 1);
// for a month `{ kind: "daysOfMonth", days: [1–31 | "last", …] }` or `{ kind:
// "weekdaysOfMonth", weekdays: [{ ordinal: 1–5 | "last", weekday: 1–7 }, …]
// }`; for a year `{ kind: "daysOfYear", days: [{ month: 1–12, day }, …] }` (a
// day that month can have, February 29 included); each at least one. The
// single placements written before several could be chosen (`dayOfMonth`,
// `lastDayOfMonth`, `weekdayOfMonth`, `dayOfYear`, all within v1, ADR 0008)
// are still read, as a list of one. Days and weekdays have none; a placement
// out of range, or not one the unit can have, reads as unreadable. `rule.paused:
// true` while the rule is paused (GLOSSARY: 暂停重复, #92); absent reads as
// not paused, and it is written only while paused. The optional end
// condition (`rule.end`, #89) is `{ until: "YYYY-MM-DD" }` (the last logical
// day) or `{ count: { total, remaining } }` (whole numbers from 1 up,
// `remaining` no more than `total`; setting "N times" writes N for both).
// Fields this version does not know are not read yet. The version number is
// added and checked by the plugin block property codec.
import {
  type DayOfMonth,
  type DayOfWeek,
  type DayOfYear,
  daysOfWeek,
  inOrder,
  maxRecurrenceInterval,
  type RecurrenceBasis,
  type RecurrenceEnd,
  type RecurrencePeriod,
  type RecurrencePlacement,
  type RecurrenceRead,
  type RecurrenceRule,
  type RecurrenceUnit,
  recurrenceBases,
  recurrenceUnits,
  type WeekdayOfMonth,
  type WeekdayOrdinal,
  weekdayOrdinals,
} from "../../../domain/recurrence/recurrence";
import {
  type BlockWithProperties,
  type PluginPropertyDiscard,
  type PluginPropertyWrite,
  planPluginPropertyDiscard,
  planPluginPropertyWrite,
  pluginPropertyPrefix,
  readPluginProperty,
} from "./plugin-block-property-codec";
import { formatDay, parseDay } from "./stored-values";

/** The plugin block property key (without the `nextaction.` prefix). */
const key = "recurrence";

/** What a block's recurrence rule reads as. */
export type StoredRecurrence =
  /** No rule: absent, or removed. The task is not a recurring task. */
  | { kind: "none" }
  | { kind: "rule"; rule: RecurrenceRule }
  /**
   * Something is stored that this plugin cannot read (an unknown version, a
   * missing field, or a value out of range). `raw` is the value as found; it
   * must not be overwritten.
   */
  | { kind: "unreadable"; raw: unknown; reason: string };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function parsePeriod(value: unknown): RecurrencePeriod | string {
  if (!isObject(value)) return "the period is not an object";
  const { interval, unit } = value;
  if (!isWholeIn(interval, 1, maxRecurrenceInterval)) {
    return `the interval is not a whole number from 1 to ${maxRecurrenceInterval}`;
  }
  if (!recurrenceUnits.includes(unit as RecurrenceUnit)) {
    return "the unit is not one this plugin knows";
  }
  const known = unit as RecurrenceUnit;
  if (value.placement === undefined || value.placement === null) {
    return { interval, unit: known } as RecurrencePeriod;
  }
  const placement = parsePlacement(known, value.placement);
  if (typeof placement === "string") return placement;
  return { interval, unit: known, placement } as RecurrencePeriod;
}

const isWholeIn = (value: unknown, min: number, max: number): boolean =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

const isDayOfWeek = (value: unknown): value is DayOfWeek =>
  daysOfWeek.includes(value as DayOfWeek);

/** The placement stored for `unit` (#88), or why it cannot be read. */
function parsePlacement(
  unit: RecurrenceUnit,
  value: unknown,
): RecurrencePlacement | string {
  if (!isObject(value)) return "the placement is not an object";
  switch (unit) {
    case "week": {
      const { days } = value;
      if (value.kind !== "daysOfWeek" || !Array.isArray(days)) {
        return "the placement is not one a week can have";
      }
      if (days.length === 0 || !days.every(isDayOfWeek)) {
        return "the days of the week are not at least one of Monday (1) to Sunday (7)";
      }
      // Ascending without repeats, as the domain expects.
      return { kind: "daysOfWeek", days: [...new Set(days)].sort() };
    }
    case "month":
      switch (value.kind) {
        case "daysOfMonth":
          return daysOfMonthOf(value.days);
        case "weekdaysOfMonth":
          return weekdaysOfMonthOf(value.weekdays);
        // The single placements written before several could be chosen.
        case "dayOfMonth":
          return daysOfMonthOf([value.day]);
        case "lastDayOfMonth":
          return daysOfMonthOf(["last"]);
        case "weekdayOfMonth":
          return weekdaysOfMonthOf([
            { ordinal: value.ordinal, weekday: value.weekday },
          ]);
        default:
          return "the placement is not one a month can have";
      }
    case "year":
      switch (value.kind) {
        case "daysOfYear":
          return daysOfYearOf(value.days);
        // The single placement written before several could be chosen.
        case "dayOfYear":
          return daysOfYearOf([{ month: value.month, day: value.day }]);
        default:
          return "the placement is not one a year can have";
      }
    default:
      return "days and weekdays have no placement";
  }
}

function daysOfMonthOf(value: unknown): RecurrencePlacement | string {
  if (!Array.isArray(value) || value.length === 0) {
    return "the days of the month are not at least one";
  }
  if (!value.every((day) => day === "last" || isWholeIn(day, 1, 31))) {
    return "the day of the month is not from 1 to 31 or last";
  }
  return inOrder({ kind: "daysOfMonth", days: value as DayOfMonth[] });
}

function weekdaysOfMonthOf(value: unknown): RecurrencePlacement | string {
  if (!Array.isArray(value) || value.length === 0) {
    return "the days of the week of the month are not at least one";
  }
  const weekdays: WeekdayOfMonth[] = [];
  for (const entry of value) {
    if (!isObject(entry)) return "the day of the week is not an object";
    const { ordinal, weekday } = entry;
    if (!weekdayOrdinals.includes(ordinal as WeekdayOrdinal)) {
      return "the ordinal is not 1 to 5 or last";
    }
    if (!isDayOfWeek(weekday)) {
      return "the day of the week is not Monday (1) to Sunday (7)";
    }
    weekdays.push({ ordinal: ordinal as WeekdayOrdinal, weekday });
  }
  return inOrder({ kind: "weekdaysOfMonth", weekdays });
}

function daysOfYearOf(value: unknown): RecurrencePlacement | string {
  if (!Array.isArray(value) || value.length === 0) {
    return "the days of the year are not at least one";
  }
  // February 29 is a day of the year; it is skipped in common years.
  const longest = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const days: DayOfYear[] = [];
  for (const entry of value) {
    if (!isObject(entry)) return "the day of the year is not an object";
    const { month, day } = entry;
    if (!isWholeIn(month, 1, 12)) return "the month is not from 1 to 12";
    if (!isWholeIn(day, 1, longest[(month as number) - 1] ?? 0)) {
      return "the day is not one that month has";
    }
    days.push({ month: month as number, day: day as number });
  }
  return inOrder({ kind: "daysOfYear", days });
}

/** The period as stored: its placement only when it has one. */
function storedPeriod(period: RecurrencePeriod): Record<string, unknown> {
  return {
    interval: period.interval,
    unit: period.unit,
    ...("placement" in period &&
      period.placement !== undefined && { placement: period.placement }),
  };
}

const isWholeFromOne = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 1;

/** The end condition stored (`rule.end`), or why it cannot be read. */
function parseEnd(value: unknown): RecurrenceEnd | string {
  if (!isObject(value)) return "the end condition is not an object";
  if ("until" in value) {
    const day = parseDay(value.until);
    return day ? { kind: "until", day } : "the end day is not a day";
  }
  if ("count" in value) {
    const count = value.count;
    if (!isObject(count)) return "the end count is not an object";
    const { total, remaining } = count;
    if (!isWholeFromOne(total) || !isWholeFromOne(remaining)) {
      return "the end count is not a whole number from 1 up";
    }
    if (remaining > total) {
      return "more occurrences remain than the end count";
    }
    return { kind: "count", total, remaining };
  }
  return "the end condition is not one this plugin knows";
}

/** The rule stored, or why it cannot be read. */
function parseRule(value: unknown): RecurrenceRule | string {
  if (!isObject(value)) return "the rule is not an object";
  const period = parsePeriod(value.period);
  if (typeof period === "string") return period;
  if (!recurrenceBases.includes(value.basis as RecurrenceBasis)) {
    return "the basis is not one this plugin knows";
  }
  const basis = value.basis as RecurrenceBasis;
  // Paused (#92): absent reads as not paused; anything but true or false is
  // a value this plugin cannot read.
  if (value.paused !== undefined && typeof value.paused !== "boolean") {
    return "the paused flag is neither true nor false";
  }
  let end: RecurrenceEnd | undefined;
  if (value.end !== undefined) {
    const parsed = parseEnd(value.end);
    if (typeof parsed === "string") return parsed;
    end = parsed;
  }
  return {
    period,
    basis,
    ...(end && { end }),
    ...(value.paused === true && { paused: true }),
  };
}

/** `end` as stored in `rule.end`. */
function encodeEnd(end: RecurrenceEnd) {
  return end.kind === "until"
    ? { until: formatDay(end.day) }
    : { count: { total: end.total, remaining: end.remaining } };
}

/**
 * Reads a block's recurrence rule. Absent, or no rule, reads as none; an
 * unknown version, a missing field or a value out of range reads as
 * unreadable.
 */
export function readRecurrence(block: BlockWithProperties): StoredRecurrence {
  const read = readPluginProperty(block, key);
  if (read.kind === "absent") return { kind: "none" };
  if (read.kind === "unreadable") return read;
  const unreadable = (reason: string): StoredRecurrence => ({
    kind: "unreadable",
    raw: block.properties.find((p) => p.name === pluginPropertyPrefix + key)
      ?.value,
    reason,
  });
  if (!("rule" in read.data)) return unreadable("there is no rule field");
  if (read.data.rule === null) return { kind: "none" };
  const rule = parseRule(read.data.rule);
  return typeof rule === "string" ? unreadable(rule) : { kind: "rule", rule };
}

/**
 * Plans discarding a recurrence rule this plugin cannot read, writing no
 * rule over it; a readable rule, or none, is left as it is.
 */
export function planRecurrenceDiscard(
  block: BlockWithProperties,
): PluginPropertyDiscard {
  return planPluginPropertyDiscard(
    readRecurrence(block).kind === "unreadable",
    key,
    { rule: null },
  );
}

/**
 * A block's recurrence rule as a task carries it: what `readRecurrence`
 * found, without the raw value. An unreadable one is kept as it is and
 * reported when it is to be written, not on every read.
 */
export function recurrenceOf(block: BlockWithProperties): RecurrenceRead {
  const read = readRecurrence(block);
  return read.kind === "unreadable"
    ? { kind: "unreadable", reason: read.reason }
    : read;
}

/**
 * Plans writing `rule` to a block, replacing what it holds; `null` (the rule
 * removed) writes no rule, the property kept. A value this plugin cannot
 * read, of an unknown version or damaged, is never overwritten.
 */
export function planRecurrenceWrite(
  block: BlockWithProperties,
  rule: RecurrenceRule | null,
): PluginPropertyWrite {
  const current = readRecurrence(block);
  if (current.kind === "unreadable") {
    return { kind: "refused", raw: current.raw, reason: current.reason };
  }
  return planPluginPropertyWrite(block, key, {
    rule: rule && {
      period: storedPeriod(rule.period),
      basis: rule.basis,
      ...(rule.end && { end: encodeEnd(rule.end) }),
      // Written only while paused (#92): a rule without it is not paused.
      ...(rule.paused && { paused: true }),
    },
  });
}
