import type { ReadReviewShare } from "../../application/usecases/read-review-share";
import type { ReviewHandledSummary } from "../../domain/review/handled-in-review";

export function useReadReviewShare(deps: {
  handled: ReviewHandledSummary;
  aiText: string;
  readReviewShare: ReadReviewShare;
}) {
  return () => deps.readReviewShare(deps.handled, deps.aiText);
}
