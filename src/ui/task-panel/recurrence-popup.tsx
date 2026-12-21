// The recurrence rule popup (GLOSSARY: 重复规则, #95): every N days / weeks /
// months / years, and the recurrence basis (按固定日程 / 按完成日期). Saving writes the
// rule in one undo; the task's dates are not touched. A task with a rule can
// have it removed or paused here; resuming a done task advances it (#92).
// Each unit offers its placement, and the next occurrence is previewed
// before saving (#88). The end condition (never / on a day / after N times,
// #89) ends the recurrence once the next occurrence would fall outside it.
// The standing schedule (GLOSSARY: 常设排期, #243) is set here too, saved with
// the rule in the same undo.
// In a plugin window, rendered into its own React root, as the schedule popup.
// Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type {
  NextOccurrencePreview,
  PreviewNextOccurrence,
} from "../../application/usecases/preview-next-occurrence";
import type { SetRecurrence } from "../../application/usecases/set-recurrence";
import {
  countEnd,
  maxRecurrenceInterval,
  type RecurrenceBasis,
  type RecurrenceEnd,
  type RecurrenceRule,
  type RecurrenceUnit,
  recurrenceBases,
  recurrenceUnits,
} from "../../domain/recurrence/recurrence";
import type { CalendarDate, Task } from "../../domain/task/task";
import { daysBetween } from "../../domain/time/calendar-days";
import type { DayBoundary } from "../../domain/time/logical-day";
import { t } from "../../shared/l10n/l10n";
import { basisName, unitName } from "../../shared/l10n/recurrence-text";
import { formatDate } from "../components/format";
import {
  createTaskWindow,
  PluginWindow,
  WindowFooter,
  WindowHeader,
  WindowSpacer,
} from "../components/plugin-window";
import { readFailureText } from "../components/read-failure";
import {
  type DiscardUnreadableDeps,
  useDiscardUnreadable,
} from "../hooks/use-discard-unreadable";
import { type Notify, notifyActionFailure, notifyAdvanced } from "../notify";
import { DiscardUnreadableField } from "./discard-unreadable-field";
import {
  periodOf,
  placementDraftOf,
  RecurrencePlacementField,
} from "./recurrence-placement-field";
import {
  StandingScheduleField,
  sameStandingSchedule,
  standingChoiceOf,
  standingDraftOf,
} from "./standing-schedule-field";
import { DateField } from "./task-panel-fields";

export interface RecurrencePopupDeps {
  setRecurrence: SetRecurrence;
  /** The next occurrence of the rule being edited, for the preview (#88). */
  previewNextOccurrence: PreviewNextOccurrence;
  /** The current logical day, for showing dates and the end day's picker. */
  today: () => CalendarDate;
  /** The day boundary, for checking the standing schedule's times. */
  dayBoundary: () => DayBoundary;
  notify: Notify;
  /** Discards the task's data when it cannot be read (#106). */
  discard: DiscardUnreadableDeps;
}

/** The end conditions the popup offers (#89). */
const endKinds = ["none", "until", "count"] as const;
type EndKind = (typeof endKinds)[number];

function endKindName(kind: EndKind): string {
  switch (kind) {
    case "none":
      return t("Never");
    case "until":
      return t("On a day");
    case "count":
      return t("After a number of times");
  }
}

/**
 * The preview line: which day the next occurrence counts from, and the day
 * it falls on, or why this is the last occurrence (#89).
 */
function previewText(
  preview: NextOccurrencePreview,
  rule: RecurrenceRule,
  today: CalendarDate,
): string {
  const { next } = preview;
  if (preview.last) {
    // A count running out has no day to tell; an end day does, unless the
    // rule lays out none (#265).
    if (rule.end?.kind !== "until" || next === null) {
      return t("Last occurrence: once done, the rule is removed.");
    }
    return t(
      "Last occurrence (${date} is past the end day): once done, the rule is removed.",
      { date: formatDate(next, today) },
    );
  }
  if (next === null) {
    // Paused, it completes as a plain task (GLOSSARY: 暂停重复).
    if (rule.paused) {
      return t(
        "No next occurrence. While paused, completing it does not repeat.",
      );
    }
    // From the day it is done, another day may have one (#265).
    return preview.from.date === "event"
      ? t(
          "Done today, it would have no next occurrence: it cannot be completed or skipped today. Change the rule, or do it on another day.",
        )
      : t(
          "No next occurrence after the task's dates: it cannot be completed or skipped until the rule or the dates are changed.",
        );
  }
  const values = {
    from: formatDate(preview.from.day, today),
    date: formatDate(next, today),
  };
  switch (preview.from.date) {
    case "due":
      return t(
        "Counted from the due date ${from}: done today, next: ${date}",
        values,
      );
    case "start":
      return t(
        "Counted from the start date ${from}: done today, next: ${date}",
        values,
      );
    case "event":
      return t("Done today, next: ${date}", values);
  }
}

