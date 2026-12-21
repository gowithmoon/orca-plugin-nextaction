import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryLastFullReview } from "../../../tests/in-memory-last-full-review";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import type { ReviewRead } from "../../domain/review/review";
import { createReadProjectList } from "./read-project-list";
import { createReadReview, type ReadReviewResult } from "./read-review";

const weekly = { every: 1, unit: "week" } as const;
const october = (day: number) => ({ year: 2026, month: 10, day });

/**
 * A review plan: weekly, last reviewed on October `last` (none: no
 * interval), with a review-on day on October `on`.
 */
const plan = (last: number | null, on: number | null = null): ReviewRead => ({
  kind: "plan",
  plan: {
    interval: last === null ? null : weekly,
    lastReviewed: last === null ? null : october(last),
    reviewOn: on === null ? null : october(on),
  },
});

function setup(lastFullReviewAt: string | null = null, previewDays = 0) {
  const repository = createInMemoryTaskRepository();
  const lastFullReview = createInMemoryLastFullReview(lastFullReviewAt);
  const readReview = createReadReview({
    repository,
    // Wednesday October 14, 2026, 09:00 in UTC+8: the logical day October 14.
    clock: createFixedClock("2026-10-14T09:00:00+08:00"),
    dayBoundary: createFixedDayBoundary(),
    startPreviewDays: createFixedStartPreviewDays(previewDays),
    lastFullReview,
  });
  return { repository, lastFullReview, readReview };
}

/** The listed tasks' IDs, in order. */
const ids = (items: readonly { task: { id: number } }[]) =>
  items.map((item) => item.task.id);

