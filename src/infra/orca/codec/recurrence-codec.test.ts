import { describe, expect, it } from "vitest";
import {
  planRecurrenceDiscard,
  planRecurrenceWrite,
  readRecurrence,
} from "./recurrence-codec";

// A task block's `properties` as get-blocks returns them: plugin block
// properties are JSON (type 0) next to `_tags` and `_repr`
// (block-properties-json J1, J4).
const taskBlockWith = (...plugin: { name: string; value: unknown }[]) => ({
  properties: [
    { name: "_repr", type: 0, value: { type: "text" } },
    { name: "_tags", type: 0, value: [203] },
    ...plugin.map((p) => ({ ...p, type: 0, pos: null, typeArgs: null })),
  ],
});

const everyTwoWeeks = {
  period: { interval: 2, unit: "week" },
  basis: "schedule",
} as const;

describe("readRecurrence and planRecurrenceWrite", () => {
  it("reads an interval of 999, the largest a rule can have (#264)", () => {
    const rule = {
      period: { interval: 999, unit: "weekday" },
      basis: "schedule",
    } as const;
    const plan = planRecurrenceWrite(taskBlockWith(), rule);
    if (plan.kind !== "write") throw new Error("refused");
    expect(readRecurrence(taskBlockWith(plan.property))).toEqual({
      kind: "rule",
      rule,
    });
  });

  it("reads back the rule it writes", () => {
    const plan = planRecurrenceWrite(taskBlockWith(), everyTwoWeeks);
    if (plan.kind !== "write") throw new Error("refused");
    expect(plan.property).toEqual({
      name: "nextaction.recurrence",
      type: 0,
      value: {
        v: 1,
        rule: { period: { interval: 2, unit: "week" }, basis: "schedule" },
      },
    });
    expect(readRecurrence(taskBlockWith(plan.property))).toEqual({
      kind: "rule",
      rule: everyTwoWeeks,
    });
  });

  it.each([
    [
      "an end day",
      { kind: "until", day: { year: 2026, month: 12, day: 31 } },
      { until: "2026-12-31" },
    ],
    [
      "a number of occurrences",
      { kind: "count", total: 5, remaining: 3 },
      { count: { total: 5, remaining: 3 } },
    ],
  ] as const)(
    "reads back %s it writes as the end condition",
    (_, end, stored) => {
      const rule = { ...everyTwoWeeks, end };
      const plan = planRecurrenceWrite(taskBlockWith(), rule);
      if (plan.kind !== "write") throw new Error("refused");
      expect(plan.property.value).toEqual({
        v: 1,
        rule: {
          period: { interval: 2, unit: "week" },
          basis: "schedule",
          end: stored,
        },
      });
      expect(readRecurrence(taskBlockWith(plan.property))).toEqual({
        kind: "rule",
        rule,
      });
    },
  );

  it("reads a task without nextaction.recurrence as no rule", () => {
    expect(readRecurrence(taskBlockWith())).toEqual({ kind: "none" });
  });

  it("removing the rule writes no rule, the property kept, and reads back as none", () => {
    const block = taskBlockWith({
      name: "nextaction.recurrence",
      value: {
        v: 1,
        rule: { period: { interval: 1, unit: "day" }, basis: "completion" },
      },
    });
    const plan = planRecurrenceWrite(block, null);
    if (plan.kind !== "write") throw new Error("refused");
    expect(plan.property.value).toEqual({ v: 1, rule: null });
    expect(readRecurrence(taskBlockWith(plan.property))).toEqual({
      kind: "none",
    });
  });

  it.each([
    ["no rule field", {}],
    ["a rule that is not an object", { rule: "weekly" }],
    ["no period", { rule: { basis: "schedule" } }],
    ["no interval", { rule: { period: { unit: "week" }, basis: "schedule" } }],
    [
      "an interval of 0",
      { rule: { period: { interval: 0, unit: "week" }, basis: "schedule" } },
    ],
    [
      "an interval that is not whole",
      { rule: { period: { interval: 1.5, unit: "week" }, basis: "schedule" } },
    ],
    [
      "an interval over 999 (#264)",
      { rule: { period: { interval: 1000, unit: "week" }, basis: "schedule" } },
    ],
    [
      "an interval past the calendar's range (#264)",
      {
        rule: {
          period: { interval: 100_000_000, unit: "weekday" },
          basis: "schedule",
        },
      },
    ],
    [
      "an unknown unit",
      { rule: { period: { interval: 1, unit: "hour" }, basis: "schedule" } },
    ],
    ["no basis", { rule: { period: { interval: 1, unit: "week" } } }],
    [
      "an unknown basis",
      { rule: { period: { interval: 1, unit: "week" }, basis: "random" } },
    ],
    ...(
      [
        ["an end day that is not a day", { until: "2026-02-30" }],
        ["an unknown end condition", { after: 3 }],
        ["0 occurrences remaining", { count: { total: 5, remaining: 0 } }],
        [
          "negative occurrences remaining",
          { count: { total: 5, remaining: -1 } },
        ],
        [
          "occurrences remaining that are not whole",
          { count: { total: 5, remaining: 2.5 } },
        ],
        ["a total of 0", { count: { total: 0, remaining: 0 } }],
        [
          "more occurrences remaining than the total",
          { count: { total: 3, remaining: 4 } },
        ],
      ] as const
    ).map(([name, end]): [string, Record<string, unknown>] => [
      name,
      {
        rule: { period: { interval: 1, unit: "week" }, basis: "schedule", end },
      },
    ]),
  ])(
    "keeps a value with %s as found, unreadable, and refuses to overwrite it",
    (_, data) => {
      const block = taskBlockWith({
        name: "nextaction.recurrence",
        value: { v: 1, ...data },
      });
      expect(readRecurrence(block)).toMatchObject({
        kind: "unreadable",
        raw: { v: 1, ...data },
      });
      expect(planRecurrenceWrite(block, everyTwoWeeks).kind).toBe("refused");
    },
  );

  it("keeps a value of an unknown version as found, and refuses to overwrite it", () => {
    const raw = { v: 2, rule: { cron: "0 0 * * 1" } };
    const block = taskBlockWith({ name: "nextaction.recurrence", value: raw });
    expect(readRecurrence(block)).toEqual({
      kind: "unreadable",
      raw: { v: 2, rule: { cron: "0 0 * * 1" } },
      reason: "unknown version 2",
    });
    expect(planRecurrenceWrite(block, null)).toMatchObject({
      kind: "refused",
      reason: "unknown version 2",
    });
  });
});

