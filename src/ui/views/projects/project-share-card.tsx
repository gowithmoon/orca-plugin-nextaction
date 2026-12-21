import type * as React from "react";
import {
  projectShareCount,
  projectShareEmpty,
  projectShareGoal,
  projectShareStatus,
  projectShareTaskStatus,
} from "../../../application/share/project-share-text";
import type { EditedShareSnapshot } from "../../../application/share/share-edits";
import { shareName } from "../../../application/share/share-format";
import { progressValue } from "../../../domain/project/progress";
import type { TaskId } from "../../../domain/task/task";
import { t } from "../../../shared/l10n/l10n";
import {
  ShareCard,
  ShareCardCheckPath,
  ShareCardHideButton,
  ShareCardRemaining,
  type ShareCardTheme,
} from "../../share/share-card";

export function ProjectShareCard(props: {
  snapshot: EditedShareSnapshot<"project">;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
  onHide: (id: TaskId) => void;
}) {
  const { snapshot, theme, cardRef, onHide } = props;
  const { done, total } = snapshot.taskCounts;
  const progress = progressValue(snapshot.progress);
  const goal = snapshot.goal?.trim();
  const tasks = snapshot.card.sections.flatMap(({ items }) => items);
  return (
    <ShareCard
      date={snapshot.date}
      title={snapshot.title}
      titleBadge={projectShareStatus(snapshot.status, t)}
      shareNote={snapshot.shareNote}
      generatedAt={snapshot.generatedAt}
      theme={theme}
      watermark={props.watermark}
      cardRef={cardRef}
    >
      {(goal || total > 0) && (
        <div>
          {goal && (
            <p className="nextaction-share-card-goal">
              {projectShareGoal(goal, t)}
            </p>
          )}
          {total > 0 && (
            <div className="nextaction-share-card-meter">
              {progress !== null && (
                <div className="nextaction-share-card-track" aria-hidden="true">
                  <div
                    className="nextaction-share-card-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
              <span>{projectShareCount(snapshot.taskCounts, t)}</span>
            </div>
          )}
        </div>
      )}
      {total === 0 && (
        <p className="nextaction-share-card-empty">{projectShareEmpty(t)}</p>
      )}
      {tasks.length > 0 && (
        <div>
          <h3 className="nextaction-share-card-heading">{t("Unfinished")}</h3>
          <ul className="nextaction-share-card-list">
            {tasks.map(({ taskId, name, mark }) => {
              const label = shareName(name);
              return (
                <li
                  className="nextaction-share-card-row nextaction-share-card-project-row"
                  key={taskId}
                >
                  <span className="nextaction-share-card-name">{label}</span>
                  <span className="nextaction-share-card-state">
                    {projectShareTaskStatus(mark, t)}
                  </span>
                  <ShareCardHideButton
                    name={label}
                    onHide={() => onHide(taskId)}
                  />
                </li>
              );
            })}
          </ul>
          <ShareCardRemaining count={snapshot.card.remaining} />
        </div>
      )}
      {total > 0 && (
        <div className="nextaction-share-card-done-count">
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
          {done === 1
            ? t("1 item done")
            : t("${count} items done", {
                count: done.toLocaleString(orca.state.locale),
              })}
        </div>
      )}
    </ShareCard>
  );
}
