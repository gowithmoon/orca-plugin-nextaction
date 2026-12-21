import type * as React from "react";
import {
  nextActionsShareDue,
  nextActionsShareSummary,
} from "../../../application/share/next-actions-share-text";
import type { EditedShareSnapshot } from "../../../application/share/share-edits";
import { shareName } from "../../../application/share/share-format";
import type { TaskId } from "../../../domain/task/task";
import { t } from "../../../shared/l10n/l10n";
import {
  ShareCard,
  ShareCardHideButton,
  ShareCardRemaining,
  type ShareCardTheme,
} from "../../share/share-card";

export function NextActionsShareCard(props: {
  snapshot: EditedShareSnapshot<"next-actions">;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
  onHide: (id: TaskId) => void;
}) {
  const { snapshot, theme, cardRef, onHide } = props;
  const items = snapshot.card.sections.flatMap((section) => section.items);
  return (
    <ShareCard
      date={snapshot.date}
      title={snapshot.title}
      shareNote={snapshot.shareNote}
      generatedAt={snapshot.generatedAt}
      theme={theme}
      watermark={props.watermark}
      cardRef={cardRef}
    >
      <div>
        <p className="nextaction-share-card-next-summary">
          {nextActionsShareSummary(snapshot, t)}
        </p>
        {items.length === 0 ? (
          <p className="nextaction-share-card-empty">
            {t("No next actions to share.")}
          </p>
        ) : (
          <ul className="nextaction-share-card-list">
            {items.map(({ taskId, name, mark, projectName, due }) => {
              const label = shareName(name);
              return (
                <li className="nextaction-share-card-row" key={taskId}>
                  <NextActionMark doing={mark === "doing"} />
                  <div>
                    <span className="nextaction-share-card-name">{label}</span>
                    {(projectName || due) && (
                      <div className="nextaction-share-card-next-details">
                        {projectName}
                        {projectName && due && " · "}
                        {due && (
                          <span data-overdue={due.overdue ? "" : undefined}>
                            {nextActionsShareDue(
                              due,
                              t,
                              due.date.year !== snapshot.date.year,
                            )}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <ShareCardHideButton
                    name={label}
                    onHide={() => onHide(taskId)}
                  />
                </li>
              );
            })}
          </ul>
        )}
        <ShareCardRemaining count={snapshot.card.remaining} />
      </div>
    </ShareCard>
  );
}

function NextActionMark({ doing }: { doing: boolean }) {
  return (
    <svg
      className="nextaction-share-card-icon"
      viewBox="0 0 16 16"
      role="img"
      aria-label={doing ? t("In progress") : t("Todo")}
      fill="none"
    >
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      {doing && (
        <path
          className="nextaction-share-card-check"
          d="M8 3a5 5 0 0 1 0 10Z"
        />
      )}
    </svg>
  );
}
