import type * as React from "react";
import type { EditedShareSnapshot } from "../../../application/share/share-edits";
import { shareName } from "../../../application/share/share-format";
import type { MyDayShareItem } from "../../../application/share/share-snapshot";
import type { TaskId } from "../../../domain/task/task";
import { t } from "../../../shared/l10n/l10n";
import {
  ShareCard,
  ShareCardCheckPath,
  ShareCardHideButton,
  ShareCardRemaining,
  type ShareCardTheme,
} from "../../share/share-card";

export function MyDayShareCard(props: {
  snapshot: EditedShareSnapshot<"my-day">;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
  onHide: (id: TaskId) => void;
}) {
  const { snapshot, theme, cardRef, onHide } = props;
  const time = new Intl.DateTimeFormat(orca.state.locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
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
      {snapshot.card.sections.length === 0 && (
        <p className="nextaction-share-card-empty">
          {t("No tasks planned for today.")}
        </p>
      )}
      {snapshot.card.sections.map((section) => (
        <div key={section.heading ?? "scheduled"}>
          {section.heading && (
            <h3 className="nextaction-share-card-heading">{section.heading}</h3>
          )}
          <ul className="nextaction-share-card-list">
            {section.items.map(({ taskId, name, schedule, mark }) => {
              const label = shareName(name);
              return (
                <li
                  className="nextaction-share-card-row"
                  data-scheduled={schedule ? "" : undefined}
                  data-mark={mark}
                  key={taskId}
                >
                  {schedule && (
                    <span className="nextaction-share-card-time">
                      {t("${start}–${end}", {
                        start: time.format(schedule.start),
                        end: time.format(schedule.end),
                      })}
                    </span>
                  )}
                  <MyDayShareMark mark={mark} />
                  <span className="nextaction-share-card-name">
                    {label}
                    {mark === "skipped" && (
                      <span
                        className="nextaction-share-card-tag"
                        aria-hidden="true"
                      >
                        {t("Skipped")}
                      </span>
                    )}
                  </span>
                  <ShareCardHideButton
                    name={label}
                    onHide={() => onHide(taskId)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <ShareCardRemaining count={snapshot.card.remaining} />
    </ShareCard>
  );
}

function MyDayShareMark({ mark }: { mark: MyDayShareItem["mark"] }) {
  const label =
    mark === "done"
      ? t("Done")
      : mark === "skipped"
        ? t("Skipped")
        : t("Unfinished");
  return (
    <svg
      className="nextaction-share-card-icon"
      viewBox="0 0 16 16"
      role="img"
      aria-label={label}
      fill="none"
    >
      {mark === "done" ? (
        <>
          <circle className="nextaction-share-card-check" cx="8" cy="8" r="7" />
          <ShareCardCheckPath />
        </>
      ) : (
        <circle
          cx="8"
          cy="8"
          r="6.25"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray={mark === "skipped" ? "2.4 2" : undefined}
        />
      )}
      {mark === "skipped" && (
        <path
          d="M5.4 8h5M8.5 5.9l2.1 2.1-2.1 2.1"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
