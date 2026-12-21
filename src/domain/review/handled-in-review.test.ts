import { describe, expect, it } from "vitest";
import {
  emptyHandledInReview,
  recordHandledProject,
  recordHandledTask,
  summarizeHandledInReview,
} from "./handled-in-review";

describe("handled in this review", () => {
  it("summarizes a new review with no handled steps", () => {
    expect(summarizeHandledInReview(emptyHandledInReview)).toEqual({
      steps: [],
      totalTasks: 0,
      totalProjects: 0,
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
      totalProjects: 0,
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
      totalProjects: 0,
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
      totalProjects: 1,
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
