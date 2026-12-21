import { describe, expect, it } from "vitest";
import type { CalendarDate, Task } from "../task/task";
import {
  emptyHandledInReview,
  handledByChange,
  recordHandledProject,
  recordHandledTask,
  summarizeHandledInReview,
} from "./handled-in-review";

describe("handled in this review", () => {
  it("summarizes a new review with no handled steps", () => {
    expect(summarizeHandledInReview(emptyHandledInReview)).toEqual({
      steps: [],
      totalTasks: 0,
    });
  });

  it("counts a task only once when handled twice in the same step", () => {
    const first = recordHandledTask(emptyHandledInReview, "inbox", {
      id: 8,
      text: "Plan the move",
    });
    const repeat = recordHandledTask(first, "inbox", {
      id: 8,
      text: "Plan the move",
    });

    expect(summarizeHandledInReview(repeat)).toEqual({
      steps: [{ step: "inbox", count: 1, names: ["Plan the move"] }],
      totalTasks: 1,
    });
  });

  it("counts the same task in both steps and only once in the total", () => {
    const task = { id: 8, text: "Plan the move" };
    const inbox = recordHandledTask(emptyHandledInReview, "inbox", task);
    const dueSoon = recordHandledTask(inbox, "dueSoon", task);

    expect(summarizeHandledInReview(dueSoon)).toEqual({
      steps: [
        { step: "inbox", count: 1, names: ["Plan the move"] },
        { step: "dueSoon", count: 1, names: ["Plan the move"] },
      ],
      totalTasks: 1,
    });
  });

  it("counts marked projects separately, including a block that is also a task", () => {
    const block = { id: 8, text: "Plan the move" };
    const inbox = recordHandledTask(emptyHandledInReview, "inbox", block);
    const projects = recordHandledProject(inbox, block);
    const repeat = recordHandledProject(projects, block);

    expect(summarizeHandledInReview(repeat)).toEqual({
      steps: [
        { step: "inbox", count: 1, names: ["Plan the move"] },
        { step: "projects", count: 1, names: ["Plan the move"] },
      ],
      totalTasks: 1,
    });
  });

  it("lists only steps where items were handled, in review order", () => {
    const overdue = recordHandledTask(emptyHandledInReview, "overdue", {
      id: 5,
      text: "Renew insurance",
    });
    const inbox = recordHandledTask(overdue, "inbox", {
      id: 8,
      text: "Plan the move",
    });

    expect(summarizeHandledInReview(inbox).steps).toEqual([
      { step: "inbox", count: 1, names: ["Plan the move"] },
      { step: "overdue", count: 1, names: ["Renew insurance"] },
    ]);
  });
});

