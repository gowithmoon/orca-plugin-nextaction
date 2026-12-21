// The review popup (GLOSSARY: 回顾周期, 指定回顾日, 标记已回顾, #103): the review
// interval (none, or every N days / weeks / months) and the review-on day,
// the last reviewed day read only and the next review day the draft would
// give. Saving writes both in one undo; a plan can be removed, and one that
// can be marked can be marked reviewed here. One popup for a task's review
// plan and a project's (#274), the project panel opening the latter. In a
// plugin window, rendered into its own React root, as the recurrence rule
// popup. Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type { DiscardUnreadableProjectReview } from "../../application/usecases/discard-unreadable";
import type {
  CanMarkProjectReviewed,
  MarkProjectReviewed,
} from "../../application/usecases/mark-project-reviewed";
import type {
  CanMarkReviewed,
  MarkReviewed,
} from "../../application/usecases/mark-reviewed";
import type { ReadProject } from "../../application/usecases/read-project";
import type { SetProjectReviewPlan } from "../../application/usecases/set-project-review-plan";
import type { SetReviewPlan } from "../../application/usecases/set-review-plan";
import type { Project } from "../../domain/project/project";
import type { DayOfWeek } from "../../domain/recurrence/recurrence";
import {
  maxReviewEvery,
  nextReviewDay,
  planSetReview,
  type ReviewInterval,
  type ReviewMonthPlacement,
  type ReviewRead,
  type ReviewSetting,
  type ReviewUnit,
  reviewUnits,
} from "../../domain/review/review";
import type { CalendarDate, Task } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { formatDate } from "../components/format";
import {
  createTaskWindow,
  PluginWindow,
  type TaskWindowProps,
  WindowFooter,
  WindowHeader,
  WindowSpacer,
} from "../components/plugin-window";
import { readFailureText } from "../components/read-failure";
import {
  reviewMonthPlacementText,
  reviewUnitName,
} from "../components/review-text";
import {
  type DiscardUnreadableDeps,
  useDiscard,
} from "../hooks/use-discard-unreadable";
import {
  type Notify,
  notifyMarkProjectReviewedFailure,
  notifyMarkReviewedFailure,
  notifySetProjectReviewFailure,
  notifySetReviewFailure,
} from "../notify";
import { DiscardUnreadableField } from "./discard-unreadable-field";
import { Choice, DaysOfWeekPicker } from "./recurrence-placement-field";
import { DateField } from "./task-panel-fields";

export interface ReviewPopupDeps {
  /** Writes the interval and review-on day (#103). */
  setReviewPlan: SetReviewPlan;
  /** Marks the task reviewed (GLOSSARY: 标记已回顾). */
  markReviewed: MarkReviewed;
  /** Whether "Mark reviewed" is offered for the task. */
  canMarkReviewed: CanMarkReviewed;
  /** The current logical day, for showing dates and the next review day. */
  today: () => CalendarDate;
  notify: Notify;
  /** Discards the task's data when it cannot be read (#106). */
  discard: DiscardUnreadableDeps;
}

/** Opens the popup for `task`, replacing one already open. */
export type OpenReviewPopup = (task: Task, onHandled?: () => void) => void;

/** What the project's review popup needs (#274), as `ReviewPopupDeps`. */
export interface ProjectReviewPopupDeps {
  setProjectReviewPlan: SetProjectReviewPlan;
  markProjectReviewed: MarkProjectReviewed;
  canMarkProjectReviewed: CanMarkProjectReviewed;
  /** Discards the project's review plan when it cannot be read. */
  discardUnreadableProjectReview: DiscardUnreadableProjectReview;
  /** Reads the project again after a discard. */
  readProject: ReadProject;
  today: () => CalendarDate;
  notify: Notify;
}

/** Opens the popup for `project`'s review plan, replacing one already open. */
export type OpenProjectReviewPopup = (project: Project) => void;

/** What the popup edits the review plan of: a task, or a project. */
interface Reviewable {
  readonly id: number;
  readonly text: string;
  readonly review: ReviewRead;
}

/**
 * The popup's dependencies for one kind of subject, so one popup serves the
 * task's review plan and the project's.
 */
