// Use case: mark a project reviewed (GLOSSARY: 标记已回顾, #274), from the
// project panel and the project menu, by the rules a task's follow
// (`MarkReviewed`): today becomes its last reviewed day and its review-on
// day is cleared. The tasks belonging to it, and the task on a block that is
// both, are not marked.
import type { Project, ProjectId } from "../../domain/project/project";
import {
  notMarkableReason,
  planMarkReviewed,
} from "../../domain/review/review";
import { logicalDay } from "../../domain/time/logical-day";
import type { Clock } from "../ports/clock";
import type { DayBoundarySetting } from "../ports/day-boundary-setting";
import {
  NotAProjectError,
  type TaskRepository,
} from "../ports/task-repository";
import { NotMarkableError } from "./mark-reviewed";
import { ReviewUnreadableError } from "./review-unreadable-error";

/**
 * Whether the project menu and the project panel offer "Mark reviewed" for
 * `project`, as it was read: not done, with a review interval or a
 * review-on day it can read. Writes nothing.
 */
export type CanMarkProjectReviewed = (project: Project) => boolean;

export function createCanMarkProjectReviewed(): CanMarkProjectReviewed {
  return (project) => notMarkableReason(project) === null;
}

/**
 * Marks project `id` reviewed in one undo. Throws `NotAProjectError`,
 * `NotMarkableError` or `ReviewUnreadableError`, writing nothing, when it
 * cannot be marked; other errors are thrown as they are, for `ui` to report.
 */
export type MarkProjectReviewed = (id: ProjectId) => Promise<void>;

export function createMarkProjectReviewed(deps: {
  repository: TaskRepository;
  clock: Clock;
  dayBoundary: DayBoundarySetting;
}): MarkProjectReviewed {
  return async (id) => {
    const project = await deps.repository.getProject(id);
    if (!project) throw new NotAProjectError(id);
    if (project.review.kind === "unreadable") {
      throw new ReviewUnreadableError(project.review.reason);
    }
    const today = logicalDay(deps.clock.now(), deps.dayBoundary.current());
    const plan = planMarkReviewed(project, today);
    if (plan.kind === "refused") throw new NotMarkableError(plan.reason);
    await deps.repository.updateProjectReview(project.id, plan.plan);
  };
}
