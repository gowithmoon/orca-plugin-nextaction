import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import {
  createInMemoryTaskRepository,
  type InMemoryTaskRepository,
} from "../../../tests/in-memory-task-repository";
import type { ReviewRead } from "../../domain/review/review";
import { NotAProjectError } from "../ports/task-repository";
import {
  createCanMarkProjectReviewed,
  createMarkProjectReviewed,
} from "./mark-project-reviewed";
import { createMarkReviewed, NotMarkableError } from "./mark-reviewed";
import { ReviewUnreadableError } from "./review-unreadable-error";

const weekly = { every: 1, unit: "week" } as const;
const monthly = { every: 1, unit: "month" } as const;
const oct1 = { year: 2026, month: 10, day: 1 };
const oct10 = { year: 2026, month: 10, day: 10 };
const oct14 = { year: 2026, month: 10, day: 14 };

const deps = (repository: InMemoryTaskRepository) => ({
  repository,
  // Wednesday October 14, 2026, 09:00 in UTC+8.
  clock: createFixedClock("2026-10-14T09:00:00+08:00"),
  dayBoundary: createFixedDayBoundary(),
});

const planned = (
  interval: typeof weekly | typeof monthly | null,
  reviewOn: typeof oct10 | null = null,
): ReviewRead => ({
  kind: "plan",
  plan: { interval, lastReviewed: oct1, reviewOn },
});

describe("mark a project reviewed (#274)", () => {
  it("records today as the last reviewed day and clears the review-on day, in one write", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({
      id: 10,
      status: "someday",
      review: planned(weekly, oct10),
    });
    await createMarkProjectReviewed(deps(repository))(10);
    expect((await repository.getProject(10))?.review).toEqual({
      kind: "plan",
      plan: { interval: weekly, lastReviewed: oct14, reviewOn: null },
    });
    expect(repository.writeCount()).toBe(1);
  });

  it.each([
    ["has no review plan", { review: { kind: "none" } }, "no-plan"],
    [
      "has neither a review interval nor a review-on day",
      { review: planned(null) },
      "no-plan",
    ],
    ["is done", { status: "done", review: planned(weekly) }, "done"],
  ] as const)(
    "refuses a project that %s, writing nothing",
    async (_, project, reason) => {
      const repository = createInMemoryTaskRepository();
      repository.addProject({ id: 10, ...project });
      await expect(
        createMarkProjectReviewed(deps(repository))(10),
      ).rejects.toEqual(new NotMarkableError(reason));
      expect(repository.writeCount()).toBe(0);
    },
  );

  it("refuses a review plan it cannot read, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({
      id: 10,
      review: { kind: "unreadable", reason: "unknown version 2" },
    });
    await expect(
      createMarkProjectReviewed(deps(repository))(10),
    ).rejects.toEqual(new ReviewUnreadableError("unknown version 2"));
    expect(repository.writeCount()).toBe(0);
  });

  it("refuses a block that is not a project, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 1, review: planned(weekly) });
    await expect(
      createMarkProjectReviewed(deps(repository))(1),
    ).rejects.toEqual(new NotAProjectError(1));
    expect(repository.writeCount()).toBe(0);
  });

  // GLOSSARY: 标记已回顾; the two plans of a block that is both are apart.
  it("on a block that is also a task, marking the project leaves the task's plan", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 10, status: "todo", review: planned(monthly) });
    repository.addProject({ id: 10, review: planned(weekly, oct10) });
    await createMarkProjectReviewed(deps(repository))(10);
    expect((await repository.getTask(10))?.review).toEqual(planned(monthly));
  });

  it("on a block that is also a task, marking the task leaves the project's plan", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 10, status: "todo", review: planned(monthly) });
    repository.addProject({ id: 10, review: planned(weekly, oct10) });
    await createMarkReviewed(deps(repository))(10);
    expect((await repository.getProject(10))?.review).toEqual(
      planned(weekly, oct10),
    );
  });
});

describe("whether the project menu offers Mark reviewed", () => {
  const canMark = createCanMarkProjectReviewed();
  const project = async (setup: {
    status?: "active" | "paused" | "done";
    review: ReviewRead;
  }) => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10, ...setup });
    const read = await repository.getProject(10);
    if (!read) throw new Error("no project");
    return read;
  };

  it("offers it for a project not done with a review interval or a review-on day", async () => {
    expect(
      canMark(
        await project({ status: "paused", review: planned(null, oct10) }),
      ),
    ).toBe(true);
  });

  it.each([
    ["no review plan", { review: { kind: "none" } }],
    [
      "neither a review interval nor a review-on day",
      { review: planned(null) },
    ],
    ["a done project", { status: "done", review: planned(weekly) }],
    [
      "a review plan it cannot read",
      { review: { kind: "unreadable", reason: "unknown version 2" } },
    ],
  ] as const)("does not offer it for %s", async (_, setup) => {
    expect(canMark(await project(setup))).toBe(false);
  });
});