describe("read review", () => {
  describe("tasks due for review", () => {
    it("lists only the tasks due for review, the earliest review due day first", async () => {
      const { repository, readReview } = setup();
      // Due October 13: reviewed October 6, weekly.
      repository.addTask({ id: 1, status: "todo", review: plan(6) });
      // Not due: its next review is October 16.
      repository.addTask({ id: 2, status: "todo", review: plan(9) });
      // Due October 2 by its review-on day, its interval coming later.
      repository.addTask({ id: 3, status: "waiting", review: plan(12, 2) });
      // Due today by its review-on day alone.
      repository.addTask({ id: 4, status: "someday", review: plan(null, 14) });
      repository.addTask({ id: 5, status: "todo" });
      // Due October 8.
      repository.addTask({ id: 6, status: "doing", review: plan(1) });

      const read = await readReview();

      expect(ids(read.steps.dueForReview.items)).toEqual([3, 6, 1, 4]);
    });

    it("does not list a done task, though its review plan has come due", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "done", review: plan(1, 2) });
      repository.addTask({ id: 2, status: "todo", review: plan(1) });

      const read = await readReview();

      expect(ids(read.steps.dueForReview.items)).toEqual([2]);
    });

    it("still lists a kept task after it is no longer due for review, in the place it was listed under, marked as kept", async () => {
      const { repository, readReview } = setup();
      // Due October 8.
      repository.addTask({ id: 1, status: "todo", review: plan(1) });
      // Listed under October 10, then marked reviewed today: no longer due.
      repository.addTask({ id: 2, status: "todo", review: plan(14) });
      // Due October 13.
      repository.addTask({ id: 3, status: "todo", review: plan(6) });
      // Kept but still due, now on October 9: listed by that day.
      repository.addTask({ id: 4, status: "todo", review: plan(2) });

      const read = await readReview({
        keep: {
          step: "dueForReview",
          tasks: new Map([
            [2, october(10)],
            [4, october(12)],
          ]),
        },
      });

      expect(
        read.steps.dueForReview.items.map((item) => [item.task.id, item.kept]),
      ).toEqual([
        [1, false],
        [4, false],
        [2, true],
        [3, false],
      ]);
    });

    it("counts only the tasks due for review, not a kept one", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", review: plan(1) });
      repository.addTask({ id: 2, status: "done", review: plan(1) });
      repository.addTask({ id: 3, status: "todo", review: plan(6) });

      expect(
        (
          await readReview({
            keep: { step: "dueForReview", tasks: new Map([[2, october(8)]]) },
          })
        ).steps.dueForReview.total,
      ).toBe(2);
    });

    it("does not list a kept task once it is no longer a task", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", review: plan(1) });
      repository.addTask({ id: 2, status: "todo", review: plan(1) });
      await repository.dropTask(2);

      const read = await readReview({
        keep: { step: "dueForReview", tasks: new Map([[2, october(8)]]) },
      });

      expect(ids(read.steps.dueForReview.items)).toEqual([1]);
    });
  });

  describe("inbox", () => {
    it("lists the tasks in the inbox, in the order they were captured", async () => {
      const { repository, readReview } = setup();
      repository.addTask({
        id: 1,
        status: "inbox",
        created: new Date("2026-10-12T08:00:00+08:00"),
      });
      repository.addTask({ id: 2, status: "todo" });
      repository.addTask({
        id: 3,
        status: "inbox",
        created: new Date("2026-10-10T08:00:00+08:00"),
      });
      repository.addTask({
        id: 4,
        status: "inbox",
        created: new Date("2026-10-13T08:00:00+08:00"),
      });

      const read = await readReview();

      expect(ids(read.steps.inbox.items)).toEqual([3, 1, 4]);
      expect(read.steps.inbox.total).toBe(3);
    });

    it("still lists a kept task after it left the inbox, in its place by capture, marked as kept", async () => {
      const { repository, readReview } = setup();
      repository.addTask({
        id: 1,
        status: "inbox",
        created: new Date("2026-10-12T08:00:00+08:00"),
      });
      // Clarified to todo while the step showed.
      repository.addTask({
        id: 2,
        status: "todo",
        created: new Date("2026-10-11T08:00:00+08:00"),
      });
      repository.addTask({
        id: 3,
        status: "inbox",
        created: new Date("2026-10-10T08:00:00+08:00"),
      });

      const read = await readReview({
        keep: { step: "inbox", tasks: new Set([2]) },
      });

      expect(
        read.steps.inbox.items.map((item) => [item.task.id, item.kept]),
      ).toEqual([
        [3, false],
        [2, true],
        [1, false],
      ]);
      expect(read.steps.inbox.total).toBe(2);
    });
  });

  describe("next actions", () => {
    it("lists the next actions, the highest score first, whatever blocks the others", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", importance: 2 });
      // Held back by its open subtask 3.
      repository.addTask({ id: 2, status: "todo", importance: 7 });
      repository.addTask({ id: 3, status: "todo" }, { parentId: 2 });
      repository.addTask({ id: 4, status: "doing", due: october(14) });
      repository.addTask({ id: 5, status: "waiting" });

      const read = await readReview();

      expect(ids(read.steps.nextActions.items)).toEqual([4, 3, 1]);
      expect(read.steps.nextActions.total).toBe(3);
    });

    it("still lists a kept task after it stopped being a next action, in its place by score, marked as kept", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", importance: 2 });
      // Changed to waiting while the step showed.
      repository.addTask({ id: 2, status: "waiting", importance: 7 });

      const read = await readReview({
        keep: { step: "nextActions", tasks: new Set([2]) },
      });

      expect(
        read.steps.nextActions.items.map((item) => [item.task.id, item.kept]),
      ).toEqual([
        [2, true],
        [1, false],
      ]);
      expect(read.steps.nextActions.total).toBe(1);
      // Still in the waiting step, as a waiting task.
      expect(read.steps.waiting.items).toEqual([
        expect.objectContaining({ kept: false }),
      ]);
    });
  });

  describe("waiting and someday", () => {
    it("lists the waiting tasks and the someday tasks in their own steps, the highest score first", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "waiting", importance: 2 });
      repository.addTask({ id: 2, status: "someday", importance: 2 });
      repository.addTask({ id: 3, status: "waiting", due: october(14) });
      repository.addTask({ id: 4, status: "someday", importance: 7 });
      repository.addTask({ id: 5, status: "todo" });
      // Under a waiting parent: parked, but still in its own status's step.
      repository.addTask({ id: 6, status: "someday" }, { parentId: 1 });

      const read = await readReview();

      expect(ids(read.steps.waiting.items)).toEqual([3, 1]);
      expect(read.steps.waiting.total).toBe(2);
      expect(ids(read.steps.someday.items)).toEqual([4, 6, 2]);
      expect(read.steps.someday.total).toBe(3);
    });

    it("still lists a kept task after it was activated, in its place by score, marked as kept", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "someday", importance: 2 });
      // Activated (to todo) while the step showed.
      repository.addTask({ id: 2, status: "todo", importance: 5 });
      repository.addTask({ id: 3, status: "someday", importance: 7 });

      const read = await readReview({
        keep: { step: "someday", tasks: new Set([2]) },
      });

      expect(
        read.steps.someday.items.map((item) => [item.task.id, item.kept]),
      ).toEqual([
        [3, false],
        [2, true],
        [1, false],
      ]);
      expect(read.steps.someday.total).toBe(2);
      // Kept in the someday step only.
      expect(read.steps.waiting.items).toEqual([]);
    });
  });

  describe("overdue tasks", () => {
    it("lists the overdue tasks, the earliest due date first", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", due: october(12) });
      // Due today: not overdue.
      repository.addTask({ id: 2, status: "todo", due: october(14) });
      repository.addTask({ id: 3, status: "waiting", due: october(3) });
      repository.addTask({ id: 4, status: "done", due: october(1) });
      repository.addTask({ id: 5, status: "someday", due: october(13) });
      repository.addTask({ id: 6, status: "todo" });

      const read = await readReview();

      expect(ids(read.steps.overdue.items)).toEqual([3, 1, 5]);
      expect(read.steps.overdue.total).toBe(3);
    });

    it("still lists a kept task after it was rescheduled to tomorrow, in the place its old due date gave it, marked as kept", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", due: october(3) });
      // Listed under October 8, then rescheduled to tomorrow.
      repository.addTask({ id: 2, status: "todo", due: october(15) });
      repository.addTask({ id: 3, status: "todo", due: october(12) });

      const read = await readReview({
        keep: { step: "overdue", tasks: new Map([[2, october(8)]]) },
      });

      expect(
        read.steps.overdue.items.map((item) => [item.task.id, item.kept]),
      ).toEqual([
        [1, false],
        [2, true],
        [3, false],
      ]);
      expect(read.steps.overdue.total).toBe(2);
      // It shows its new due date, and is due soon now.
      expect(read.steps.overdue.items[1]?.task.due).toEqual(october(15));
      expect(read.steps.dueSoon.items).toEqual([
        expect.objectContaining({ kept: false }),
      ]);
    });
  });

  describe("due in the next 7 days", () => {
    it("lists the tasks due from today to today plus 6, the earliest due date first", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "todo", due: october(20) });
      // Overdue: in the overdue step only.
      repository.addTask({ id: 2, status: "todo", due: october(13) });
      repository.addTask({ id: 3, status: "waiting", due: october(14) });
      // Today plus 7.
      repository.addTask({ id: 4, status: "todo", due: october(21) });
      repository.addTask({ id: 5, status: "done", due: october(15) });
      repository.addTask({ id: 6, status: "someday", due: october(16) });

      const read = await readReview();

      expect(ids(read.steps.dueSoon.items)).toEqual([3, 6, 1]);
      expect(read.steps.dueSoon.total).toBe(3);
    });
  });

  describe("the tasks as they are now", () => {
    it("reads every task by its ID, whatever step it is in or none", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "inbox" });
      repository.addTask({ id: 2, status: "done" });

      const { tasks } = await readReview();

      expect(tasks.get(1)?.status).toBe("inbox");
      expect(tasks.get(2)?.status).toBe("done");
      expect(tasks.get(3)).toBeUndefined();
    });

    it("gives the last day a start date lets a next action in: today plus the preview days", async () => {
      const { readReview } = setup(null, 2);

      const { today, startsBy } = await readReview();

      expect(today).toEqual(october(14));
      expect(startsBy).toEqual(october(16));
    });
  });

  describe("tasks in several steps", () => {
    it("lists a task in every step it belongs to", async () => {
      const { repository, readReview } = setup();
      // A next action due for review.
      repository.addTask({ id: 1, status: "todo", review: plan(1) });
      // A waiting task due for review.
      repository.addTask({ id: 2, status: "waiting", review: plan(null, 3) });

      const read = await readReview();

      expect(ids(read.steps.nextActions.items)).toEqual([1]);
      expect(ids(read.steps.waiting.items)).toEqual([2]);
      expect(ids(read.steps.dueForReview.items)).toEqual([2, 1]);
    });
  });

  describe("look back", () => {
    /** An entry of the completion history at `at` (local, UTC+8). */
    const recorded = (at: string, kind?: "skip") => ({
      at: new Date(`${at}+08:00`),
      day: october(Number(at.slice(8, 10))),
      ...(kind && { kind }),
    });
    const history = (...entries: ReturnType<typeof recorded>[]) => ({
      completionHistory: { kind: "readable" as const, history: entries },
    });
    const myDay = (...days: number[]) => ({
      myDay: {
        kind: "readable" as const,
        entries: days.map((day) => ({ day: october(day) })),
      },
    });

    it("lists the completions and skips since the last full review, the latest first", async () => {
      const { repository, readReview } = setup("2026-10-09T20:00:00+08:00");
      repository.addTask(
        { id: 1, status: "done" },
        history(
          recorded("2026-10-08T10:00:00"),
          recorded("2026-10-12T10:00:00"),
        ),
      );
      repository.addTask(
        { id: 2, status: "todo" },
        history(
          recorded("2026-10-10T10:00:00", "skip"),
          recorded("2026-10-13T10:00:00"),
        ),
      );

      const { lookBack } = (await readReview()).steps;

      expect(lookBack.entries.map((item) => [item.task.id, item.kind])).toEqual(
        [
          [2, "completion"],
          [1, "completion"],
          [2, "skip"],
        ],
      );
    });

    it("gives every completion and skip the project its task belongs to, or none", async () => {
      const { repository, readReview } = setup("2026-10-09T20:00:00+08:00");
      repository.addProject({ id: 1, text: "Move house", status: "active" });
      repository.addTask(
        { id: 2, status: "done" },
        { parentId: 1, ...history(recorded("2026-10-12T10:00:00")) },
      );
      repository.addTask(
        { id: 3, status: "todo" },
        history(recorded("2026-10-11T10:00:00", "skip")),
      );

      const { lookBack } = (await readReview()).steps;

      expect(
        lookBack.entries.map((item) => [
          item.task.id,
          item.project?.text ?? null,
        ]),
      ).toEqual([
        [2, "Move house"],
        [3, null],
      ]);
    });

    it("lists the tasks planned but not done since the last full review", async () => {
      const { repository, readReview } = setup("2026-10-09T20:00:00+08:00");
      repository.addTask({ id: 1, status: "todo" }, myDay(10));
      // Before the last full review's logical day.
      repository.addTask({ id: 2, status: "todo" }, myDay(8));
      repository.addTask({ id: 3, status: "done" }, myDay(11));

      const { lookBack } = (await readReview()).steps;

      expect(ids(lookBack.items)).toEqual([1]);
      expect(lookBack.total).toBe(1);
    });

    it("starts at the logical day 7 days ago when no full review was completed", async () => {
      const { repository, readReview } = setup(null);
      // Today is October 14; the logical day October 7 starts at 05:00.
      repository.addTask(
        { id: 1, status: "done" },
        history(recorded("2026-10-07T04:30:00")),
      );
      repository.addTask(
        { id: 2, status: "done" },
        history(recorded("2026-10-07T05:30:00")),
      );

      const { lookBack } = (await readReview()).steps;

      expect(lookBack.entries.map((item) => item.task.id)).toEqual([2]);
      expect(lookBack.since).toEqual(new Date("2026-10-07T05:00:00+08:00"));
    });

    it("spans the logical days from its start to today", async () => {
      // Completed on the logical day October 9; today is October 14.
      const since = setup("2026-10-09T20:00:00+08:00");
      const fallback = setup(null);

      expect((await since.readReview()).steps.lookBack.days).toBe(5);
      expect((await fallback.readReview()).steps.lookBack.days).toBe(7);
    });

    it("lists the tasks created since the last full review, the earliest first, whatever their status", async () => {
      const { repository, readReview } = setup("2026-10-09T20:00:00+08:00");
      const created = (at: string) => ({ created: new Date(`${at}+08:00`) });
      repository.addTask({
        id: 1,
        status: "todo",
        ...created("2026-10-12T08:00:00"),
      });
      // Before the last full review.
      repository.addTask({
        id: 2,
        status: "inbox",
        ...created("2026-10-09T19:00:00"),
      });
      repository.addTask({
        id: 3,
        status: "done",
        ...created("2026-10-10T08:00:00"),
      });

      const { lookBack } = (await readReview()).steps;

      expect(lookBack.created.map((item) => item.task.id)).toEqual([3, 1]);
    });

    it("skips a completion history it cannot read", async () => {
      const { repository, readReview } = setup(null);
      repository.addTask(
        { id: 1, status: "done" },
        {
          completionHistory: {
            kind: "unreadable",
            reason: "unknown version 2",
          },
        },
      );

      const { lookBack } = (await readReview()).steps;

      expect(lookBack.entries).toEqual([]);
    });
  });

  describe("summary", () => {
    it("counts the completions in look back", async () => {
      const { repository, readReview } = setup("2026-10-09T20:00:00+08:00");
      repository.addTask(
        { id: 1, status: "todo" },
        {
          completionHistory: {
            kind: "readable",
            history: [
              // Before the last full review.
              { at: new Date("2026-10-09T10:00:00+08:00"), day: october(9) },
              { at: new Date("2026-10-10T10:00:00+08:00"), day: october(10) },
              {
                at: new Date("2026-10-11T10:00:00+08:00"),
                day: october(11),
                kind: "skip",
              },
              { at: new Date("2026-10-12T10:00:00+08:00"), day: october(12) },
            ],
          },
        },
      );

      expect((await readReview()).summary.completedInLookBack).toBe(2);
    });

    it("reads the tasks left in the inbox, the overdue tasks and the tasks due for review from their steps' totals", async () => {
      const { repository, readReview } = setup();
      repository.addTask({ id: 1, status: "inbox" });
      repository.addTask({ id: 2, status: "inbox", due: october(1) });
      // Overdue: due yesterday.
      repository.addTask({ id: 3, status: "todo", due: october(13) });
      // Not overdue: due today.
      repository.addTask({ id: 4, status: "todo", due: october(14) });
      // Done: neither overdue nor due for review.
      repository.addTask({
        id: 5,
        status: "done",
        due: october(2),
        review: plan(1),
      });
      // Overdue and due for review.
      repository.addTask({
        id: 6,
        status: "someday",
        due: october(10),
        review: plan(1),
      });

      const { steps } = await readReview();

      expect(steps.inbox.total).toBe(2);
      expect(steps.overdue.total).toBe(3);
      expect(steps.dueForReview.total).toBe(1);
    });

    it("gives when the last full review was completed and how many logical days ago", async () => {
      // October 9, 23:30 in UTC+8: the logical day October 9.
      const { readReview } = setup("2026-10-09T23:30:00+08:00");

      const { lastFullReview } = await readReview();

      expect(lastFullReview?.at).toEqual(new Date("2026-10-09T15:30:00Z"));
      expect(lastFullReview?.daysAgo).toBe(5);
    });

    it("counts a full review completed before the day boundary toward the logical day before", async () => {
      // October 14, 03:00 in UTC+8: still the logical day October 13.
      const { readReview } = setup("2026-10-14T03:00:00+08:00");

      expect((await readReview()).lastFullReview?.daysAgo).toBe(1);
    });

    it("counts the projects with no next action and those without progress, a project with both in each", async () => {
      const { repository, readReview } = setup();
      const longAgo = new Date("2026-09-01T10:00:00+08:00");
      const recently = new Date("2026-10-10T10:00:00+08:00");
      // Both: active, no task, created long ago.
      repository.addProject({ id: 1, status: "active", created: longAgo });
      // Neither: a next action added recently.
      repository.addProject({ id: 2, status: "active", created: longAgo });
      repository.addTask(
        { id: 3, status: "todo", created: recently },
        { parentId: 2 },
      );
      // Without progress only: waiting since long ago.
      repository.addProject({ id: 4, status: "active", created: longAgo });
      repository.addTask(
        { id: 5, status: "waiting", created: longAgo },
        { parentId: 4 },
      );
      // No next action only: active, no task, created recently.
      repository.addProject({ id: 6, status: "active", created: recently });
      // Neither: planning.
      repository.addProject({ id: 7, status: "planning", created: longAgo });

      const { summary } = await readReview();

      expect(summary.projectsWithNoNextAction).toBe(2);
      expect(summary.projectsWithoutProgress).toBe(2);
    });

    it("counts no project when there is none", async () => {
      const { readReview } = setup();

      const { summary } = await readReview();

      expect(summary.projectsWithNoNextAction).toBe(0);
      expect(summary.projectsWithoutProgress).toBe(0);
    });

    it("counts no project while the project tag is paused", async () => {
      const { repository, readReview } = setup();
      repository.addProject({
        id: 1,
        status: "active",
        created: new Date("2026-09-01T10:00:00+08:00"),
      });
      repository.pauseProjectTag(true);

      const { summary } = await readReview();

      expect(summary.projectsWithNoNextAction).toBe(0);
      expect(summary.projectsWithoutProgress).toBe(0);
    });

    it("gives no last full review when none was completed or its moment is lost", async () => {
      const { readReview } = setup(null);

      expect((await readReview()).lastFullReview).toBeNull();
    });
  });
});

