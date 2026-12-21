import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import type { RecurrenceRule } from "../../domain/recurrence/recurrence";
import { createReadTaskShare } from "./read-task-share";

const today = { year: 2026, month: 10, day: 18 };
const yesterday = { ...today, day: 17 };
const now = new Date(2026, 9, 19, 3);

const rule: RecurrenceRule = {
  period: { unit: "day", interval: 1 },
  basis: "schedule",
  paused: true,
};

function setup() {
  const repository = createInMemoryTaskRepository();
  const readShare = createReadTaskShare({
    repository,
    clock: createFixedClock(now),
    dayBoundary: createFixedDayBoundary({ hours: 5, minutes: 0 }),
    startPreviewDays: createFixedStartPreviewDays(),
  });
  return { repository, readShare };
}

describe("read task share", () => {
  it("takes a snapshot of the source task on the current logical day", async () => {
    const { repository, readShare } = setup();
    repository.addProject({ id: 10, text: "Website" });
    repository.addProject({ id: 11, text: "Other project" });
    repository.addTask(
      { id: 1, text: "Release", status: "done", note: "Private" },
      { project: [10] },
    );
    repository.addTask(
      { id: 2, text: "Publish", status: "waiting" },
      { parentId: 1, project: [11] },
    );
    repository.addMirror(50, 2);

    expect(await readShare(50)).toMatchObject({
      kind: "task",
      taskId: 2,
      defaultTitle: "Publish",
      date: { year: 2026, month: 10, day: 18 },
      generatedAt: now,
      status: "waiting",
      projectName: "Website",
      parentTaskName: "Release",
      subtaskCounts: { done: 0, total: 0 },
      sections: [],
    });
  });

  it("shares only direct subtasks in note order and counts those done", async () => {
    const { repository, readShare } = setup();
    repository.addTask({ id: 1 });
    repository.addBlock(10, { parentId: 1, position: 2 });
    repository.addTask(
      { id: 2, text: "Ship it", status: "doing" },
      { parentId: 1, position: 5 },
    );
    repository.addTask(
      { id: 3, text: "Check it", status: "done" },
      { parentId: 10, position: 3 },
    );
    repository.addTask({ id: 4, status: "done" }, { parentId: 3, position: 4 });
    repository.addTask({ id: 5, status: "done" });

    const share = await readShare(1);
    expect(share).toMatchObject({ subtaskCounts: { done: 1, total: 2 } });
    expect(share.sections).toEqual([
      {
        items: [
          { taskId: 3, name: "Check it", mark: "done" },
          { taskId: 2, name: "Ship it", mark: "doing" },
        ],
      },
    ]);
  });

  it("shares the task's own ratings, ordered contexts and tags, and note, but not its score", async () => {
    const { repository, readShare } = setup();
    repository.addTask({ id: 1, importance: 7, urgency: 7, note: "Parent" });
    repository.addTask(
      {
        id: 2,
        importance: 6,
        urgency: 1,
        effort: 3,
        contexts: ["Office", "Home"],
        tags: ["Release", "Checklist"],
        note: "First line\nSecond line",
      },
      { parentId: 1 },
    );

    const snapshot = await readShare(2);
    expect(snapshot).toMatchObject({
      importance: 6,
      urgency: 1,
      effort: 3,
      contexts: ["Office", "Home"],
      tags: ["Release", "Checklist"],
      note: "First line\nSecond line",
    });
    expect(snapshot).not.toHaveProperty("score");
  });

  it("shares filled custom properties in definition order with only live block references", async () => {
    const { repository, readShare } = setup();
    repository.setCustomPropertyDefinitions([
      { name: "Owner", kind: "blockRefs", scope: null },
      { name: "Estimate", kind: "number" },
      { name: "Comment", kind: "text" },
      { name: "Checked", kind: "boolean" },
      { name: "Approved", kind: "boolean" },
      { name: "Source", kind: "text" },
      { name: "Related", kind: "blockRefs", scope: null },
      { name: "Region", kind: "single", choices: [] },
      { name: "Channels", kind: "multi", choices: [] },
      { name: "Date", kind: "date" },
      { name: "Moment", kind: "datetime" },
      { name: "Time", kind: "time" },
    ]);
    repository.addBlock(26, { text: "Ada" });
    repository.addBlock(27, { text: "Grace" });
    repository.addTask({
      id: 1,
      customProperties: {
        Estimate: { kind: "number", value: 0 },
        Owner: { kind: "blockRefs", value: [27, 99, 26] },
        Comment: { kind: "text", value: " \n " },
        Checked: { kind: "boolean", value: false },
        Approved: { kind: "boolean", value: true },
        Related: { kind: "blockRefs", value: [99] },
        Channels: { kind: "multi", value: [] },
        Date: { kind: "date", value: today },
        Moment: { kind: "datetime", value: now },
        Time: { kind: "time", value: { hours: 0, minutes: 5 } },
      },
    });

    expect((await readShare(1)).customProperties).toEqual([
      { name: "Owner", value: { kind: "blockRefs", value: ["Grace", "Ada"] } },
      { name: "Estimate", value: { kind: "number", value: 0 } },
      { name: "Approved", value: { kind: "boolean", value: true } },
      { name: "Date", value: { kind: "date", value: today } },
      { name: "Moment", value: { kind: "datetime", value: now } },
      {
        name: "Time",
        value: { kind: "time", value: { hours: 0, minutes: 5 } },
      },
    ]);
    expect(repository.writeCount()).toBe(0);
  });

  it("uses the last actual completion's logical day instead of the due date", async () => {
    const { repository, readShare } = setup();
    repository.addTask(
      { id: 1, status: "done", due: yesterday },
      {
        completionHistory: {
          kind: "readable",
          history: [
            { at: new Date(2026, 9, 17, 2), day: { ...today, day: 16 } },
            { at: now, day: today },
            {
              at: new Date(2026, 9, 19, 6),
              day: { ...today, day: 19 },
              kind: "skip",
            },
          ],
        },
      },
    );
    expect(await readShare(1)).toMatchObject({
      timing: { kind: "completed", day: today },
    });
    expect(repository.writeCount()).toBe(0);
  });

  it("does not substitute the due date for a missing completion record", async () => {
    const { repository, readShare } = setup();
    repository.addTask({ id: 1, status: "done", due: yesterday });
    expect(await readShare(1)).toMatchObject({ timing: null });
  });

  it.each([
    { due: yesterday, overdue: true },
    { due: today, overdue: false },
  ])(
    "judges a due date against the logical day: $due.day",
    async ({ due, overdue }) => {
      const { repository, readShare } = setup();
      repository.addTask({ id: 1, status: "doing", due });
      expect(await readShare(1)).toMatchObject({
        timing: { kind: "due", day: due, overdue },
      });
    },
  );

  it("shares a stored rule and counts only completions, not skips", async () => {
    const { repository, readShare } = setup();
    repository.addTask(
      { id: 1, recurrence: { kind: "rule", rule }, status: "todo", due: today },
      {
        completionHistory: {
          kind: "readable",
          history: [
            { at: new Date(2026, 9, 16, 6), day: { ...today, day: 16 } },
            {
              at: new Date(2026, 9, 17, 6),
              day: yesterday,
              kind: "completion",
            },
            { at: now, day: today, kind: "skip" },
          ],
        },
      },
    );
    expect(await readShare(1)).toMatchObject({
      timing: { kind: "due", day: today, overdue: false },
      recurrence: { rule, completions: { count: 2, latestDay: yesterday } },
    });
    expect(repository.writeCount()).toBe(0);
  });

  it.each([
    { kind: "readable", history: [] },
    { kind: "unreadable", reason: "unknown version" },
  ] as const)(
    "shares only the rule with no completions ($kind)",
    async (completionHistory) => {
      const { repository, readShare } = setup();
      repository.addTask(
        { id: 1, recurrence: { kind: "rule", rule } },
        { completionHistory },
      );
      expect((await readShare(1)).recurrence).toEqual({ rule });
    },
  );

  it("reports that the requested block is not a task", async () => {
    const { repository, readShare } = setup();
    repository.addProject({ id: 1, text: "Website" });
    await expect(readShare(1)).rejects.toThrow("block 1 is not a task");
  });

  it("uses the usual fallback for a task without text", async () => {
    const { repository, readShare } = setup();
    repository.addTask({ id: 1, text: "  ", status: "inbox" });
    expect(await readShare(1)).toMatchObject({
      taskId: 1,
      status: "inbox",
      defaultTitle: "(No text)",
      projectName: null,
      parentTaskName: null,
      timing: null,
      recurrence: null,
    });
  });
});
