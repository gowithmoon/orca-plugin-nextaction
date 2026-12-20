import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { createReadProjectShare } from "./read-project-share";

const now = new Date(2026, 9, 19, 3);

function setup() {
  const repository = createInMemoryTaskRepository();
  const readShare = createReadProjectShare({
    repository,
    clock: createFixedClock(now),
    dayBoundary: createFixedDayBoundary({ hours: 5, minutes: 0 }),
    startPreviewDays: createFixedStartPreviewDays(),
  });
  return { repository, readShare };
}

describe("read project share", () => {
  it("takes only shareable fields and all owned tasks in hierarchy order from one read", async () => {
    const { repository, readShare } = setup();
    repository.addProject({
      id: 1,
      text: "Website",
      status: "active",
      goal: "Ship the new site",
    });
    repository.addProject({ id: 2, text: "Other" });
    repository.addTask(
      { id: 11, text: "Publish", status: "waiting" },
      { project: [1], position: 20 },
    );
    repository.addTask(
      { id: 12, text: "Test", status: "doing", effort: 5, note: "private" },
      { project: [1], position: 10 },
    );
    repository.addTask(
      { id: 13, text: "Review", status: "done" },
      { parentId: 12, project: [2], position: 30 },
    );
    repository.addTask(
      { id: 14, text: "Plan", status: "done" },
      { parentId: 1, position: 40 },
    );
    repository.addTask(
      { id: 15, text: "Test ideas", status: "done" },
      { parentId: 14, position: 50 },
    );
    repository.addTask(
      { id: 16, text: "Not ours", status: "inbox" },
      { parentId: 1, project: [2] },
    );

    expect(await readShare(1)).toEqual({
      kind: "project",
      defaultTitle: "Website",
      status: "active",
      goal: "Ship the new site",
      progress: { done: 3, total: 5 },
      date: { year: 2026, month: 10, day: 18 },
      generatedAt: now,
      sections: [
        {
          items: [
            { taskId: 12, name: "Test", mark: "doing" },
            { taskId: 13, name: "Review", mark: "done" },
            { taskId: 11, name: "Publish", mark: "waiting" },
            { taskId: 14, name: "Plan", mark: "done" },
            { taskId: 15, name: "Test ideas", mark: "done" },
          ],
        },
      ],
    });
  });

  it("shares an empty project and reports when the project is no longer available", async () => {
    const { repository, readShare } = setup();
    repository.addProject({ id: 1, text: "Website" });

    expect(await readShare(1)).toMatchObject({
      defaultTitle: "Website",
      goal: null,
      progress: { done: 0, total: 0 },
      sections: [{ items: [] }],
    });
    await expect(readShare(2)).rejects.toThrow(
      "This block is no longer a project",
    );
  });
});