describe("read review: the project on a card", () => {
  it("gives every listed task the project it belongs to, or none, in each kind of step", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, text: "Move house", status: "active" });
    repository.addTask({ id: 2, status: "inbox" }, { project: [1] });
    repository.addTask({ id: 3, status: "waiting" }, { parentId: 1 });
    repository.addTask({ id: 4, status: "waiting" });
    repository.addTask(
      { id: 5, status: "todo", due: october(10) },
      { parentId: 1 },
    );

    const { steps } = await readReview();

    const projects = (items: readonly ReviewItemLike[]) =>
      items.map((item) => [item.task.id, item.project?.text ?? null]);
    expect(projects(steps.inbox.items)).toEqual([[2, "Move house"]]);
    expect(projects(steps.waiting.items).sort()).toEqual([
      [3, "Move house"],
      [4, null],
    ]);
    expect(projects(steps.overdue.items)).toEqual([[5, "Move house"]]);
  });
});

interface ReviewItemLike {
  readonly task: { readonly id: number };
  readonly project: { readonly text: string } | null;
}

/**
 * The projects step's groups as their project status and their projects'
 * IDs, a kept one as "<id> kept".
 */
function projectGroups(read: ReadReviewResult) {
  if (read.projects.kind !== "projects")
    throw new Error(`the projects step reads ${read.projects.kind}`);
  return read.projects.groups.map((group) => [
    group.status,
    group.projects.map((node) =>
      node.faded === "kept" ? `${node.project.id} kept` : node.project.id,
    ),
  ]);
}

