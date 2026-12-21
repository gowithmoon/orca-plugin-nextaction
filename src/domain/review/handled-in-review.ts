// Handled in This Review (GLOSSARY: 本次回顾处理的任务).
import type { Project } from "../project/project";
import type { Task } from "../task/task";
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
  readonly totalProjects: number;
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
    totalProjects: handled.get("projects")?.size ?? 0,
  };
}