interface ReviewWindowDeps<S extends Reviewable> {
  readonly texts: ReviewTexts;
  readonly setReviewPlan: (id: number, setting: ReviewSetting) => Promise<void>;
  readonly markReviewed: (id: number) => Promise<void>;
  readonly canMarkReviewed: (subject: S) => boolean;
  /** Discards an unreadable review plan, then reads `id` again (#106). */
  readonly discardAndRead: (id: number) => Promise<S | null>;
  readonly notifySetFailure: (error: unknown) => void;
  readonly notifyMarkFailure: (error: unknown) => void;
  readonly today: () => CalendarDate;
  readonly notify: Notify;
}

/** The texts that name what the review plan belongs to. */
interface ReviewTexts {
  readonly unreadable: (reason: string) => string;
  readonly reviewOnHint: string;
  readonly neverComesRound: string;
}

const taskTexts = (): ReviewTexts => ({
  unreadable: (reason) =>
    t(
      "This task's review plan cannot be read (${reason}). It is kept as it is and cannot be changed here.",
      { reason },
    ),
  reviewOnHint: t("A one-off day; cleared once the task is marked reviewed."),
  neverComesRound: t(
    "The interval never comes round on this placement: the task is not due for review by it.",
  ),
});

const projectTexts = (): ReviewTexts => ({
  unreadable: (reason) =>
    t(
      "This project's review plan cannot be read (${reason}). It is kept as it is and cannot be changed here.",
      { reason },
    ),
  reviewOnHint: t(
    "A one-off day; cleared once the project is marked reviewed.",
  ),
  neverComesRound: t(
    "The interval never comes round on this placement: the project is not due for review by it.",
  ),
});

/** The interval's unit as chosen, or no interval. */
type UnitChoice = ReviewUnit | "none";
const unitChoices: readonly UnitChoice[] = ["none", ...reviewUnits];

/** The month placement as chosen (回顾落点, #105), or none. */
type MonthChoice = ReviewMonthPlacement["kind"] | "none";
const monthChoices: readonly MonthChoice[] = [
  "none",
  "dayOfMonth",
  "lastDayOfMonth",
  "lastWeekdayOfMonth",
];

/** What the popup holds for each unit's placement while it is edited. */
interface PlacementDraft {
  /** None chosen: no placement. */
  readonly weekDays: readonly DayOfWeek[];
  readonly month: MonthChoice;
  readonly monthDay: number;
}

/** The draft the popup starts with: the interval's placement, if any. */
function placementDraftOf(
  interval: ReviewInterval | null | undefined,
  today: CalendarDate,
): PlacementDraft {
  const draft: PlacementDraft = {
    weekDays: [],
    month: "none",
    monthDay: today.day,
  };
  if (!interval || interval.unit === "day" || !interval.placement) {
    return draft;
  }
  const { placement } = interval;
  switch (placement.kind) {
    case "daysOfWeek":
      return { ...draft, weekDays: placement.days };
    case "dayOfMonth":
      return { ...draft, month: "dayOfMonth", monthDay: placement.day };
    default:
      return { ...draft, month: placement.kind };
  }
}

/** The interval the popup saves: `every` units, on the draft's placement. */
function intervalOf(
  every: number,
  unit: ReviewUnit,
  draft: PlacementDraft,
): ReviewInterval {
  switch (unit) {
    case "day":
      return { every, unit };
    case "week":
      return draft.weekDays.length === 0
        ? { every, unit }
        : {
            every,
            unit,
            placement: {
              kind: "daysOfWeek",
              days: [...draft.weekDays].sort((a, b) => a - b),
            },
          };
    case "month":
      switch (draft.month) {
        case "none":
          return { every, unit };
        case "dayOfMonth":
          return {
            every,
            unit,
            placement: { kind: "dayOfMonth", day: draft.monthDay },
          };
        default:
          return { every, unit, placement: { kind: draft.month } };
      }
  }
}

/** Whether two intervals (or none) are the same, placement included. */
const sameInterval = (
  a: ReviewInterval | null,
  b: ReviewInterval | null,
): boolean => JSON.stringify(a) === JSON.stringify(b);

