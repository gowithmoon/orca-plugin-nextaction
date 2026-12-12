import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import {
  createInMemoryTaskRepository,
  type InMemoryTaskRepository,
} from "../../../tests/in-memory-task-repository";
import { NotAProjectError } from "../ports/task-repository";
import { ReviewUnreadableError } from "./review-unreadable-error";
import { createSetProjectReviewPlan } from "./set-project-review-plan";

const weekly = { every: 1, unit: "week" } as const;
const monthly = { every: 1, unit: "month" } as const;
const oct1 = { year: 2026, month: 10, day: 1 };
const oct14 = { year: 2026, month: 10, day: 14 };
const oct20 = { year: 2026, month: 10, day: 20 };

const deps = (repository: InMemoryTaskRepository) => ({
  repository,
  // Wednesday October 14, 2026, 09:00 in UTC+8.
  clock: createFixedClock("2026-10-14T09:00:00+08:00"),
  dayBoundary: createFixedDayBoundary(),
});

describe("set a project's review plan (#274)", () => {
  it("a new review interval is written with today as the last reviewed day, in one write", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10, status: "paused" });
    await createSetProjectReviewPlan(deps(repository))(10, {
      interval: weekly,
      reviewOn: null,
    });
    expect((await repository.getProject(10))?.review).toEqual({
      kind: "plan",
      plan: { interval: weekly, lastReviewed: oct14, reviewOn: null },
    });
    expect(repository.writeCount()).toBe(1);
  });

  it("changing the interval and setting a review-on day keeps the last reviewed day", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({
      id: 10,
      review: {
        kind: "plan",
        plan: { interval: weekly, lastReviewed: oct1, reviewOn: null },
      },
    });
    await createSetProjectReviewPlan(deps(repository))(10, {
      interval: monthly,
      reviewOn: oct20,
    });
    expect((await repository.getProject(10))?.review).toEqual({
      kind: "plan",
      plan: { interval: monthly, lastReviewed: oct1, reviewOn: oct20 },
    });
  });

  it("removing the interval and the review-on day leaves no review plan to go by", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({
      id: 10,
      review: {
        kind: "plan",
        plan: { interval: weekly, lastReviewed: oct1, reviewOn: oct20 },
      },
    });
    await createSetProjectReviewPlan(deps(repository))(10, {
      interval: null,
      reviewOn: null,
    });
    expect((await repository.getProject(10))?.review).toEqual({
      kind: "plan",
      plan: { interval: null, lastReviewed: oct1, reviewOn: null },
    });
  });

  it("refuses a block that is not a project, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 1 });
    await expect(
      createSetProjectReviewPlan(deps(repository))(1, {
        interval: weekly,
        reviewOn: null,
      }),
    ).rejects.toEqual(new NotAProjectError(1));
    expect(repository.writeCount()).toBe(0);
  });

  it("refuses a review plan it cannot read, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({
      id: 10,
      review: { kind: "unreadable", reason: "unknown version 2" },
    });
    await expect(
      createSetProjectReviewPlan(deps(repository))(10, {
        interval: weekly,
        reviewOn: null,
      }),
    ).rejects.toEqual(new ReviewUnreadableError("unknown version 2"));
    expect(repository.writeCount()).toBe(0);
  });

  // GLOSSARY: 回顾周期; a block both a task and a project has one of each.
  it("leaves the task's review plan on a block that is also a task", async () => {
    const repository = createInMemoryTaskRepository();
    const taskReview = {
      kind: "plan",
      plan: { interval: monthly, lastReviewed: oct1, reviewOn: null },
    } as const;
    repository.addTask({ id: 10, review: taskReview });
    repository.addProject({ id: 10 });
    await createSetProjectReviewPlan(deps(repository))(10, {
      interval: weekly,
      reviewOn: null,
    });
    expect((await repository.getTask(10))?.review).toEqual(taskReview);
    expect((await repository.getProject(10))?.review).toEqual({
      kind: "plan",
      plan: { interval: weekly, lastReviewed: oct14, reviewOn: null },
    });
  });
});
