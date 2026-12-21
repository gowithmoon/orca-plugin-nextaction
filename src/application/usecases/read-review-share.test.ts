import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryLastFullReview } from "../../../tests/in-memory-last-full-review";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { createReadReview } from "./read-review";
import { createReadReviewShare } from "./read-review-share";

const october = (day: number) => ({ year: 2026, month: 10, day });
const now = new Date(2026, 9, 14, 9);

function setup(lastReview: Date | null = null) {
  const repository = createInMemoryTaskRepository();
  const clock = createFixedClock(now);
  const dayBoundary = createFixedDayBoundary();
  const readReview = createReadReview({
    repository,
    clock,
    dayBoundary,
    startPreviewDays: createFixedStartPreviewDays(),
    lastFullReview: createInMemoryLastFullReview(
      lastReview?.toISOString() ?? null,
    ),
  });
  return {
    repository,
    readShare: createReadReviewShare(readReview),
  };
}

describe("read review share", () => {
  it("takes the review's counts, completed tasks, and current AI text with only shareable fields", async () => {
    const { repository, readShare } = setup(new Date(2026, 9, 9, 3));
    repository.addTask({ id: 3, status: "inbox", due: october(1) });
    repository.addTask(
      {
        id: 4,
        text: "Send forms",
        status: "done",
        note: "private",
        importance: 7,
      },
      {
        completionHistory: {
          kind: "readable",
          history: [
            { at: new Date(2026, 9, 8, 4), day: october(7) },
            { at: new Date(2026, 9, 10, 12), day: october(10) },
            { kind: "skip", at: new Date(2026, 9, 11, 12), day: october(11) },
            { at: new Date(2026, 9, 12, 12), day: october(12) },
          ],
        },
      },
    );
    const inbox = {
      step: "inbox" as const,
      count: 1,
      names: ["Private task name"],
    };
    const steps = [
      inbox,
      {
        step: "projects" as const,
        count: 2,
        names: ["Project A", "Project B"],
      },
    ];
    const pending = readShare(
      { steps, totalTasks: 1, totalProjects: 2 },
      " Edited AI summary.\nSecond line. ",
    );
    inbox.count = 5;
    expect(await pending).toEqual({
      kind: "review",
      defaultTitle: "Review · 2026/10/14",
      date: october(14),
      generatedAt: now,
      period: { first: october(8), days: 6 },
      handledTasks: 1,
      completedTasks: 2,
      handledSteps: [
        { step: "inbox", count: 1 },
        { step: "projects", count: 2 },
      ],
      aiSummary: "Edited AI summary.\nSecond line.",
      sections: [{ items: [{ taskId: 4, name: "Send forms", mark: "done" }] }],
    });
  });

  it("starts seven logical days earlier when the last full review is missing and omits empty AI text", async () => {
    const { readShare } = setup();
    const share = await readShare(
      { steps: [], totalTasks: 0, totalProjects: 0 },
      "  \n",
    );
    expect(share).toMatchObject({
      date: october(14),
      period: { first: october(7), days: 7 },
      handledTasks: 0,
      completedTasks: 0,
      sections: [{ items: [] }],
    });
    expect(share).not.toHaveProperty("aiSummary");
  });
});
