// Handled in This Review (GLOSSARY: 本次回顾处理的任务).
import { statusAllowsNextAction } from "../blocking/task-graph";
import type { Project } from "../project/project";
import { isOverdue } from "../task/overdue";
import type { CalendarDate, Task } from "../task/task";
import { compareDays } from "../time/calendar-days";
import { isDueSoon } from "./due-steps";
import { isDueForReview } from "./review";
import { type FullReviewStepId, fullReviewStepIds } from "./review-steps";

export type ReviewHandledStepId = Exclude<FullReviewStepId, "summary">;
export type ReviewHandledTaskStep = Exclude<ReviewHandledStepId, "projects">;

export interface ReviewHandledStep {
  readonly step: ReviewHandledStepId;
  readonly count: number;
  readonly names: readonly string[];
}

export interface ReviewHandledSummary {
  readonly steps: readonly ReviewHandledStep[];
  readonly totalTasks: number;
}

export type HandledInReview = ReadonlyMap<
  ReviewHandledStepId,
  ReadonlyMap<number, string>
>;

export const emptyHandledInReview: HandledInReview = new Map();

export function recordHandledTask(
  handled: HandledInReview,
  step: ReviewHandledTaskStep,
  task: Pick<Task, "id" | "text">,
): HandledInReview {
  return record(handled, step, task);
}

export function recordHandledProject(
  handled: HandledInReview,
  project: Pick<Project, "id" | "text">,
): HandledInReview {
  return record(handled, "projects", project);
}

function record(
  handled: HandledInReview,
  step: ReviewHandledStepId,
  item: { readonly id: number; readonly text: string },
): HandledInReview {
  const existing = handled.get(step);
  if (existing?.has(item.id)) return handled;
  const items = new Map(existing);
  items.set(item.id, item.text);
  return new Map(handled).set(step, items);
}

export function summarizeHandledInReview(
  handled: HandledInReview,
): ReviewHandledSummary {
  const steps: ReviewHandledStep[] = [];
  const uniqueTasks = new Set<number>();
  for (const step of fullReviewStepIds) {
    if (step === "summary") continue;
    const items = handled.get(step);
    if (!items?.size) continue;
    steps.push({ step, count: items.size, names: [...items.values()] });
    if (step !== "projects") {
      for (const id of items.keys()) uniqueTasks.add(id);
    }
  }
  return {
    steps,
    totalTasks: uniqueTasks.size,
  };
}

/**
 * The days a step's list was read on: the logical day, and the last day a
 * start date lets a task in as a next action (today plus the start preview
 * days).
 */
export interface ReviewStepDays {
  readonly today: CalendarDate;
  readonly startsBy: CalendarDate;
}

/** A task as a step listed it, with the days the list was read on. */
export interface ListedInReviewStep {
  readonly task: Task;
  readonly days: ReviewStepDays;
}

/**
 * Whether the task's own fields put it in `step` on `days`: what the step's
 * list asks of the task itself, leaving out what other tasks decide.
 */
function belongsByItself(
  step: ReviewHandledTaskStep,
  task: Task,
  days: ReviewStepDays,
): boolean {
  switch (step) {
    case "inbox":
      return task.status === "inbox";
    case "overdue":
      return isOverdue(task, days.today);
    case "dueSoon":
      return isDueSoon(task, days.today);
    case "nextActions":
      // Its own part of being a next action: blocking, parked subtrees and
      // its project are other tasks' doing.
      return (
        statusAllowsNextAction(task.status) &&
        (task.start === null || compareDays(task.start, days.startsBy) <= 0)
      );
    case "lookBack":
      // Planned but not done: done takes it out.
      return task.status !== "done";
    case "waiting":
      return task.status === "waiting";
    case "someday":
      return task.status === "someday";
    case "dueForReview":
      return isDueForReview(task, days.today);
  }
}

/**
 * Whether the task listed in `step` was handled there by a change
 * (GLOSSARY: 本次回顾处理的任务): it was changed so that it no longer
 * belongs to the step, judged on its own fields only and on the days it was
 * listed on. `now` is the task as it is now, `undefined` when it is no
 * longer a task (dropped). Time passing, other tasks changing and edits
 * that leave it in the step (its note, say) are not.
 */
export function handledByChange(
  step: ReviewHandledTaskStep,
  listed: ListedInReviewStep,
  now: Task | undefined,
): boolean {
  if (!belongsByItself(step, listed.task, listed.days)) return false;
  return now === undefined || !belongsByItself(step, now, listed.days);
}
