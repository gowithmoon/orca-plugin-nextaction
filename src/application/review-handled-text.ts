import type { ReviewHandledStepId } from "../domain/review/handled-in-review";
import type { t as translate } from "../shared/l10n/l10n";

/** The handled row shared by the review summary and review share. */
export function reviewHandledStepText(
  step: ReviewHandledStepId,
  count: number,
  t: typeof translate,
): string {
  const args = { count: String(count) };
  switch (step) {
    case "inbox":
      return t("Clarified ${count} inbox tasks", args);
    case "lookBack":
      return t("Handled ${count} tasks in Look Back", args);
    case "overdue":
      return t("Handled ${count} overdue tasks", args);
    case "dueSoon":
      return t("Handled ${count} tasks due in 7 days", args);
    case "nextActions":
      return t("Handled ${count} next actions", args);
    case "waiting":
      return t("Handled ${count} waiting tasks", args);
    case "projects":
      return t("Marked ${count} projects reviewed", args);
    case "someday":
      return t("Handled ${count} someday tasks", args);
    case "dueForReview":
      return t("Reviewed ${count} tasks due for review", args);
  }
}