/** Opens the popup for `task`, replacing one already open. */
export type OpenRecurrencePopup = (task: Task) => void;

/**
 * A whole number from 1 up (to `max` when given) typed into a field, or
 * `undefined`.
 */
function typedWhole(text: string, max = Infinity): number | undefined {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const value = Number(trimmed);
  return value >= 1 && value <= max ? value : undefined;
}

function RecurrencePopup(props: {
  task: Task;
  deps: RecurrencePopupDeps;
  onClose: () => void;
  /** Shows the popup afresh for the task as read again. */
  onReopen: (task: Task) => void;
}) {
  const { task, deps, onClose, onReopen } = props;
  const { Button, Input, Segmented, Switch } = orca.components;
  const idPrefix = React.useId();
  const id = (field: string) => `${idPrefix}-${field}`;
  const current =
    task.recurrence.kind === "rule" ? task.recurrence.rule : undefined;
  const [interval, setInterval] = React.useState(
    String(current?.period.interval ?? 1),
  );
  const [unit, setUnit] = React.useState<RecurrenceUnit>(
    current?.period.unit ?? "week",
  );
  const [basis, setBasis] = React.useState<RecurrenceBasis>(
    current?.basis ?? "schedule",
  );
  const [endKind, setEndKind] = React.useState<EndKind>(
    current?.end?.kind ?? "none",
  );
  const [endDay, setEndDay] = React.useState<CalendarDate | null>(
    current?.end?.kind === "until" ? current.end.day : null,
  );
  const [endTotal, setEndTotal] = React.useState(
    current?.end?.kind === "count" ? String(current.end.total) : "",
  );
  const [placement, setPlacement] = React.useState(() =>
    placementDraftOf(current?.period, task.due ?? task.start ?? deps.today()),
  );
  // Paused (GLOSSARY: 暂停重复, #92): saved with the rule.
  const [paused, setPaused] = React.useState(current?.paused === true);
  const [standingDraft, setStandingDraft] = React.useState(() =>
    standingDraftOf(task.standingSchedule),
  );
  const [busy, setBusy] = React.useState(false);
  const input = React.useRef<HTMLInputElement>(null);
  // Discarded (#106): shown afresh with the empty value to edit, or closed
  // when the block is no longer a task.
  const discard = useDiscardUnreadable(
    deps.discard,
    task.id,
    "recurrence",
    React.useCallback(
      (read: Task | null) => (read ? onReopen(read) : onClose()),
      [onReopen, onClose],
    ),
  );
  const discardStanding = useDiscardUnreadable(
    deps.discard,
    task.id,
    "standingSchedule",
    React.useCallback(
      (read: Task | null) => (read ? onReopen(read) : onClose()),
      [onReopen, onClose],
    ),
  );

  const typed = typedWhole(interval, maxRecurrenceInterval);
  const today = deps.today();
  // The end condition as chosen; `undefined` while it is incomplete (no day
  // picked, or no whole number from 1 up typed).
  const end: RecurrenceEnd | null | undefined = (() => {
    switch (endKind) {
      case "none":
        return null;
      case "until":
        return endDay ? { kind: "until", day: endDay } : undefined;
      case "count": {
        const total = typedWhole(endTotal);
        return total === undefined ? undefined : countEnd(total, current?.end);
      }
    }
  })();
  const draft: RecurrenceRule | undefined =
    typed === undefined || end === undefined
      ? undefined
      : {
          period: periodOf(typed, unit, placement),
          basis,
          ...(end && { end }),
          ...(paused && { paused: true }),
        };
  // An unreadable rule cannot be overwritten (the repository refuses); the
  // popup says so instead of offering a save that would fail.
  const unreadable = task.recurrence.kind === "unreadable";
  // The standing schedule (#243): one that cannot be read is kept, not
  // offered for editing; it is written only when changed, so a save that
  // leaves it alone never fails on it.
  const standingUnreadable = task.standingSchedule.kind === "unreadable";
  const standingChoice = standingChoiceOf(standingDraft, deps.dayBoundary());
  const storedStanding =
    task.standingSchedule.kind === "schedule"
      ? task.standingSchedule.schedule
      : null;
  // `undefined` leaves it as it is.
  const standingChange =
    standingUnreadable ||
    standingChoice.kind === "invalid" ||
    sameStandingSchedule(standingChoice.schedule, storedStanding)
      ? undefined
      : standingChoice.schedule;
  const savable =
    draft !== undefined &&
    !unreadable &&
    (standingUnreadable || standingChoice.kind === "valid");
  // What completing it today would do; `last` on its last occurrence (#89).
  const preview =
    draft && !unreadable ? deps.previewNextOccurrence(draft, task) : undefined;

  const write = async (rule: RecurrenceRule | null) => {
    if (busy) return;
    setBusy(true);
    try {
      // Removing the rule removes the standing schedule with it, in the same
      // undo (#246); what is drafted for it is not saved.
      const result = await deps.setRecurrence(
        task.id,
        rule,
        rule === null ? undefined : standingChange,
      );
      // Resuming a done task advanced it (#92): its icon shows todo again, so
      // the next occurrence is told, as after completing it.
      if (result.kind === "advanced") {
        notifyAdvanced(deps.notify, {
          next: result.next,
          on: result.resumedOn,
        });
      } else if (result.kind === "ended") {
        // Resumed on its last occurrence (#89): it stays done, the rule removed.
        notifyAdvanced(deps.notify, { next: null });
      }
      onClose();
    } catch (error) {
      // The popup stays, with what was chosen.
      notifyActionFailure(deps.notify, error, (reason) =>
        t("Could not save the change: ${reason}", { reason }),
      );
      setBusy(false);
    }
  };
  const save = () => {
    if (draft === undefined || !savable) return;
    void write(draft);
  };

  // Esc is the window's (PluginWindow); Enter in a field saves.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
      e.preventDefault();
      e.stopPropagation();
      save();
    }
  };

  return (
    <PluginWindow
      onClose={onClose}
      className="nextaction-recurrence-popup"
      labelledBy={id("title")}
      focus={input}
      onKeyDown={onKeyDown}
    >
      <WindowHeader
        title={t("Repeat")}
        titleId={id("title")}
        task={task}
        onClose={onClose}
      />
      <div className="nextaction-recurrence-popup-body">
        {unreadable && (
          <div className="nextaction-recurrence-popup-warning">
            {t(
              "This task's recurrence rule cannot be read (${reason}). It is kept as it is and cannot be changed here.",
              { reason: readFailureText(task.recurrence.reason) },
            )}
          </div>
        )}
        {unreadable && (
          <DiscardUnreadableField
            busy={discard.busy}
            onDiscard={discard.discard}
          />
        )}
        <div className="nextaction-recurrence-popup-field">
          <span
            className="nextaction-recurrence-popup-label"
            id={id("interval")}
          >
            {t("Every")}
          </span>
          <div className="nextaction-recurrence-popup-period">
            <Input
              ref={input}
              aria-labelledby={id("interval")}
              type="number"
              min={1}
              max={maxRecurrenceInterval}
              step={1}
              inputMode="numeric"
              value={interval}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setInterval(e.target.value)
              }
            />
            <Segmented
              role="group"
              aria-labelledby={id("interval")}
              selected={unit}
              options={recurrenceUnits.map((value) => ({
                value,
                label: unitName(value, t),
              }))}
              onChange={(value) => {
                const chosen = recurrenceUnits.find((u) => u === value);
                if (chosen) setUnit(chosen);
              }}
            />
          </div>
        </div>
        {typed === undefined && typedWhole(interval) !== undefined && (
          <div className="nextaction-recurrence-popup-warning">
            {t("The interval is at most ${max}.", {
              max: String(maxRecurrenceInterval),
            })}
          </div>
        )}
        <RecurrencePlacementField
          labelId={id("placement")}
          unit={unit}
          draft={placement}
          onChange={setPlacement}
        />
        <div className="nextaction-recurrence-popup-field">
          <span className="nextaction-recurrence-popup-label" id={id("basis")}>
            {t("Next occurrence counts from")}
            <orca.components.Tooltip
              text={
                basis === "schedule"
                  ? t(
                      "From the task's due date (or start date), whenever it is done.",
                    )
                  : t("From the day it is done.")
              }
            >
              <i
                className="ti ti-info-circle nextaction-field-hint"
                role="img"
                aria-label={
                  basis === "schedule"
                    ? t(
                        "From the task's due date (or start date), whenever it is done.",
                      )
                    : t("From the day it is done.")
                }
              />
            </orca.components.Tooltip>
          </span>
          <Segmented
            role="group"
            aria-labelledby={id("basis")}
            selected={basis}
            options={recurrenceBases.map((value) => ({
              value,
              label: basisName(value, t),
            }))}
            onChange={(value) => {
              const chosen = recurrenceBases.find((b) => b === value);
              if (chosen) setBasis(chosen);
            }}
          />
        </div>
        <div className="nextaction-recurrence-popup-field">
          <span className="nextaction-recurrence-popup-label" id={id("end")}>
            {t("Ends")}
          </span>
          <Segmented
            role="group"
            aria-labelledby={id("end")}
            selected={endKind}
            options={endKinds.map((value) => ({
              value,
              label: endKindName(value),
            }))}
            onChange={(value) => {
              const chosen = endKinds.find((k) => k === value);
              if (chosen) setEndKind(chosen);
            }}
          />
          {endKind === "until" && (
            <DateField
              labelId={id("end")}
              value={endDay}
              today={today}
              onChange={setEndDay}
            />
          )}
          {endKind === "count" && (
            <div className="nextaction-recurrence-popup-period">
              <Input
                aria-labelledby={id("end")}
                type="number"
                min={1}
                step={1}
                inputMode="numeric"
                value={endTotal}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setEndTotal(e.target.value)
                }
              />
              <span>{t("times")}</span>
              {current?.end?.kind === "count" &&
                end?.kind === "count" &&
                end.total === current.end.total && (
                  <span className="nextaction-recurrence-popup-hint">
                    {t("${remaining} left", {
                      remaining: String(end.remaining),
                    })}
                  </span>
                )}
            </div>
          )}
        </div>
        {standingUnreadable ? (
          <>
            <div className="nextaction-recurrence-popup-warning">
              {t(
                "This task's standing schedule cannot be read (${reason}). It is kept as it is and cannot be changed here.",
                { reason: readFailureText(task.standingSchedule.reason) },
              )}
            </div>
            <DiscardUnreadableField
              busy={discardStanding.busy}
              onDiscard={discardStanding.discard}
            />
          </>
        ) : (
          <StandingScheduleField
            draft={standingDraft}
            problem={
              standingChoice.kind === "invalid"
                ? standingChoice.message
                : undefined
            }
            onChange={setStandingDraft}
          />
        )}
        {/* Pause (GLOSSARY: 暂停重复, #92): only for a rule already set. */}
        {task.recurrence.kind === "rule" && (
          <div className="nextaction-recurrence-popup-field">
            <span
              className="nextaction-recurrence-popup-label"
              id={id("paused")}
            >
              {t("Pause")}
              <orca.components.Tooltip
                text={
                  paused && task.status === "done" && current?.paused
                    ? t("Turning this off moves it to its next occurrence.")
                    : t(
                        "While paused, completing it does not repeat. The rule is kept.",
                      )
                }
              >
                <i
                  className="ti ti-info-circle nextaction-field-hint"
                  role="img"
                  aria-label={
                    paused && task.status === "done" && current?.paused
                      ? t("Turning this off moves it to its next occurrence.")
                      : t(
                          "While paused, completing it does not repeat. The rule is kept.",
                        )
                  }
                />
              </orca.components.Tooltip>
            </span>
            <div className="nextaction-recurrence-popup-pause">
              <Switch
                role="switch"
                aria-checked={paused}
                aria-labelledby={id("paused")}
                on={paused}
                onChange={(on) => setPaused(on)}
              />
            </div>
          </div>
        )}
        {preview !== undefined && draft && (
          <div
            className="nextaction-recurrence-popup-preview"
            aria-live="polite"
          >
            {previewText(preview, draft, today)}
            {task.due !== null && task.start === null && (
              <orca.components.Tooltip
                text={t(
                  "Without a start date, it shows again right away once done.",
                )}
              >
                <i
                  className="ti ti-info-circle nextaction-field-hint"
                  role="img"
                  aria-label={t(
                    "Without a start date, it shows again right away once done.",
                  )}
                />
              </orca.components.Tooltip>
            )}
          </div>
        )}
        {preview?.overlaps && task.start !== null && task.due !== null && (
          <div className="nextaction-recurrence-popup-warning">
            <orca.components.Tooltip
              text={t(
                "To repeat it over a stretch of time, set the due date to its first occurrence and end the rule on the last day.",
              )}
            >
              <span>
                {t(
                  "The dates span ${days} days, longer than the interval: occurrences overlap.",
                  { days: String(daysBetween(task.start, task.due)) },
                )}
              </span>
            </orca.components.Tooltip>
          </div>
        )}
      </div>
      <WindowFooter>
        {task.recurrence.kind === "rule" && (
          <Button
            variant="plain"
            disabled={busy}
            onClick={() => void write(null)}
          >
            {t("Remove rule")}
          </Button>
        )}
        <WindowSpacer />
        <Button variant="plain" onClick={onClose}>
          {t("Cancel")}
        </Button>
        <Button variant="solid" disabled={!savable || busy} onClick={save}>
          {t("Save")}
        </Button>
      </WindowFooter>
    </PluginWindow>
  );
}

/** The popup in `render`'s root; at most one at a time. */
export function createRecurrencePopup(options: {
  deps: RecurrencePopupDeps;
  render: (node: React.ReactNode) => void;
}): OpenRecurrencePopup {
  return createTaskWindow(RecurrencePopup, options);
}
