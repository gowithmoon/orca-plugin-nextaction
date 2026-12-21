import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { createReadTaskShare } from "./read-task-share";

const now = new Date(2026, 9, 19, 3);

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
    repository.addTask({
      id: 1,
      text: "Release",
      status: "done",
      note: "Private",
    });
    repository.addTask(
      { id: 2, text: "Publish", status: "waiting" },
      { parentId: 1 },
    );
    repository.addMirror(50, 2);

    expect(await readShare(50)).toEqual({
      kind: "task",
      taskId: 2,
      defaultTitle: "Publish",
      date: { year: 2026, month: 10, day: 18 },
      generatedAt: now,
      status: "waiting",
      sections: [],
    });
  });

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
    });
  });
});
