// The row of a task's properties under its text (#45 "任务卡片的属性行", which
// changes two rules of #35), in this order: the new status of a task that left
// the view, the blocked mark (#65), an unrecognized status, due (red with "overdue" when overdue),
// contexts, tags (#224), importance, urgency (#79), effort. The start date never
// shows on a card. Importance, urgency and effort always show, as an icon and
// the level's name: faded at the default, importance and urgency bold from
// "high" up, the full wording as tooltip and accessible name. The others only show with a value. Items are told apart by
// spacing and their own icon or background, not separators.
import { isNotAdvanced } from "../../domain/recurrence/recurrence";
import { showsReminderBell } from "../../domain/reminder/reminder";
import { isOverdue } from "../../domain/task/overdue";
import {
  type CalendarDate,
  type DataAnomaly,
  defaultRating,
  type Rating,
  type Task,
} from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { effortName } from "../../shared/l10n/rating-name";
import { ruleText } from "../../shared/l10n/recurrence-text";
import { useClock } from "../panel/clock-context";
import {
  formatContext,
  formatDate,
  formatTag,
  importanceName,
  urgencyName,
} from "./format";
import { statusLabel } from "./status-label";

function anomalyText(anomaly: DataAnomaly): string {
  const { value } = anomaly;
  if (value === null || value === undefined || value === "") {
    return t("Status is empty in the notes");
  }
  return t('Unrecognized status "${value}"', {
    value: typeof value === "string" ? value : JSON.stringify(value),
  });
}

/** Importance, urgency or effort: an icon and the level's name, the full wording on hover. */
function RatingProperty(props: {
  icon: string;
  name: string;
  /** The full wording, e.g. "重要性：一般". */
  label: string;
  level: Rating;
  strong?: boolean;
}) {
  const { icon, name, label, level, strong } = props;
  const { Tooltip } = orca.components;
  return (
    <Tooltip text={label}>
      <span
        className="nextaction-property nextaction-property-rating"
        data-default={level === defaultRating || undefined}
        data-strong={strong || undefined}
        role="img"
        aria-label={label}
      >
        <i className={`ti ${icon}`} aria-hidden="true" />
        <span aria-hidden="true">{name}</span>
      </span>
    </Tooltip>
  );
}

export function PropertyRow(props: {
  task: Task;
  today: CalendarDate;
  /** The task has left the view's list: its new status comes first. */
  kept?: boolean;
  /** Marked blocked (#65), right after a new status. */
  blocked?: boolean;
  /**
   * A recurring task completed today that has advanced already (My Day,
   * #95): it says so, as its status icon shows todo again.
   */
  doneToday?: boolean;
  /**
   * A recurring task skipped today that has advanced already (My Day, #91):
   * it says so, as its status icon shows todo again.
   */
  skippedToday?: boolean;
}) {
  const { task, today, kept, blocked, doneToday, skippedToday } = props;
  const clock = useClock();
  const { Tooltip } = orca.components;
  const overdue = isOverdue(task, today);
  const importance = importanceName(task.importance);
  const urgency = urgencyName(task.urgency);
  const effort = effortName(task.effort, t);
  return (
    <div className="nextaction-property-row">
      {kept && (
        <span className="nextaction-property nextaction-property-kept">
          {t("Changed to ${status}", { status: statusLabel(task.status) })}
        </span>
      )}
      {doneToday && (
        <span className="nextaction-property nextaction-property-kept">
          {t("Done today")}
        </span>
      )}
      {skippedToday && (
        <span className="nextaction-property nextaction-property-kept">
          {t("Skipped")}
        </span>
      )}
      {blocked && (
        <span className="nextaction-property nextaction-property-blocked">
          <i className="ti ti-lock" aria-hidden="true" />
          {t("Blocked")}
        </span>
      )}
      {task.anomalies.map((anomaly) => (
        <span
          key={anomaly.property}
          className="nextaction-property nextaction-property-anomaly"
        >
          <i className="ti ti-alert-triangle" aria-hidden="true" />
          {anomalyText(anomaly)}
        </span>
      ))}
      {/* A recurring task (#95): an icon, the rule on hover; another icon,
          fainter, while paused (#92). */}
      {task.recurrence.kind === "rule" && (
        <Tooltip text={ruleText(task.recurrence.rule, t)}>
          <span
            className="nextaction-property nextaction-property-recurrence"
            data-paused={task.recurrence.rule.paused || undefined}
            role="img"
            aria-label={t("Repeats: ${rule}", {
              rule: ruleText(task.recurrence.rule, t),
            })}
          >
            <i
              className={
                task.recurrence.rule.paused
                  ? "ti ti-repeat-off"
                  : "ti ti-repeat"
              }
              aria-hidden="true"
            />
          </span>
        </Tooltip>
      )}
      {/* A reminder still to come on a task not done (#107): only the bell,
          muted, beside the recurrence icon; no time, not clickable. Read
          against the time of this render: a card renders again whenever its
          view reads, so a passed reminder's bell goes at the next read. */}
      {showsReminderBell(task, clock()) && (
        <Tooltip text={t("Has reminders")}>
          <span
            className="nextaction-property nextaction-property-reminder"
            role="img"
            aria-label={t("Has reminders")}
          >
            <i className="ti ti-bell" aria-hidden="true" />
          </span>
        </Tooltip>
      )}
      {/* Marked done in Orca, so it did not advance (#93). */}
      {isNotAdvanced(task) && (
        <Tooltip
          text={t(
            "Marked done outside the plugin, so it did not advance. Open the task panel to advance it.",
          )}
        >
          <span className="nextaction-property nextaction-property-not-advanced">
            <i className="ti ti-alert-triangle" aria-hidden="true" />
            {t("Did not advance")}
          </span>
        </Tooltip>
      )}
      {task.due && (
        <span
          className="nextaction-property nextaction-property-due"
          data-overdue={overdue || undefined}
        >
          <i className="ti ti-calendar" aria-hidden="true" />
          {t("Due ${date}", { date: formatDate(task.due, today) })}
          {overdue && (
            <span className="nextaction-property-overdue">{t("Overdue")}</span>
          )}
        </span>
      )}
      {task.contexts.map((context) => (
        <span
          key={`context:${context}`}
          className="nextaction-property nextaction-property-chip"
        >
          {formatContext(context)}
        </span>
      ))}
      {task.tags.map((tag) => (
        <span
          key={`tag:${tag}`}
          className="nextaction-property nextaction-property-chip nextaction-property-tag"
        >
          {formatTag(tag)}
        </span>
      ))}
      <RatingProperty
        icon="ti-flag"
        name={importance}
        label={t("Importance: ${level}", { level: importance })}
        level={task.importance}
        strong={task.importance > defaultRating}
      />
      <RatingProperty
        icon="ti-bolt"
        name={urgency}
        label={t("Urgency: ${level}", { level: urgency })}
        level={task.urgency}
        strong={task.urgency > defaultRating}
      />
      <RatingProperty
        icon="ti-weight"
        name={effort}
        label={t("Effort: ${level}", { level: effort })}
        level={task.effort}
      />
    </div>
  );
}
