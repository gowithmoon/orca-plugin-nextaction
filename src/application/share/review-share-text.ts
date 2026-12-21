import type { t as translate } from "../../shared/l10n/l10n";
import { reviewHandledStepText } from "../review-handled-text";
import type { EditedShareSnapshot } from "./share-edits";
import { shareDate, shareName } from "./share-format";
import type { ReviewShareSnapshot } from "./share-snapshot";

type Translate = typeof translate;

export function reviewSharePeriod(snapshot: ReviewShareSnapshot, t: Translate) {
  return t("Since last full review: ${days} days (${range})", {
    days: String(snapshot.period.days),
    range: t("${first} – ${last}", {
      first: shareDate(snapshot.period.first, t),
      last: shareDate(snapshot.date, t),
    }),
  });
}

export function reviewShareHandledLines(
  snapshot: ReviewShareSnapshot,
  t: Translate,
) {
  return snapshot.handledSteps.length
    ? snapshot.handledSteps.map(({ step, count }) =>
        reviewHandledStepText(step, count, t),
      )
    : [t("No tasks handled in this review")];
}

export function reviewShareTextContent(
  snapshot: EditedShareSnapshot<"review">,
  t: Translate,
) {
  return {
    shareNote: snapshot.shareNote,
    paragraphs: [
      reviewSharePeriod(snapshot, t),
      t("Tasks handled in this review: ${count}", {
        count: String(snapshot.handledTasks),
      }),
      t("Completions since last full review: ${count}", {
        count: String(snapshot.completedTasks),
      }),
      t("This review"),
      ...reviewShareHandledLines(snapshot, t),
    ],
    sections: snapshot.sections
      .filter(({ items }) => items.length > 0)
      .map(({ items }) => ({
        heading: t("Completed tasks"),
        items: items.map(({ taskId, name }) => ({
          name: shareName(name, t),
          reference: { taskId, prefix: "✅ ", suffix: "" },
        })),
      })),
    closingParagraphs: snapshot.aiSummary
      ? [t("AI summary"), snapshot.aiSummary]
      : undefined,
  };
}