const range = (from: number, to: number): number[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** The placement choices for `unit` (回顾落点); nothing for days. */
function ReviewPlacementField(props: {
  labelId: string;
  unit: UnitChoice;
  draft: PlacementDraft;
  onChange: (draft: PlacementDraft) => void;
}) {
  const { Segmented } = orca.components;
  const { labelId, unit, draft, onChange } = props;
  if (unit !== "week" && unit !== "month") return null;
  const noneChosen =
    (unit === "week" && draft.weekDays.length === 0) ||
    (unit === "month" && draft.month === "none");
  const label = (
    <span className="nextaction-recurrence-popup-label" id={labelId}>
      {t("Review on days")}
      {noneChosen && (
        <orca.components.Tooltip
          text={t("None chosen: a whole interval after the last review.")}
        >
          <i
            className="ti ti-info-circle nextaction-field-hint"
            role="img"
            aria-label={t(
              "None chosen: a whole interval after the last review.",
            )}
          />
        </orca.components.Tooltip>
      )}
    </span>
  );
  if (unit === "week") {
    return (
      <div className="nextaction-recurrence-popup-field">
        {label}
        <DaysOfWeekPicker
          labelId={labelId}
          days={draft.weekDays}
          onChange={(weekDays) => onChange({ ...draft, weekDays })}
        />
      </div>
    );
  }
  const choiceName = (choice: MonthChoice): string => {
    switch (choice) {
      case "none":
        return t("None");
      case "dayOfMonth":
        return t("Day of the month");
      case "lastDayOfMonth":
        return t("Last day");
      case "lastWeekdayOfMonth":
        return reviewMonthPlacementText({ kind: "lastWeekdayOfMonth" });
    }
  };
  return (
    <div className="nextaction-recurrence-popup-field">
      {label}
      <Segmented
        role="group"
        aria-labelledby={labelId}
        selected={draft.month}
        options={monthChoices.map((value) => ({
          value,
          label: choiceName(value),
        }))}
        onChange={(value) => {
          const chosen = monthChoices.find((c) => c === value);
          if (chosen) onChange({ ...draft, month: chosen });
        }}
      />
      {draft.month === "dayOfMonth" && (
        <div className="nextaction-recurrence-popup-period">
          <Choice
            labelId={labelId}
            value={draft.monthDay}
            options={range(1, 31)}
            label={(day) => t("day ${day}", { day: String(day) })}
            onChange={(monthDay) => onChange({ ...draft, monthDay })}
          />
        </div>
      )}
      {draft.month === "dayOfMonth" && draft.monthDay > 28 && (
        <div className="nextaction-recurrence-popup-hint">
          {t("Months without that day are skipped.")}
        </div>
      )}
    </div>
  );
}

/**
 * A whole number from 1 up (to `max` when given) typed into the interval
 * field, or `undefined`.
 */
function typedEvery(text: string, max = Infinity): number | undefined {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const every = Number(trimmed);
  return every >= 1 && every <= max ? every : undefined;
}

const sameDay = (a: CalendarDate | null, b: CalendarDate | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day);

function ReviewPopup<S extends Reviewable>(props: {
  /** The task or the project whose review plan it edits. */
  subject: S;
  deps: ReviewWindowDeps<S>;
  onClose: () => void;
  /** Shows the popup afresh for it as read again. */
  onReopen: (subject: S) => void;
  onHandled?: () => void;
}) {
  const { subject, deps, onClose, onReopen, onHandled } = props;
  const { texts } = deps;
  const { Button, Input, Segmented } = orca.components;
  const idPrefix = React.useId();
  const id = (field: string) => `${idPrefix}-${field}`;
  const plan = subject.review.kind === "plan" ? subject.review.plan : null;
  const [unit, setUnit] = React.useState<UnitChoice>(
    plan?.interval?.unit ?? "none",
  );
  const [every, setEvery] = React.useState(String(plan?.interval?.every ?? 1));
  const [placement, setPlacement] = React.useState<PlacementDraft>(() =>
    placementDraftOf(plan?.interval, deps.today()),
  );
  const [reviewOn, setReviewOn] = React.useState<CalendarDate | null>(
    plan?.reviewOn ?? null,
  );
  const [busy, setBusy] = React.useState(false);
  // Discarded (#106): shown afresh with the empty value to edit, or closed
  // when the block is no longer a task (or project).
  const { discardAndRead } = deps;
  const discard = useDiscard(
    React.useCallback(
      () => discardAndRead(subject.id),
      [discardAndRead, subject.id],
    ),
    deps.notify,
    React.useCallback(
      (read: S | null) => (read ? onReopen(read) : onClose()),
      [onReopen, onClose],
    ),
  );

  const today = deps.today();
  // An unreadable plan cannot be overwritten (the use case refuses); the
  // popup says so instead of offering a save that would fail.
  const unreadable = subject.review.kind === "unreadable";
  const typed = typedEvery(every, maxReviewEvery);
  // `undefined` while the interval is incomplete (no whole number from 1 to
  // `maxReviewEvery`, #264).
  const setting: ReviewSetting | undefined =
    unit === "none"
      ? { interval: null, reviewOn }
      : typed === undefined
        ? undefined
        : { interval: intervalOf(typed, unit, placement), reviewOn };
  // The next review day the draft would give, by the rule saving applies.
  const planned =
    setting && subject.review.kind !== "unreadable"
      ? planSetReview(subject.review, setting, today)
      : null;
  const next = planned && nextReviewDay(planned);
  const unchanged =
    setting !== undefined &&
    sameInterval(setting.interval, plan?.interval ?? null) &&
    sameDay(setting.reviewOn, plan?.reviewOn ?? null);
  const markable = !unreadable && deps.canMarkReviewed(subject);

  const run = async (
    write: () => Promise<void>,
    failed: (error: unknown) => void,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      await write();
      onHandled?.();
      onClose();
    } catch (error) {
      // The popup stays, with what was chosen.
      failed(error);
      setBusy(false);
    }
  };
  const write = (next: ReviewSetting) =>
    run(() => deps.setReviewPlan(subject.id, next), deps.notifySetFailure);
  const save = () => {
    if (setting === undefined || unreadable) return;
    // Nothing changed: nothing to undo either.
    if (unchanged) onClose();
    else void write(setting);
  };
  const mark = () =>
    void run(async () => {
      await deps.markReviewed(subject.id);
      deps.notify("success", t("Marked reviewed"));
    }, deps.notifyMarkFailure);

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
      onKeyDown={onKeyDown}
    >
      <WindowHeader
        title={t("Review")}
        titleId={id("title")}
        task={subject}
        onClose={onClose}
      />
      <div className="nextaction-recurrence-popup-body">
        {subject.review.kind === "unreadable" && (
          <div className="nextaction-recurrence-popup-warning">
            {texts.unreadable(readFailureText(subject.review.reason))}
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
            {t("Review interval")}
          </span>
          <div className="nextaction-review-popup-interval">
            {unit !== "none" && (
              <>
                <span>{t("Every")}</span>
                <Input
                  aria-labelledby={id("interval")}
                  type="number"
                  min={1}
                  max={maxReviewEvery}
                  step={1}
                  inputMode="numeric"
                  value={every}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setEvery(e.target.value)
                  }
                />
              </>
            )}
            <Segmented
              role="group"
              aria-labelledby={id("interval")}
              selected={unit}
              options={unitChoices.map((value) => ({
                value,
                label: value === "none" ? t("None") : reviewUnitName(value),
              }))}
              onChange={(value) => {
                const chosen = unitChoices.find((u) => u === value);
                if (chosen) setUnit(chosen);
              }}
            />
          </div>
        </div>
        {unit !== "none" &&
          typed === undefined &&
          typedEvery(every) !== undefined && (
            <div className="nextaction-recurrence-popup-warning">
              {t("The interval is at most ${max}.", {
                max: String(maxReviewEvery),
              })}
            </div>
          )}
        <ReviewPlacementField
          labelId={id("placement")}
          unit={unit}
          draft={placement}
          onChange={setPlacement}
        />
        <div className="nextaction-recurrence-popup-field">
          <span className="nextaction-recurrence-popup-label" id={id("on")}>
            {t("Review on")}
            <orca.components.Tooltip text={texts.reviewOnHint}>
              <i
                className="ti ti-info-circle nextaction-field-hint"
                role="img"
                aria-label={texts.reviewOnHint}
              />
            </orca.components.Tooltip>
          </span>
          <DateField
            labelId={id("on")}
            value={reviewOn}
            today={today}
            onChange={setReviewOn}
          />
        </div>
        <div className="nextaction-recurrence-popup-field">
          <span className="nextaction-recurrence-popup-label">
            {t("Last reviewed")}
          </span>
          <span>
            {plan?.lastReviewed
              ? formatDate(plan.lastReviewed, today)
              : t("Not yet")}
          </span>
        </div>
        {next && (
          <div
            className="nextaction-recurrence-popup-preview"
            aria-live="polite"
          >
            {t("Next review: ${date}", { date: formatDate(next, today) })}
          </div>
        )}
        {!next && planned?.interval && planned.lastReviewed && (
          // The placement never comes round from the last reviewed day (#265).
          <div className="nextaction-recurrence-popup-warning">
            {texts.neverComesRound}
          </div>
        )}
      </div>
      <WindowFooter>
        {subject.review.kind === "plan" && (
          <Button
            variant="plain"
            disabled={busy}
            onClick={() => void write({ interval: null, reviewOn: null })}
          >
            {t("Remove review")}
          </Button>
        )}
        {markable && (
          <Button variant="plain" disabled={busy} onClick={mark}>
            <i className="ti ti-checks" aria-hidden="true" />
            {t("Mark reviewed")}
          </Button>
        )}
        <WindowSpacer />
        <Button variant="plain" onClick={onClose}>
          {t("Cancel")}
        </Button>
        <Button
          variant="solid"
          disabled={setting === undefined || unreadable || busy}
          onClick={save}
        >
          {t("Save")}
        </Button>
      </WindowFooter>
    </PluginWindow>
  );
}