describe("read review: the projects step", () => {
  it("lists the projects not done and the done ones with tasks not done, grouped by project status", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "done" });
    repository.addTask({ id: 2, status: "todo" }, { parentId: 1 });
    // Done, every task done: not listed.
    repository.addProject({ id: 3, status: "done" });
    repository.addTask({ id: 4, status: "done" }, { parentId: 3 });
    // Done without a task: not listed either.
    repository.addProject({ id: 5, status: "done" });
    repository.addProject({ id: 6, status: "someday" });
    repository.addProject({ id: 7, status: "paused" });
    repository.addProject({ id: 8, status: "planning" });
    repository.addProject({ id: 9, status: "active" });

    expect(projectGroups(await readReview())).toEqual([
      ["active", [9]],
      ["planning", [8]],
      ["paused", [7]],
      ["someday", [6]],
      ["done", [1]],
    ]);
  });

  it("leaves out a project with a review plan not due and nothing wrong, listing one without a plan", async () => {
    const { repository, readReview } = setup();
    // Not due: its next review is October 16.
    repository.addProject({ id: 1, status: "paused", review: plan(9) });
    repository.addProject({ id: 2, status: "paused" });

    expect(projectGroups(await readReview())).toEqual([["paused", [2]]]);
  });

  it("lists a project with a review plan once it is due for review, by its interval or its review-on day", async () => {
    const { repository, readReview } = setup();
    // Due October 13: reviewed October 6, weekly.
    repository.addProject({ id: 1, status: "paused", review: plan(6) });
    // Due today by its review-on day, its interval coming later.
    repository.addProject({ id: 2, status: "someday", review: plan(12, 14) });
    // Not due: its review-on day is tomorrow.
    repository.addProject({
      id: 3,
      status: "planning",
      review: plan(null, 15),
    });

    expect(projectGroups(await readReview())).toEqual([
      ["paused", [1]],
      ["someday", [2]],
    ]);
  });

  it("lists a project with a review plan not due when it is overdue, lacks a next action or is without recent progress", async () => {
    const { repository, readReview } = setup();
    const longAgo = new Date("2026-09-01T10:00:00+08:00");
    const recently = new Date("2026-10-10T10:00:00+08:00");
    // Not due for review: next review October 16.
    const notDue = plan(9);
    // Overdue only: due yesterday, a next action added recently.
    repository.addProject({
      id: 1,
      status: "active",
      due: october(13),
      created: recently,
      review: notDue,
    });
    repository.addTask(
      { id: 2, status: "todo", created: recently },
      { parentId: 1 },
    );
    // Lacking a next action only: no task, created recently.
    repository.addProject({
      id: 3,
      status: "active",
      created: recently,
      review: notDue,
    });
    // Without recent progress only: waiting since long ago.
    repository.addProject({
      id: 4,
      status: "active",
      created: longAgo,
      review: notDue,
    });
    repository.addTask(
      { id: 5, status: "waiting", created: longAgo },
      { parentId: 4 },
    );
    // Nothing wrong: a next action added recently.
    repository.addProject({
      id: 6,
      status: "active",
      created: recently,
      review: notDue,
    });
    repository.addTask(
      { id: 7, status: "todo", created: recently },
      { parentId: 6 },
    );

    const [group, ...others] = projectGroups(await readReview());

    expect(others).toEqual([]);
    expect(group?.[0]).toBe("active");
    expect(group?.[1]).toEqual(expect.arrayContaining([1, 3, 4]));
    expect(group?.[1]).toHaveLength(3);
  });

  it("lists a done project with tasks not done whatever its review plan", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "done", review: plan(9) });
    repository.addTask({ id: 2, status: "todo" }, { parentId: 1 });

    expect(projectGroups(await readReview())).toEqual([["done", [1]]]);
  });

  it("still lists a project marked reviewed in the step, faded, though its plan no longer lets it in", async () => {
    const { repository, readReview } = setup();
    // Listed as due, then marked reviewed today: next review October 21.
    repository.addProject({ id: 1, status: "paused", review: plan(14) });

    const read = await readReview({
      keep: {
        step: "projects",
        projects: new Set([1]),
        reviewed: new Set([1]),
      },
    });

    expect(projectGroups(read)).toEqual([["paused", ["1 kept"]]]);
    if (read.projects.kind !== "projects") throw new Error(read.projects.kind);
    expect(read.projects.total).toBe(0);
  });

  it("fades a project marked reviewed in the step though it still belongs to it, still counting it", async () => {
    const { repository, readReview } = setup();
    // Marked reviewed today, but overdue since yesterday: still in the step.
    repository.addProject({
      id: 1,
      status: "active",
      due: october(13),
      review: plan(14),
    });
    repository.addProject({ id: 2, status: "active" });

    const read = await readReview({
      keep: {
        step: "projects",
        projects: new Set([1, 2]),
        reviewed: new Set([1]),
      },
    });

    expect(projectGroups(read)).toEqual([
      ["active", expect.arrayContaining(["1 kept", 2])],
    ]);
    if (read.projects.kind !== "projects") throw new Error(read.projects.kind);
    expect(read.projects.total).toBe(2);
  });

  it("orders each group as the project list does: the highest score first", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "active", importance: 1 });
    repository.addProject({ id: 2, status: "active", importance: 5 });
    repository.addProject({ id: 3, status: "active", importance: 3 });
    const readProjectList = createReadProjectList({
      repository,
      clock: createFixedClock("2026-10-14T09:00:00+08:00"),
      dayBoundary: createFixedDayBoundary(),
      startPreviewDays: createFixedStartPreviewDays(),
    });

    const read = await readReview();
    const list = await readProjectList();

    expect(projectGroups(read)).toEqual([["active", [2, 3, 1]]]);
    if (list.kind !== "projects") throw new Error(list.kind);
    if (read.projects.kind !== "projects") throw new Error(read.projects.kind);
    expect(read.projects.groups).toEqual(list.groups);
  });

  it("still lists a kept project after it left the step, faded, in the group of its project status now", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "active" });
    // Listed as active, then set to done with every task done: it left.
    repository.addProject({ id: 2, status: "done" });
    repository.addTask({ id: 3, status: "done" }, { parentId: 2 });

    const read = await readReview({
      keep: {
        step: "projects",
        projects: new Set([1, 2]),
        reviewed: new Set(),
      },
    });

    expect(projectGroups(read)).toEqual([
      ["active", [1]],
      ["done", ["2 kept"]],
    ]);
  });

  it("moves a kept project still in the step, its status changed, to the group of its new project status, not faded", async () => {
    const { repository, readReview } = setup();
    // Listed as active, then paused.
    repository.addProject({ id: 1, status: "paused" });

    const read = await readReview({
      keep: { step: "projects", projects: new Set([1]), reviewed: new Set() },
    });

    expect(projectGroups(read)).toEqual([["paused", [1]]]);
  });

  it("does not list a kept project once it is no longer a project", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "active" });
    repository.addProject({ id: 2, status: "active" });
    await repository.dropProject(2, []);

    const read = await readReview({
      keep: {
        step: "projects",
        projects: new Set([1, 2]),
        reviewed: new Set(),
      },
    });

    expect(projectGroups(read)).toEqual([["active", [1]]]);
  });

  it("counts only the projects in the step, not a kept one", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "active" });
    repository.addProject({ id: 2, status: "someday" });
    repository.addProject({ id: 3, status: "done" });

    const read = await readReview({
      keep: {
        step: "projects",
        projects: new Set([1, 2, 3]),
        reviewed: new Set(),
      },
    });

    if (read.projects.kind !== "projects") throw new Error(read.projects.kind);
    expect(read.projects.total).toBe(2);
  });

  it("keeps no project for another step", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "done" });

    const read = await readReview({
      keep: { step: "inbox", tasks: new Set([1]) },
    });

    expect(projectGroups(read)).toEqual([]);
  });

  it("reads as paused while the project tag is paused, the other steps as usual", async () => {
    const { repository, readReview } = setup();
    repository.addProject({ id: 1, status: "active" });
    repository.addTask({ id: 2, status: "inbox" }, { parentId: 1 });
    repository.pauseProjectTag(true);

    const read = await readReview();

    expect(read.projects.kind).toBe("paused");
    expect(ids(read.steps.inbox.items)).toEqual([2]);
  });
});
