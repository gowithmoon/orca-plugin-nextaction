import { afterEach, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { applyShareEdits } from "../share/share-edits";
import { formatShareText } from "../share/share-text";
import { createReadStats } from "./read-stats";
import { createReadStatsShare } from "./read-stats-share";
import { createWriteShareToJournal } from "./write-share-to-journal";

const december = (day: number) => ({ year: 2026, month: 12, day });

function setup(locale = "zh-CN", at = "2026-12-14T03:00:00+08:00") {
  setupL10N(locale, { "zh-CN": zhCN });
  const clock = createFixedClock(at);
  const repository = createInMemoryTaskRepository();
  const read = createReadStatsShare(
    createReadStats({
      repository,
      clock,
      dayBoundary: createFixedDayBoundary(),
      startPreviewDays: createFixedStartPreviewDays(),
    }),
    () => locale,
  );
  return { clock, repository, read };
}

afterEach(() => setupL10N("en", {}));

it("shares the week still holding the logical day before the day boundary", async () => {
  const { clock, repository, read } = setup();
  repository.addTask({ id: 1, status: "doing", due: december(12) });
  repository.addTask({ id: 2, status: "waiting" });
  repository.addTask({ id: 3, status: "todo" });

  const current = await read({ scale: "week", anchor: december(7) });
  expect(current).toMatchObject({
    kind: "stats",
    generatedAt: new Date("2026-12-14T03:00:00+08:00"),
    defaultTitle: "本周统计",
    periodLine: "2026年12月7日 – 2026年12月13日",
    period: { scale: "week", first: december(7), last: december(13) },
    now: { nextActions: 2, doing: 1, waiting: 1, overdue: 1 },
  });
  expect(current.cells).toHaveLength(7);
  expect(
    applyShareEdits(current, {
      hiddenTaskIds: new Set(),
      title: "",
      shareNote: "",
      includeCustomProperties: false,
    }).card.chart,
  ).toEqual(current.cells);
  expect(
    formatShareText(
      applyShareEdits(current, {
        hiddenTaskIds: new Set(),
        title: "",
        shareNote: "",
        includeCustomProperties: false,
      }),
      t,
    ),
  ).toContain("此刻\n- 下一步行动：2\n- 进行中：1\n- 等待中：1\n- 逾期：1");

  clock.set("2026-12-14T05:00:00+08:00");
  const past = await read({ scale: "week", anchor: december(7) });
  expect(past.defaultTitle).toBe("12月7日–13日统计");
  expect(past).not.toHaveProperty("now");
  expect((await read({ scale: "week" })).period.first).toEqual(december(14));
});

function addRecordedTasks(repository: ReturnType<typeof setup>["repository"]) {
  repository.addTask(
    {
      id: 1,
      text: "Private task name",
      status: "todo",
      recurrence: {
        kind: "rule",
        rule: { basis: "schedule", period: { interval: 1, unit: "day" } },
      },
      contexts: ["Home", "Work", "Calls", "Online"],
      tags: ["Design", "Review", "Writing", "Updates"],
      importance: 5,
    },
    {
      completionHistory: {
        kind: "readable",
        history: [
          {
            at: new Date("2026-12-21T09:00:00+08:00"),
            day: december(21),
            kind: "skip",
          },
          { at: new Date("2026-12-28T09:00:00+08:00"), day: december(28) },
          { at: new Date("2026-12-28T15:00:00+08:00"), day: december(28) },
        ],
      },
    },
  );
  repository.addTask(
    { id: 2, status: "done", importance: 2 },
    {
      completionHistory: {
        kind: "readable",
        history: [
          { at: new Date("2026-12-31T15:00:00+08:00"), day: december(31) },
        ],
      },
    },
  );
}

it("reads a paged month by day and a paged year by month, with aggregate distributions only", async () => {
  const { read, repository } = setup("zh-CN", "2027-01-03T03:00:00+08:00");
  addRecordedTasks(repository);

  const month = await read({ scale: "month", anchor: december(15) });
  expect(month.defaultTitle).toBe("12月统计");
  expect(month.periodLine).toBe("2026年12月1日 – 2026年12月31日");
  expect(month.totals).toEqual({ completions: 3, skips: 1 });
  expect(month.cells).toHaveLength(31);
  expect(month.cells[27]).toEqual({
    first: december(28),
    last: december(28),
    completions: 2,
    skips: 0,
  });
  expect(month.cells[20]).toMatchObject({ completions: 0, skips: 1 });
  expect(month.distributions.context.at(-1)).toEqual({
    dimension: "context",
    value: null,
    completions: 1,
  });
  expect(month.distributions.tag.at(-1)).toEqual({
    dimension: "tag",
    value: null,
    completions: 1,
  });
  expect(month.distributions.importance[4]).toEqual({
    dimension: "importance",
    value: 5,
    completions: 2,
  });
  expect(JSON.stringify(month)).not.toContain("Private task name");
  expect(month).not.toHaveProperty("now");

  const year = await read({ scale: "year", anchor: december(15) });
  expect(year.defaultTitle).toBe("2026 年统计");
  expect(year.cells).toHaveLength(12);
  expect(year.cells[11]).toEqual({
    first: december(1),
    last: december(31),
    completions: 3,
    skips: 1,
  });
  expect(
    applyShareEdits(year, {
      hiddenTaskIds: new Set(),
      title: "",
      shareNote: "",
      includeCustomProperties: false,
    }).card.chart,
  ).toEqual(year.cells);
  expect((await read({ scale: "month" })).defaultTitle).toBe("本月统计");
  expect((await read({ scale: "year" })).defaultTitle).toBe("今年统计");
});

it("keeps all chart cells in order and limits only the card's distributions", async () => {
  const { read, repository } = setup("en-US", "2027-01-03T03:00:00+08:00");
  addRecordedTasks(repository);
  const snapshot = await read({ scale: "month", anchor: december(15) });
  const edited = applyShareEdits(snapshot, {
    hiddenTaskIds: new Set([1, 2]),
    title: " Year end ",
    shareNote: " For the team ",
    includeCustomProperties: false,
  });

  expect(edited.title).toBe("Year end");
  expect(edited.shareNote).toBe("For the team");
  expect(edited.totals).toEqual({ completions: 3, skips: 1 });
  expect(edited.cells).toHaveLength(31);
  expect(edited.card.chart).toEqual(snapshot.cells);
  expect(edited.card.chart.map(({ first }) => first.day)).toEqual(
    Array.from({ length: 31 }, (_, index) => index + 1),
  );
  expect(
    edited.card.distributions.context.items.map(({ value }) => value),
  ).toEqual(["Calls", "Home", "Online"]);
  expect(edited.card.distributions.context.remaining).toBe(2);
  expect(edited.card.distributions.tag.items.map(({ value }) => value)).toEqual(
    ["Design", "Review", "Updates"],
  );
  expect(
    edited.card.distributions.importance.items.map(({ value }) => value),
  ).toEqual([5, 2, 1]);
  expect(edited.distributions.importance).toHaveLength(7);
  expect(
    applyShareEdits(snapshot, {
      hiddenTaskIds: new Set(),
      title: " ",
      shareNote: " ",
      includeCustomProperties: false,
    }).title,
  ).toBe("December stats");
});

it("copies a past period with all distribution entries, but no chart, now counts or footer", async () => {
  const { read, repository } = setup("en-US", "2027-01-03T03:00:00+08:00");
  addRecordedTasks(repository);
  const snapshot = await read({ scale: "month", anchor: december(15) });
  const edited = applyShareEdits(snapshot, {
    hiddenTaskIds: new Set([1]),
    title: " Year end ",
    shareNote: " For the team ",
    includeCustomProperties: false,
  });

  expect(formatShareText(edited, t)).toBe(`Year end · 2026/12/1 – 2026/12/31
For the team
Completed 3 times · Skipped once

Context
- @Calls: 2
- @Home: 2
- @Online: 2
- @Work: 2
- No context: 1

Tag
- #Design: 2
- #Review: 2
- #Updates: 2
- #Writing: 2
- No tag: 1

Importance
- Lowest: 0
- Very low: 1
- Low: 0
- Medium: 0
- High: 2
- Very high: 0
- Highest: 0`);
});

it("explains an empty period while still including the current counts when appropriate", async () => {
  const { read } = setup();
  const snapshot = await read({ scale: "week" });
  const edited = applyShareEdits(snapshot, {
    hiddenTaskIds: new Set(),
    title: "",
    shareNote: "",
    includeCustomProperties: false,
  });

  expect(
    formatShareText(edited, t),
  ).toBe(`本周统计 · 2026年12月7日 – 2026年12月13日
完成 0 次 · 跳过 0 次

此刻
- 下一步行动：0
- 进行中：0
- 等待中：0
- 逾期：0

这段时间没有记录`);
});

it("keeps the skip count even when the period has no completions", async () => {
  const { read, repository } = setup("en-US", "2027-01-03T03:00:00+08:00");
  addRecordedTasks(repository);
  const snapshot = await read({ scale: "week", anchor: december(21) });
  const edited = applyShareEdits(snapshot, {
    hiddenTaskIds: new Set(),
    title: "",
    shareNote: "",
    includeCustomProperties: false,
  });
  expect(snapshot.defaultTitle).toBe("December 21 – 27 stats");
  expect(snapshot.totals).toEqual({ completions: 0, skips: 1 });
  expect(
    formatShareText(edited, t),
  ).toBe(`December 21 – 27 stats · 2026/12/21 – 2026/12/27
Completed 0 times · Skipped once

Nothing completed in this period`);
});

it("writes the edited past period to today's calendar journal, with plain-text distribution lists", async () => {
  const { clock, read, repository } = setup(
    "zh-CN",
    "2027-01-03T03:00:00+08:00",
  );
  addRecordedTasks(repository);
  const snapshot = await read({ scale: "month", anchor: december(15) });
  const edited = applyShareEdits(snapshot, {
    hiddenTaskIds: new Set([1]),
    title: " 年末回顾 ",
    shareNote: " 发给团队 ",
    includeCustomProperties: false,
  });
  const write = createWriteShareToJournal({
    repository,
    clock,
    formatDate: () => "unexpected my-day date",
  });

  await write(edited);
  expect(repository.journalShares()).toEqual([
    {
      day: { year: 2027, month: 1, day: 3 },
      title: "NextAction 年末回顾（2026年12月1日 – 2026年12月31日）",
      parts: [
        { kind: "paragraph", text: "发给团队" },
        { kind: "paragraph", text: "完成 3 次 · 跳过 1 次" },
        {
          kind: "plain-section",
          heading: "上下文",
          items: [
            "@Calls：2",
            "@Home：2",
            "@Online：2",
            "@Work：2",
            "无上下文：1",
          ],
        },
        {
          kind: "plain-section",
          heading: "标签",
          items: [
            "#Design：2",
            "#Review：2",
            "#Updates：2",
            "#Writing：2",
            "无标签：1",
          ],
        },
        {
          kind: "plain-section",
          heading: "重要性",
          items: [
            "极低：0",
            "很低：1",
            "较低：0",
            "一般：0",
            "较高：2",
            "很高：0",
            "极高：0",
          ],
        },
      ],
    },
  ]);
  expect(repository.writeCount()).toBe(1);
});
