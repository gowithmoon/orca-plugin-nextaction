import type { ReviewHandledSummary } from "../../domain/review/handled-in-review";
import type { TaskId } from "../../domain/task/task";
import { daysBetween } from "../../domain/time/calendar-days";
import { t } from "../../shared/l10n/l10n";
import { shareDate } from "../share/share-format";
import type { ReviewShareSnapshot, ShareItem } from "../share/share-snapshot";
import type { ReadReview } from "./read-review";

export type ReadReviewShare = (
  handled: ReviewHandledSummary,
  aiText: string,
) => Promise<ReviewShareSnapshot>;

export function createReadReviewShare(readReview: ReadReview): ReadReviewShare {
  return async (handled, aiText) => {
    const handledTasks = handled.totalTasks;
    const handledSteps = handled.steps.map(({ step, count }) => ({
      step,
      count,
    }));
    const { steps, summary, generatedAt, today: date } = await readReview();
    const first = steps.lookBack.sinceDay;
    // Look back is newest first. Each task occupies one row even if it
    // contributed several completions to the period total.
    const completed = new Map<TaskId, ShareItem<"done">>();
    for (const { task, kind } of steps.lookBack.entries) {
      if (kind === "completion" && !completed.has(task.id)) {
        completed.set(task.id, {
          taskId: task.id,
          name: task.text,
          mark: "done",
        });
      }
    }
    const aiSummary = aiText.trim();
    return {
      kind: "review",
      defaultTitle: t("Review · ${date}", { date: shareDate(date, t) }),
      date,
      generatedAt,
      period: { first, days: daysBetween(first, date) },
      handledTasks,
      completedTasks: summary.completedInLookBack,
      handledSteps,
      ...(aiSummary && { aiSummary }),
      sections: [{ items: [...completed.values()] }],
    };
  };
}
