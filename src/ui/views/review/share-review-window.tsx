import type { ReadReviewShare } from "../../../application/usecases/read-review-share";
import type { ReviewHandledSummary } from "../../../domain/review/handled-in-review";
import { t } from "../../../shared/l10n/l10n";
import { useReadReviewShare } from "../../hooks/use-read-review-share";
import type { ShareDeps } from "../../share/share-deps";
import { ShareWindow } from "../../share/share-window";
import { ReviewShareCard } from "./review-share-card";

interface ReviewShareWindowDeps {
  readonly share: ShareDeps;
  readonly readReviewShare: ReadReviewShare;
}

function ReviewShareWindow(
  props: ReviewShareWindowDeps & {
    handled: ReviewHandledSummary;
    aiText: string;
    onClose: () => void;
  },
) {
  const readShare = useReadReviewShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share review")}
      readShare={readShare}
      share={props.share}
      renderCard={(cardProps) => <ReviewShareCard {...cardProps} />}
      onClose={props.onClose}
    />
  );
}

export function createOpenReviewShare(deps: ReviewShareWindowDeps) {
  let opening = 0;
  return (handled: ReviewHandledSummary, aiText: string) => {
    const key = ++opening;
    deps.share.openShareWindow(
      <ReviewShareWindow
        key={key}
        {...deps}
        handled={handled}
        aiText={aiText}
        onClose={() => {
          if (key === opening) deps.share.openShareWindow(null);
        }}
      />,
    );
  };
}