describe("handled in a step by a change to the task", () => {
  const today: CalendarDate = { year: 2026, month: 12, day: 21 };
  const days = { today, startsBy: today };
  const base: Task = {
    id: 8,
    text: "Plan the move",
    searchText: "",
    created: new Date("2026-12-01T00:00:00Z"),
    status: "inbox",
    importance: 4,
    urgency: 4,
    effort: 4,
    start: null,
    due: null,
    contexts: [],
    tags: [],
    note: null,
    sequential: false,
    dependencies: [],
    dependencyMode: "all",
    dependencyDelay: 0,
    recurrence: { kind: "none" },
    review: { kind: "none" },
    reminders: { kind: "none" },
    standingSchedule: { kind: "none" },
    customProperties: {},
    anomalies: [],
  };
  const listed = (task: Partial<Task>) => ({
    task: { ...base, ...task },
    days,
  });

  it("counts an inbox task clarified into another status", () => {
    const inInbox = listed({ status: "inbox" });
    expect(
      handledByChange("inbox", inInbox, { ...inInbox.task, status: "todo" }),
    ).toBe(true);
  });

  it("counts an inbox task dropped: it is no longer a task", () => {
    expect(
      handledByChange("inbox", listed({ status: "inbox" }), undefined),
    ).toBe(true);
  });

  it("counts an overdue task rescheduled to a day not yet over", () => {
    const overdue = listed({
      status: "todo",
      due: { year: 2026, month: 12, day: 18 },
    });
    expect(
      handledByChange("overdue", overdue, {
        ...overdue.task,
        due: { year: 2026, month: 12, day: 22 },
      }),
    ).toBe(true);
  });

  it("counts an overdue task done", () => {
    const overdue = listed({
      status: "todo",
      due: { year: 2026, month: 12, day: 18 },
    });
    expect(
      handledByChange("overdue", overdue, { ...overdue.task, status: "done" }),
    ).toBe(true);
  });

  it("counts a task due soon whose due date moved past the next 7 days", () => {
    const dueSoon = listed({
      status: "todo",
      due: { year: 2026, month: 12, day: 23 },
    });
    expect(
      handledByChange("dueSoon", dueSoon, {
        ...dueSoon.task,
        due: { year: 2027, month: 1, day: 15 },
      }),
    ).toBe(true);
  });

  it("does not count a task due soon that is unchanged as the day passes", () => {
    // Due today when listed: overdue tomorrow, but nothing was done to it.
    const dueSoon = listed({ status: "todo", due: today });
    expect(handledByChange("dueSoon", dueSoon, dueSoon.task)).toBe(false);
  });

  it("does not count a task due soon whose contexts alone changed", () => {
    const dueSoon = listed({
      status: "todo",
      due: { year: 2026, month: 12, day: 23 },
    });
    expect(
      handledByChange("dueSoon", dueSoon, {
        ...dueSoon.task,
        contexts: ["home"],
      }),
    ).toBe(false);
  });

  it("counts a next action put to waiting", () => {
    const next = listed({ status: "todo" });
    expect(
      handledByChange("nextActions", next, { ...next.task, status: "waiting" }),
    ).toBe(true);
  });

  it("counts a next action whose start date was put off past the preview", () => {
    const next = listed({ status: "todo" });
    expect(
      handledByChange("nextActions", next, {
        ...next.task,
        start: { year: 2026, month: 12, day: 28 },
      }),
    ).toBe(true);
  });

  it("does not count a next action started within the preview days", () => {
    const next = {
      task: { ...base, status: "todo" as const },
      days: { today, startsBy: { year: 2026, month: 12, day: 23 } },
    };
    expect(
      handledByChange("nextActions", next, {
        ...next.task,
        start: { year: 2026, month: 12, day: 23 },
      }),
    ).toBe(false);
  });

  it("does not count a next action unchanged itself, though another task now blocks it", () => {
    const next = listed({ status: "doing" });
    expect(handledByChange("nextActions", next, next.task)).toBe(false);
  });

  it("counts a waiting task back to todo and a someday task activated", () => {
    const waiting = listed({ status: "waiting" });
    const someday = listed({ status: "someday" });
    expect(
      handledByChange("waiting", waiting, { ...waiting.task, status: "todo" }),
    ).toBe(true);
    expect(
      handledByChange("someday", someday, { ...someday.task, status: "todo" }),
    ).toBe(true);
  });

  it("counts a task planned but not done in look back once it is done", () => {
    const planned = listed({ status: "todo" });
    expect(
      handledByChange("lookBack", planned, { ...planned.task, status: "done" }),
    ).toBe(true);
    expect(
      handledByChange("lookBack", planned, {
        ...planned.task,
        status: "doing",
      }),
    ).toBe(false);
  });

  it("counts a task due for review once it is no longer due", () => {
    const plan = {
      interval: null,
      lastReviewed: null,
      reviewOn: { year: 2026, month: 12, day: 20 },
    };
    const due = listed({ status: "todo", review: { kind: "plan", plan } });
    expect(
      handledByChange("dueForReview", due, {
        ...due.task,
        review: {
          kind: "plan",
          plan: { ...plan, lastReviewed: today, reviewOn: null },
        },
      }),
    ).toBe(true);
    expect(
      handledByChange("dueForReview", due, { ...due.task, importance: 6 }),
    ).toBe(false);
  });

  it("does not count a task that no longer belonged to the step when listed", () => {
    // Kept in the inbox's list after it was clarified: already counted then.
    const kept = listed({ status: "todo" });
    expect(handledByChange("inbox", kept, undefined)).toBe(false);
  });

  it("does not count an inbox task whose note alone was changed", () => {
    const inInbox = listed({ status: "inbox" });
    expect(
      handledByChange("inbox", inInbox, { ...inInbox.task, note: "Call Ann" }),
    ).toBe(false);
  });
});