/**
 * `ReviewPopup` as `createTaskWindow` opens it: its `task` is the subject, a
 * task or a project.
 */
function ReviewWindow<S extends Reviewable>({
  task,
  ...props
}: TaskWindowProps<ReviewWindowDeps<S>, S>) {
  return <ReviewPopup subject={task} {...props} />;
}

/** The popup in `render`'s root; at most one at a time. */
export function createReviewPopup(options: {
  deps: ReviewPopupDeps;
  render: (node: React.ReactNode) => void;
}): OpenReviewPopup {
  const { deps } = options;
  const windowDeps: ReviewWindowDeps<Task> = {
    texts: taskTexts(),
    setReviewPlan: deps.setReviewPlan,
    markReviewed: deps.markReviewed,
    canMarkReviewed: deps.canMarkReviewed,
    discardAndRead: async (id) => {
      await deps.discard.discardUnreadable(id, "review");
      return deps.discard.readTask(id);
    },
    notifySetFailure: (error) => notifySetReviewFailure(deps.notify, error),
    notifyMarkFailure: (error) => notifyMarkReviewedFailure(deps.notify, error),
    today: deps.today,
    notify: deps.notify,
  };
  type Request = {
    task: Task;
    onHandled?: () => void;
  };
  const open = createTaskWindow<ReviewWindowDeps<Task>, Request>(
    ({ task: { task, onHandled }, deps, onClose, onReopen }) => (
      <ReviewPopup
        subject={task}
        deps={deps}
        onClose={onClose}
        onReopen={(task) => onReopen({ task, onHandled })}
        onHandled={onHandled}
      />
    ),
    { deps: windowDeps, render: options.render },
  );
  return (task, onHandled) => open({ task, onHandled });
}

/**
 * The popup for a project's review plan (#274), in `render`'s root; at most
 * one at a time.
 */
export function createProjectReviewPopup(options: {
  deps: ProjectReviewPopupDeps;
  render: (node: React.ReactNode) => void;
}): OpenProjectReviewPopup {
  const { deps } = options;
  const windowDeps: ReviewWindowDeps<Project> = {
    texts: projectTexts(),
    setReviewPlan: deps.setProjectReviewPlan,
    markReviewed: deps.markProjectReviewed,
    canMarkReviewed: deps.canMarkProjectReviewed,
    discardAndRead: async (id) => {
      await deps.discardUnreadableProjectReview(id);
      return deps.readProject(id);
    },
    notifySetFailure: (error) =>
      notifySetProjectReviewFailure(deps.notify, error),
    notifyMarkFailure: (error) =>
      notifyMarkProjectReviewedFailure(deps.notify, error),
    today: deps.today,
    notify: deps.notify,
  };
  return createTaskWindow<ReviewWindowDeps<Project>, Project>(ReviewWindow, {
    deps: windowDeps,
    render: options.render,
  });
}
