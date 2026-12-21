import { afterEach, describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import type { MyDayEntry } from "../../domain/task/my-day";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { applyShareEdits } from "../share/share-edits";
import { formatShareText } from "../share/share-text";
import { createReadMyDay } from "./read-my-day";
import { createReadMyDayShare } from "./read-my-day-share";

const today = { year: 2026, month: 10, day: 8 };
const tomorrow = { ...today, day: 9 };
const now = "2026-10-09T03:45:00+08:00";
const schedule = (start: string, end: string) => ({
  start: new Date(`2026-10-08T${start}:00+08:00`),
  end: new Date(`2026-10-08T${end}:00+08:00`),
});
const myDay = (entry: MyDayEntry = { day: today }) => ({
  myDay: { kind: "readable" as const, entries: [entry] },
});

function setup() {
  const repository = createInMemoryTaskRepository();
  const clock = createFixedClock(now);
  const readMyDay = createReadMyDay({
    repository,
    clock,
    dayBoundary: createFixedDayBoundary(),
    startPreviewDays: createFixedStartPreviewDays(),
  });
  return {
    repository,
    clock,
    readShare: createReadMyDayShare(readMyDay, clock),
  };
}

describe("read My Day share", () => {
  afterEach(() => setupL10N("en", {}));

  it("takes the first 12 sorted tasks across both sections and counts the rest without trimming the text", async () => {
    const { repository, readShare } = setup();
    repository.addTask(
      { id: 15, text: "Late" },
      myDay({ day: today, schedule: schedule("14:00", "15:00") }),
    );
    repository.addTask(
      { id: 14, text: "Early" },
      myDay({ day: today, schedule: schedule("09:00", "10:00") }),
    );
    for (let id = 1; id <= 13; id++) {
      repository.addTask({ id, text: `Task ${id}` }, myDay());
    }

    const snapshot = await readShare();
    const edited = applyShareEdits(snapshot, {
      hiddenTaskIds: new Set(),
      title: "",
      shareNote: "",
      includeCustomProperties: false,
    });
    expect(
      edited.card.sections.map((section) =>
        section.items.map((item) => item.taskId),
      ),
    ).toEqual([
      [14, 15],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    ]);
    expect(edited.card.remaining).toBe(3);
    expect(formatShareText(edited, t)).toContain("Task 13");

    const hidden = applyShareEdits(snapshot, {
      hiddenTaskIds: new Set([14, 13]),
      title: "For the team",
      shareNote: "Before stand-up",
      includeCustomProperties: false,
    });
    expect(
      hidden.card.sections.map((section) =>
        section.items.map((item) => item.taskId),
      ),
    ).toEqual([[15], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]]);
    expect(hidden.card.remaining).toBe(1);
    expect(hidden).toMatchObject({
      title: "For the team",
      shareNote: "Before stand-up",
    });
    const text = formatShareText(hidden, t);
    expect(text).toContain("For the team · 2026/10/8\nBefore stand-up");
    expect(text).toContain("Task 12");
    expect(text).not.toMatch(/Early|Task 13/);

    const restored = applyShareEdits(snapshot, {
      hiddenTaskIds: new Set([13]),
      title: "For the team",
      shareNote: "Before stand-up",
      includeCustomProperties: false,
    });
    expect(
      restored.card.sections.map((section) =>
        section.items.map((item) => item.taskId),
      ),
    ).toEqual([
      [14, 15],
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    ]);
    expect(restored.card.remaining).toBe(2);
    expect(formatShareText(restored, t)).toContain("Early");
  });

  it("has no card rows or remaining count when no tasks are visible", async () => {
    const { repository, readShare } = setup();
    const empty = await readShare();
    repository.addTask({ id: 1, text: "Today" }, myDay());
    const withTask = await readShare();
    const edits = {
      hiddenTaskIds: new Set([1]),
      title: "",
      shareNote: "",
      includeCustomProperties: false,
    };

    expect(applyShareEdits(empty, edits).card).toEqual({
      sections: [],
      remaining: 0,
    });
    expect(applyShareEdits(withTask, edits).card).toEqual({
      sections: [],
      remaining: 0,
    });
  });

  it("takes today's logical day and generation time from the same read", async () => {
    const { repository, clock, readShare } = setup();
    repository.addTask({ id: 1, text: "Today" }, myDay());
    repository.addTask({ id: 2, text: "Tomorrow" }, myDay({ day: tomorrow }));
    repository.addTask(
      { id: 3, text: "Yesterday" },
      myDay({ day: { ...today, day: 7 } }),
    );
    repository.addTask({ id: 4, text: "Not in My Day" });

    const pending = readShare();
    clock.set("2026-10-09T05:00:00+08:00");
    const snapshot = await pending;

    expect(snapshot).toEqual({
      kind: "my-day",
      defaultTitle: "My Day",
      date: today,
      generatedAt: new Date(now),
      sections: [
        { items: [] },
        {
          heading: "Unscheduled",
          items: [{ taskId: 1, name: "Today", mark: "unfinished" }],
        },
      ],
    });
    expect(
      (await readShare()).sections[1]?.items.map((item) => item.taskId),
    ).toEqual([2]);
  });

  it("keeps My Day's order and marks and only shares the allowed fields", async () => {
    const { repository, readShare } = setup();
    const early = schedule("09:00", "10:00");
    const late = schedule("14:00", "15:00");
    const recurrence = {
      kind: "rule",
      rule: { period: { interval: 1, unit: "week" }, basis: "schedule" },
    } as const;
    repository.addTask(
      { id: 1, text: "Late", status: "todo" },
      myDay({ day: today, schedule: late }),
    );
    repository.addTask(
      { id: 2, text: "Tied, lower score", status: "todo", importance: 1 },
      myDay({ day: today, schedule: early }),
    );
    repository.addTask(
      { id: 3, text: "Tied, higher score", status: "doing", importance: 7 },
      myDay({ day: today, schedule: early }),
    );
    repository.addTask(
      { id: 4, text: "Finished", status: "todo", due: tomorrow, recurrence },
      {
        ...myDay(),
        completionHistory: {
          kind: "readable",
          history: [{ at: early.start, day: today }],
        },
      },
    );
    repository.addTask(
      {
        id: 5,
        text: "Skipped",
        status: "todo",
        due: tomorrow,
        recurrence,
        note: "Private note",
        searchText: "Private custom property value",
        urgency: 7,
        effort: 5,
      },
      {
        ...myDay({ day: today, schedule: late }),
        completionHistory: {
          kind: "readable",
          history: [{ at: early.start, day: today, kind: "skip" }],
        },
      },
    );
    repository.addTask(
      {
        id: 6,
        text: "Unscheduled, lower score",
        status: "todo",
        importance: 1,
      },
      myDay(),
    );
    repository.addTask(
      {
        id: 7,
        text: "Unscheduled, higher score",
        status: "todo",
        importance: 7,
      },
      myDay(),
    );

    expect((await readShare()).sections).toEqual([
      {
        items: [
          {
            taskId: 3,
            name: "Tied, higher score",
            mark: "unfinished",
            schedule: early,
          },
          {
            taskId: 2,
            name: "Tied, lower score",
            mark: "unfinished",
            schedule: early,
          },
          { taskId: 1, name: "Late", mark: "unfinished", schedule: late },
          { taskId: 5, name: "Skipped", mark: "skipped", schedule: late },
        ],
      },
      {
        heading: "Unscheduled",
        items: [
          { taskId: 7, name: "Unscheduled, higher score", mark: "unfinished" },
          { taskId: 6, name: "Unscheduled, lower score", mark: "unfinished" },
          { taskId: 4, name: "Finished", mark: "done" },
        ],
      },
    ]);
  });

  it("translates the default title and unscheduled heading on every read", async () => {
    const { repository, readShare } = setup();
    repository.addTask({ id: 1, text: "Today" }, myDay());
    expect((await readShare()).defaultTitle).toBe("My Day");
    setupL10N("zh-CN", { "zh-CN": zhCN });

    const snapshot = await readShare();

    expect(snapshot.defaultTitle).toBe("我的一天");
    expect(snapshot.date).toEqual(today);
    expect(snapshot.sections[1]?.heading).toBe("未排期");
  });

  it("translates the default title when each snapshot is read", async () => {
    const { readShare } = setup();
    setupL10N("en", { en: { "My Day": "My Day" } });
    expect((await readShare()).defaultTitle).toBe("My Day");
    setupL10N("zh-CN", { "zh-CN": zhCN });
    expect((await readShare()).defaultTitle).toBe("我的一天");
  });
});
