import * as React from "react";
import type { EditedShareSnapshot } from "../../application/share/share-edits";
import { shareName } from "../../application/share/share-format";
import {
  taskShareDetails,
  taskSharePropertyText,
  taskShareSubtaskProgress,
} from "../../application/share/task-share-details";
import {
  type Rating,
  ratings,
  type TaskId,
  type TaskStatus,
} from "../../domain/task/task";
import { formatContext } from "../../shared/l10n/format-context";
import { t } from "../../shared/l10n/l10n";
import { effortName, ratingName } from "../../shared/l10n/rating-name";
import { statusLabel } from "../components/status-label";
import {
  ShareCard,
  ShareCardHideButton,
  ShareCardRemaining,
  type ShareCardTheme,
} from "./share-card";

function StatusRing({ dashed = false }: { dashed?: boolean }) {
  return (
    <circle
      cx="8"
      cy="8"
      r="6.25"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeDasharray={dashed ? "2.4 2.2" : undefined}
    />
  );
}

function StatusGlyph({ status }: { status: TaskStatus }) {
  switch (status) {
    case "inbox":
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="2.5" y="3" width="11" height="10" rx="2.5" />
          <path d="M2.5 9h3l1 1.6h3l1-1.6h3" strokeLinejoin="round" />
        </g>
      );
    case "todo":
      return <StatusRing />;
    case "doing":
      return (
        <>
          <StatusRing />
          <path d="M8 3.5a4.5 4.5 0 0 1 0 9Z" fill="currentColor" />
        </>
      );
    case "waiting":
      return (
        <>
          <StatusRing />
          <path
            d="M8 5v3.3l2.1 1.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case "someday":
      return <StatusRing dashed />;
    case "done":
      return (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path
            className="nextaction-share-card-check-path"
            d="M4.9 8.3l2.1 2.1 4.1-4.4"
            fill="none"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
  }
}

function DetailIcon({ kind }: { kind: "location" | "date" | "recurrence" }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === "location" ? (
        <path d="M2.5 4.5a1 1 0 0 1 1-1h2.8l1.5 1.5h4.7a1 1 0 0 1 1 1v5.5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1Z" />
      ) : kind === "date" ? (
        <>
          <rect x="2.5" y="3.5" width="11" height="10" rx="2" />
          <path d="M2.5 6.8h11M5.5 2v3M10.5 2v3" />
        </>
      ) : (
        <path d="M3.2 7.2A4.8 4.8 0 0 1 11.6 4.6M12.8 8.8a4.8 4.8 0 0 1-8.4 2.6M11.9 2.4v2.5H9.4M4.1 13.6v-2.5h2.5" />
      )}
    </svg>
  );
}

function RatingColumn({
  label,
  value,
  name,
}: {
  label: string;
  value: Rating;
  name: string;
}) {
  return (
    <div>
      <span>{label}</span>
      <div className="nextaction-share-card-task-level">
        <span className="nextaction-share-card-task-meter" aria-hidden="true">
          {ratings.map((level) => (
            <span key={level} data-filled={level <= value || undefined} />
          ))}
        </span>
        <b>{name}</b>
      </div>
    </div>
  );
}

function SubtaskList({
  snapshot,
  onHide,
}: {
  snapshot: EditedShareSnapshot<"task">;
  onHide: (id: TaskId) => void;
}) {
  const { subtaskCounts, card } = snapshot;
  const { done, total } = subtaskCounts;
  if (total === 0) return null;
  const items = card.sections.flatMap((section) => section.items);

  return (
    <section>
      <div className="nextaction-share-card-task-subtasks-heading">
        <span>{t("Subtasks")}</span>
        <span>{taskShareSubtaskProgress(subtaskCounts, t)}</span>
      </div>
      <div
        className="nextaction-share-card-task-subtasks-track"
        aria-hidden="true"
      >
        <div style={{ width: `${(done / total) * 100}%` }} />
      </div>
      {items.length > 0 && (
        <ul className="nextaction-share-card-list">
          {items.map(({ taskId, name, mark }) => {
            const label = shareName(name, t);
            return (
              <li
                key={taskId}
                className="nextaction-share-card-row"
                data-mark={mark}
              >
                <svg
                  className="nextaction-share-card-icon"
                  viewBox="0 0 16 16"
                  role="img"
                  aria-label={statusLabel(mark)}
                  style={{ color: `var(--card-status-${mark})` }}
                >
                  <StatusGlyph status={mark} />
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
      )}
      <ShareCardRemaining count={card.remaining} />
    </section>
  );
}

export function TaskShareCard({
  snapshot,
  theme,
  watermark,
  cardRef,
  onHide,
}: {
  snapshot: EditedShareSnapshot<"task">;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
  onHide: (id: TaskId) => void;
}) {
  const { status, importance, urgency, effort, contexts, tags, note } =
    snapshot;
  const color = `var(--card-status-${status})`;
  const { location, date, overdue, rule, completionSummary } = taskShareDetails(
    snapshot,
    t,
  );
  return (
    <ShareCard
      date={snapshot.date}
      dateRowEnd={
        <span className="nextaction-share-card-task-status" style={{ color }}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <StatusGlyph status={status} />
          </svg>
          {statusLabel(status)}
        </span>
      }
      title={snapshot.title}
      titleAccentColor={color}
      shareNote={snapshot.shareNote}
      generatedAt={snapshot.generatedAt}
      theme={theme}
      watermark={watermark}
      cardRef={cardRef}
    >
      {(location || date || rule) && (
        <div className="nextaction-share-card-task-details">
          {location && (
            <div>
              <DetailIcon kind="location" />
              <span>{location}</span>
            </div>
          )}
          {date && (
            <div data-overdue={overdue || undefined}>
              <DetailIcon kind="date" />
              <span>{date}</span>
            </div>
          )}
          {rule && (
            <div className="nextaction-share-card-task-recurrence">
              <DetailIcon kind="recurrence" />
              <span>
                <b>{rule}</b>
                {completionSummary && ` · ${completionSummary}`}
              </span>
            </div>
          )}
        </div>
      )}
      <div className="nextaction-share-card-task-ratings">
        <RatingColumn
          label={t("Importance")}
          value={importance}
          name={ratingName(importance, t)}
        />
        <RatingColumn
          label={t("Urgency")}
          value={urgency}
          name={ratingName(urgency, t)}
        />
        <RatingColumn
          label={t("Effort")}
          value={effort}
          name={effortName(effort, t)}
        />
      </div>
      {(contexts.length > 0 || tags.length > 0) && (
        <div className="nextaction-share-card-task-chips">
          {contexts.map((context) => (
            <span key={`context:${context}`}>{formatContext(context)}</span>
          ))}
          {tags.map((tag) => (
            <span key={`tag:${tag}`} data-tag="">
              #{tag}
            </span>
          ))}
        </div>
      )}
      {note?.trim() && (
        <blockquote
          className="nextaction-share-card-task-note"
          style={{ borderLeftColor: color }}
        >
          <span>{t("Note")}</span>
          {note}
        </blockquote>
      )}
      {snapshot.customProperties.length > 0 && (
        <dl className="nextaction-share-card-task-custom-properties">
          {snapshot.customProperties.map((property) => (
            <React.Fragment key={property.name}>
              <dt>{property.name}</dt>
              <dd>{taskSharePropertyText(property, t)}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
      <SubtaskList snapshot={snapshot} onHide={onHide} />
    </ShareCard>
  );
}