describe("pausing the rule (#92)", () => {
  it("reads back a paused rule it writes", () => {
    const paused = { ...everyTwoWeeks, paused: true };
    const plan = planRecurrenceWrite(taskBlockWith(), paused);
    if (plan.kind !== "write") throw new Error("refused");
    expect(plan.property.value).toEqual({
      v: 1,
      rule: {
        period: { interval: 2, unit: "week" },
        basis: "schedule",
        paused: true,
      },
    });
    expect(readRecurrence(taskBlockWith(plan.property))).toEqual({
      kind: "rule",
      rule: paused,
    });
  });

  it("keeps a rule whose paused flag is neither true nor false as found, unreadable", () => {
    const block = taskBlockWith({
      name: "nextaction.recurrence",
      value: { v: 1, rule: { ...everyTwoWeeks, paused: "yes" } },
    });
    expect(readRecurrence(block)).toMatchObject({ kind: "unreadable" });
    expect(planRecurrenceWrite(block, everyTwoWeeks).kind).toBe("refused");
  });
});

describe("placements and weekdays (#88)", () => {
  it.each([
    [
      "some days of the week",
      {
        interval: 2,
        unit: "week",
        placement: { kind: "daysOfWeek", days: [1, 3, 5] },
      },
    ],
    [
      "some days of the month",
      {
        interval: 1,
        unit: "month",
        placement: { kind: "daysOfMonth", days: [1, 15, 31, "last"] },
      },
    ],
    [
      "the second and fourth Tuesday and the last Friday of the month",
      {
        interval: 1,
        unit: "month",
        placement: {
          kind: "weekdaysOfMonth",
          weekdays: [
            { ordinal: 2, weekday: 2 },
            { ordinal: 4, weekday: 2 },
            { ordinal: "last", weekday: 5 },
          ],
        },
      },
    ],
    [
      "some months and days of the year",
      {
        interval: 1,
        unit: "year",
        placement: {
          kind: "daysOfYear",
          days: [
            { month: 2, day: 29 },
            { month: 3, day: 15 },
          ],
        },
      },
    ],
    ["every N weekdays", { interval: 3, unit: "weekday" }],
  ] as const)("reads back a period on %s as written", (_, period) => {
    const rule = { period, basis: "completion" } as const;
    const plan = planRecurrenceWrite(taskBlockWith(), rule);
    if (plan.kind !== "write") throw new Error("refused");
    expect(readRecurrence(taskBlockWith(plan.property))).toEqual({
      kind: "rule",
      rule,
    });
  });

  it.each([
    [
      "a day of the month",
      { kind: "dayOfMonth", day: 31 },
      "month",
      { kind: "daysOfMonth", days: [31] },
    ],
    [
      "the last day of the month",
      { kind: "lastDayOfMonth" },
      "month",
      { kind: "daysOfMonth", days: ["last"] },
    ],
    [
      "a day of the week of the month",
      { kind: "weekdayOfMonth", ordinal: "last", weekday: 5 },
      "month",
      {
        kind: "weekdaysOfMonth",
        weekdays: [{ ordinal: "last", weekday: 5 }],
      },
    ],
    [
      "a month and day of the year",
      { kind: "dayOfYear", month: 3, day: 15 },
      "year",
      { kind: "daysOfYear", days: [{ month: 3, day: 15 }] },
    ],
  ] as const)(
    "reads a single placement written before several could be chosen: %s",
    (_, stored, unit, placement) => {
      const block = taskBlockWith({
        name: "nextaction.recurrence",
        value: {
          v: 1,
          rule: {
            period: { interval: 1, unit, placement: stored },
            basis: "schedule",
          },
        },
      });
      expect(readRecurrence(block)).toEqual({
        kind: "rule",
        rule: { period: { interval: 1, unit, placement }, basis: "schedule" },
      });
    },
  );

  it("reads several days in order and without repeats, whatever order they were stored in", () => {
    const block = (unit: string, placement: unknown) =>
      taskBlockWith({
        name: "nextaction.recurrence",
        value: {
          v: 1,
          rule: { period: { interval: 1, unit, placement }, basis: "schedule" },
        },
      });
    expect(
      readRecurrence(
        block("month", { kind: "daysOfMonth", days: ["last", 15, 1, 15] }),
      ),
    ).toMatchObject({
      rule: { period: { placement: { days: [1, 15, "last"] } } },
    });
    expect(
      readRecurrence(
        block("month", {
          kind: "weekdaysOfMonth",
          weekdays: [
            { ordinal: "last", weekday: 1 },
            { ordinal: 4, weekday: 2 },
            { ordinal: 2, weekday: 2 },
            { ordinal: 4, weekday: 2 },
          ],
        }),
      ),
    ).toMatchObject({
      rule: {
        period: {
          placement: {
            weekdays: [
              { ordinal: 2, weekday: 2 },
              { ordinal: 4, weekday: 2 },
              { ordinal: "last", weekday: 1 },
            ],
          },
        },
      },
    });
    expect(
      readRecurrence(
        block("year", {
          kind: "daysOfYear",
          days: [
            { month: 9, day: 1 },
            { month: 3, day: 1 },
            { month: 9, day: 1 },
          ],
        }),
      ),
    ).toMatchObject({
      rule: {
        period: {
          placement: {
            days: [
              { month: 3, day: 1 },
              { month: 9, day: 1 },
            ],
          },
        },
      },
    });
  });

  it.each([
    ["a week with no days", "week", { kind: "daysOfWeek", days: [] }],
    ["a week with day 8", "week", { kind: "daysOfWeek", days: [1, 8] }],
    ["a day of the month of 0", "month", { kind: "dayOfMonth", day: 0 }],
    ["a day of the month of 32", "month", { kind: "dayOfMonth", day: 32 }],
    [
      "a sixth Friday",
      "month",
      { kind: "weekdayOfMonth", ordinal: 6, weekday: 5 },
    ],
    [
      "an ordinal of 0",
      "month",
      { kind: "weekdayOfMonth", ordinal: 0, weekday: 5 },
    ],
    [
      "a weekday of 0",
      "month",
      { kind: "weekdayOfMonth", ordinal: 1, weekday: 0 },
    ],
    ["February 30", "year", { kind: "dayOfYear", month: 2, day: 30 }],
    ["month 13", "year", { kind: "dayOfYear", month: 13, day: 1 }],
    ["a month with no days", "month", { kind: "daysOfMonth", days: [] }],
    [
      "a month with day 32 among others",
      "month",
      { kind: "daysOfMonth", days: [1, 32] },
    ],
    [
      "a month with no days of the week",
      "month",
      { kind: "weekdaysOfMonth", weekdays: [] },
    ],
    [
      "a month with a sixth Tuesday among others",
      "month",
      {
        kind: "weekdaysOfMonth",
        weekdays: [
          { ordinal: 2, weekday: 2 },
          { ordinal: 6, weekday: 2 },
        ],
      },
    ],
    ["a year with no days", "year", { kind: "daysOfYear", days: [] }],
    [
      "a year with February 30 among others",
      "year",
      {
        kind: "daysOfYear",
        days: [
          { month: 3, day: 1 },
          { month: 2, day: 30 },
        ],
      },
    ],
    ["a month's placement on a week", "week", { kind: "lastDayOfMonth" }],
    ["a placement on days", "day", { kind: "dayOfMonth", day: 1 }],
    ["a placement on weekdays", "weekday", { kind: "daysOfWeek", days: [1] }],
  ])(
    "keeps a rule with %s as found, unreadable, and refuses to overwrite it",
    (_, unit, placement) => {
      const raw = {
        v: 1,
        rule: { period: { interval: 1, unit, placement }, basis: "schedule" },
      };
      const block = taskBlockWith({
        name: "nextaction.recurrence",
        value: raw,
      });
      expect(readRecurrence(block)).toMatchObject({ kind: "unreadable", raw });
      expect(planRecurrenceWrite(block, everyTwoWeeks).kind).toBe("refused");
    },
  );
});

describe("planRecurrenceDiscard", () => {
  it("writes no rule over one it cannot read, which then reads as none", () => {
    const block = taskBlockWith({
      name: "nextaction.recurrence",
      value: { v: 2, rule: { cron: "0 0 * * 1" } },
    });
    const discard = planRecurrenceDiscard(block);
    if (discard.kind !== "write") throw new Error("nothing to discard");
    expect(discard.property).toEqual({
      name: "nextaction.recurrence",
      type: 0,
      value: { v: 1, rule: null },
    });
    expect(readRecurrence(taskBlockWith(discard.property))).toEqual({
      kind: "none",
    });
  });

  it("writes nothing over a rule it can read, or to a task without one", () => {
    const readable = taskBlockWith({
      name: "nextaction.recurrence",
      value: {
        v: 1,
        rule: { period: { interval: 2, unit: "week" }, basis: "schedule" },
      },
    });
    expect(readRecurrence(readable).kind).toBe("rule");
    expect(planRecurrenceDiscard(readable)).toEqual({ kind: "nothing" });
    expect(planRecurrenceDiscard(taskBlockWith())).toEqual({ kind: "nothing" });
  });
});
