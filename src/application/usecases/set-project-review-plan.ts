// Use case: set, change or remove a project's review interval and review-on
// day from the project panel (GLOSSARY: 回顾周期, 指定回顾日, #274), by the
// rules a task's follow (`SetReviewPlan`): only a new review interval counts
// as a review. The task's review plan on a block that is both is apart.
import type { ProjectId } from "../../domain/project/project";
import { planSetReview, type ReviewSetting } from "../../domain/review/review";
import { logicalDay } from "../../domain/time/logical-day";
import type { Clock } from "../ports/clock";
import type { DayBoundarySetting } from "../ports/day-boundary-setting";
import {
  NotAProjectError,
  type TaskRepository,
} from "../ports/task-repository";
import { ReviewUnreadableError } from "./review-unreadable-error";

/**
 * Writes `setting` as project `id`'s review plan in one undo. Throws
 * `NotAProjectError` when the block is not a project, or
 * `ReviewUnreadableError` when its review plan cannot be read, writing
 * nothing; other errors are thrown as they are, for `ui` to report.
 */
export type SetProjectReviewPlan = (
  id: ProjectId,
  setting: ReviewSetting,
) => Promise<void>;

export function createSetProjectReviewPlan(deps: {
  repository: TaskRepository;
  clock: Clock;
  dayBoundary: DayBoundarySetting;
}): SetProjectReviewPlan {
  return async (id, setting) => {
    const project = await deps.repository.getProject(id);
    if (!project) throw new NotAProjectError(id);
    const current = project.review;
    if (current.kind === "unreadable") {
      throw new ReviewUnreadableError(current.reason);
    }
    const today = logicalDay(deps.clock.now(), deps.dayBoundary.current());
    await deps.repository.updateProjectReview(
      project.id,
      planSetReview(current, setting, today),
    );
  };
}
