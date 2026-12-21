import type * as React from "react";
import {
  reviewShareHandledLines,
  reviewSharePeriod,
} from "../../../application/share/review-share-text";
import type { EditedShareSnapshot } from "../../../application/share/share-edits";
import { shareName } from "../../../application/share/share-format";
import type { TaskId } from "../../../domain/task/task";
import { t } from "../../../shared/l10n/l10n";
import {
  ShareCard,
  ShareCardCheckPath,
  ShareCardHideButton,
  ShareCardRemaining,
  type ShareCardTheme,
} from "../../share/share-card";

export function ReviewShareCard({
  snapshot,
  theme,
  watermark,
  cardRef,
  onHide,
}: {
  snapshot: EditedShareSnapshot<"review">;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
  onHide: (id: TaskId) => void;
}) {
  const number = new Intl.NumberFormat(orca.state.locale);
  const completed = snapshot.card.sections.flatMap(({ items }) => items);
  return (
    <ShareCard
      dateLabel={reviewSharePeriod(snapshot, t)}
      title={snapshot.title}
      shareNote={snapshot.shareNote}
      generatedAt={snapshot.generatedAt}
      theme={theme}
      watermark={watermark}
      cardRef={cardRef}
    >
      <div className="nextaction-share-review-totals">
        <div>
          <strong>{number.format(snapshot.handledTasks)}</strong>
          {t("Tasks handled in this review")}
        </div>
        <div>
          <strong>{number.format(snapshot.completedTasks)}</strong>
          {t("Completions since last full review")}
        </div>
      </div>
      <section>
        <h3 className="nextaction-share-card-heading">{t("This review")}</h3>
        <ul className="nextaction-share-card-list">
          {reviewShareHandledLines(snapshot, t).map((line) => (
            <li key={line} className="nextaction-share-review-text-row">
              {line}
            </li>
          ))}
        </ul>
      </section>
      {completed.length > 0 && (
        <section>
          <h3 className="nextaction-share-card-heading">
            {t("Completed tasks")}
          </h3>
          <ul className="nextaction-share-card-list">
            {completed.map(({ taskId, name }) => {
              const label = shareName(name, t);
              return (
                <li className="nextaction-share-card-row" key={taskId}>
                  <svg
                    className="nextaction-share-card-icon"
                    viewBox="0 0 16 16"
                    aria-hidden="true"
                  >
                    <circle
                      className="nextaction-share-card-check"
                      cx="8"
                      cy="8"
                      r="7"
                    />
                    <ShareCardCheckPath />
                  </svg>
                  <span className="nextaction-share-card-name">{label}</span>
                  <ShareCardHideButton
                    name={label}
                    onHide={() => onHide(taskId)}
                  />
                </li>
              );
            })}
          </ul>
          <ShareCardRemaining count={snapshot.card.remaining} />
        </section>
      )}
      {snapshot.aiSummary && (
        <section>
          <h3 className="nextaction-share-card-heading">{t("AI summary")}</h3>
          <p className="nextaction-share-review-ai-summary">
            {snapshot.aiSummary}
          </p>
        </section>
      )}
    </ShareCard>
  );
}
