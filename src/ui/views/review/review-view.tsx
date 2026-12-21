// The review view (GLOSSARY: 回顾视图, #98, #99): a start page with its
// entries; a full review (GLOSSARY: 完整回顾) with its step bar, "Previous /
// Next" and each step's list; and "only the tasks due for review" with their
// list and "Back", no step bar. The steps come from review-steps.ts in the
// glossary's order; the ones not built yet show unavailable. Its query is
// shared with the count in the navigation (the tasks due for review); it
// reads when the plugin panel opens and again on every task change signal
// (ADR 0007). A step's card dragged onto a block in a note panel links the
// task there (#127). Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import { reviewHandledStepText } from "../../../application/review-handled-text";
import type { AddToMyDay } from "../../../application/usecases/add-to-my-day";
import type { CompleteFullReview } from "../../../application/usecases/complete-full-review";
import type { DropTask } from "../../../application/usecases/drop-task";
import type { EditTask } from "../../../application/usecases/edit-task";
import type { LinkTaskInNote } from "../../../application/usecases/link-task-in-note";
import type {
  CanMarkProjectReviewed,
  MarkProjectReviewed,
} from "../../../application/usecases/mark-project-reviewed";
import type {
  CanMarkReviewed,
  MarkReviewed,
} from "../../../application/usecases/mark-reviewed";
import {
  isDatedReviewStep,
  type ReadReview,
  type ReadReviewResult,
  type ReviewKeep,
  type ReviewStepKey,
} from "../../../application/usecases/read-review";
import type { ReadReviewShare } from "../../../application/usecases/read-review-share";
import type { WriteAiSummary } from "../../../application/usecases/write-ai-summary";
import type { WriteSummaryToJournal } from "../../../application/usecases/write-summary-to-journal";
import type { ProjectId } from "../../../domain/project/project";
import { quickDueDate } from "../../../domain/review/due-steps";
import {
  handledByChange,
  type ListedInReviewStep,
} from "../../../domain/review/handled-in-review";
import type { CalendarDate, Task, TaskId } from "../../../domain/task/task";
import type { ChangeSignalSource } from "../../../shared/change-signal";
import { t } from "../../../shared/l10n/l10n";
import type { OpenQuickCapture } from "../../capture/quick-capture-popup";
import { formatClock, formatDate, shownText } from "../../components/format";
import { TaskListPlaceholder } from "../../components/loading-placeholder";
import { ContextMenu, DatePicker } from "../../components/popup-controls";
import { TaskCard } from "../../components/task-card";
import { ViewHeader } from "../../components/view-header";
import {
  FailedNotice,
  PausedNotice,
  ViewNotice,
} from "../../components/view-notice";
import { CardDragArea, useCardDrag } from "../../drag/card-drag";
import { useAiSummary } from "../../hooks/use-ai-summary";
import { useCompleteFullReview } from "../../hooks/use-complete-full-review";
import { useLinkTaskInNote } from "../../hooks/use-link-task-in-note";
import { useMarkProjectReviewed } from "../../hooks/use-mark-project-reviewed";
import { useMarkReviewed } from "../../hooks/use-mark-reviewed";
import { useReviewCardActions } from "../../hooks/use-review-card-actions";
import {
  type TaskActionsDeps,
  useTaskActions,
} from "../../hooks/use-task-actions";
import {
  createViewQuery,
  useViewQuery,
  type ViewQuery,
} from "../../hooks/use-view-query";
import { usePanel } from "../../panel/panel-context";
import type { PanelView } from "../../panel/panel-views";
import type { ProjectMenuItems } from "../../project-menu/menu-items";
import { ShareButton } from "../../share/share-button";
import type { ShareDeps } from "../../share/share-deps";
import type { TaskMenuItems } from "../../task-menu/menu-items";
import type { OpenReviewPopup } from "../../task-panel/review-popup";
import {
  toCalendarDate,
  toLocalDate,
} from "../../task-panel/task-panel-fields";
import type { OpenProjectStore } from "../projects/open-project-store";
import {
  isGroupCollapsed,
  type ProjectGroupsStore,
} from "../projects/project-groups-store";
import {
  ProjectGroupPart,
  ProjectsPausedNotice,
} from "../projects/projects-view";
import { AiSummarySection } from "./ai-summary-section";
import type {
  ReviewHandling,
  ReviewPage,
  ReviewPageStore,
} from "./review-page-store";
import {
  adjacentStep,
  cardActions,
  dueForReviewList,
  type FullReviewStepId,
  firstStep,
  fullReviewStep,
  fullReviewSteps,
  isAvailable,
  type ReviewCardAction,
  type ReviewStepList,
} from "./review-steps";

import { createOpenReviewShare } from "./share-review-window";

export interface ReviewViewDeps {
  readReview: ReadReview;
  readReviewShare: ReadReviewShare;
  share: ShareDeps;
  /** The summary's "Complete review": records the moment (#101). */
  completeFullReview: CompleteFullReview;
  /** A card's "Mark reviewed" (GLOSSARY: 标记已回顾). */
  markReviewed: MarkReviewed;
  /** Whether a card offers "Mark reviewed". */
  canMarkReviewed: CanMarkReviewed;
  /** A card's "Change review interval": the review popup (#103). */
  openReviewPopup: OpenReviewPopup;
  /** A card's "Add to My Day". */
  addToMyDay: AddToMyDay;
  /** A card's "Drop" (someday). */
  dropTask: DropTask;
  /** A card's "Change due date" (overdue, #100). */
  editTask: EditTask;
  /** A card dropped on a block in a note panel links the task there (#127). */
  linkTaskInNote: LinkTaskInNote;
  /**
   * Every step's "Create task": the quick capture popup; the projects step's
   * rows fill in their project (#162).
   */
  openQuickCapture: OpenQuickCapture;
  /** The current logical day, for dates and overdue. */
  today: () => CalendarDate;
  /** Tasks may have changed: the review is read again. */
  changes: ChangeSignalSource;
  /** The cards' status menu, "open in notes" and notices. */
  taskActions: TaskActionsDeps;
  /** The task menu's registrations, for a right-click on a card. */
  menuItems: () => TaskMenuItems | undefined;
  /** The page shown and a full review's progress, in memory. */
  page: ReviewPageStore;
  /** A projects step row's "Mark reviewed" (GLOSSARY: 标记已回顾, #276). */
  markProjectReviewed: MarkProjectReviewed;
  /** Whether a projects step row offers "Mark reviewed". */
  canMarkProjectReviewed: CanMarkProjectReviewed;
  /** The project menu's registrations, for the projects step's rows (#161). */
  projectMenuItems: () => ProjectMenuItems | undefined;
  /**
   * The projects step's collapsed groups, in the plugin instance's memory
   * apart from the project list's; every group expanded by default.
   */
  projectGroups: ProjectGroupsStore;
  /**
   * The project the projects view has open: a click on a row sets it, then
   * shows the projects view.
   */
  openProject: Pick<OpenProjectStore, "set">;
  /** The summary's "AI summary" (#205): the AI's text, streamed. */
  writeAiSummary: WriteAiSummary;
  /** The summary's "Write to today's journal" (#205). */
  writeSummaryToJournal: WriteSummaryToJournal;
}

/** A step whose listed tasks or projects stay in place while it shows. */
type KeptStep = ReviewStepKey | "projects";

/** One of a card's own buttons, shown like "open in notes". */
function CardButton(props: {
  label: string;
  icon: string;
  onClick: () => void;
  dangerous?: boolean;
}) {
  const { Tooltip } = orca.components;
  return (
    <Tooltip text={props.label}>
      <button
        type="button"
        className="nextaction-task-card-button nextaction-task-card-extra"
        data-dangerous={props.dangerous || undefined}
        aria-label={props.label}
        onClick={(event) => {
          // Not a click on the card: that opens the task panel.
          event.stopPropagation();
          props.onClick();
        }}
      >
        <i className={props.icon} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

/**
 * The overdue step's "Change due date" (#100): one button like the others,
 * opening a menu of tomorrow, next Monday, a day picked and none. Picking a
 * day opens Orca's date picker beside the button.
 */
function RescheduleButton(props: {
  task: Task;
  today: CalendarDate;
  onChoose: (due: CalendarDate | null) => void;
}) {
  const { task, today, onChoose } = props;
  const { MenuText, Tooltip } = orca.components;
  const [picking, setPicking] = React.useState(false);
  // A wrapper element anchors the picker: whether Orca's components forward
  // a ref is unknown.
  const anchor = React.useRef<HTMLSpanElement>(null);
  const label = t("Change due date");
  return (
    <span ref={anchor} className="nextaction-review-reschedule">
      <ContextMenu
        menu={(close) => (
          <>
            <MenuText
              title={t("Tomorrow")}
              preIcon="ti ti-sunrise"
              onClick={() => {
                close();
                onChoose(quickDueDate("tomorrow", today));
              }}
            />
            <MenuText
              title={t("Next Monday")}
              preIcon="ti ti-calendar-week"
              onClick={() => {
                close();
                onChoose(quickDueDate("nextMonday", today));
              }}
            />
            <MenuText
              title={t("Pick a date…")}
              preIcon="ti ti-calendar"
              onClick={() => {
                close();
                setPicking(true);
              }}
            />
            <MenuText
              title={t("Clear due date")}
              preIcon="ti ti-calendar-off"
              onClick={() => {
                close();
                onChoose(null);
              }}
            />
          </>
        )}
      >
        {(open, _close, shown) => (
          <Tooltip text={label}>
            <button
              type="button"
              className="nextaction-task-card-button nextaction-task-card-extra"
              aria-label={label}
              aria-haspopup="menu"
              aria-expanded={shown}
              onClick={(event) => {
                // Not a click on the card: that opens the task panel.
                event.stopPropagation();
                open(event);
              }}
            >
              <i className="ti ti-calendar-time" aria-hidden="true" />
            </button>
          </Tooltip>
        )}
      </ContextMenu>
      {picking && (
        <DatePicker
          mode="date"
          // The picker needs a date: it starts on the task's due date.
          value={toLocalDate(task.due ?? today)}
          refElement={anchor}
          visible={true}
          onClose={() => setPicking(false)}
          onChange={(picked) => {
            setPicking(false);
            if (picked instanceof Date) onChoose(toCalendarDate(picked));
          }}
        />
      )}
    </span>
  );
}

/** What each card action does, and when a card offers it. */
function useCardActionButtons(deps: ReviewViewDeps, step?: ReviewStepKey) {
  const actions = useTaskActions(deps.taskActions);
  const markReviewed = useMarkReviewed(
    deps.markReviewed,
    deps.taskActions.notify,
  );
  const review = useReviewCardActions({
    addToMyDay: deps.addToMyDay,
    dropTask: deps.dropTask,
    changeStatus: deps.taskActions.changeStatus,
    editTask: deps.editTask,
    notify: deps.taskActions.notify,
  });
  const onHandled = (task: Task) => {
    const handling = deps.page.handling();
    if (handling && step) return () => handling.recordTask(step, task);
  };
  /** The button for the action on this task, or null when it is not offered. */
  const button = (action: ReviewCardAction, task: Task) => {
    switch (action) {
      case "markReviewed":
        return deps.canMarkReviewed(task) ? (
          <CardButton
            key={action}
            label={t("Mark reviewed")}
            icon="ti ti-checks"
            onClick={() => markReviewed(task.id, onHandled(task))}
          />
        ) : null;
      case "addToMyDay":
        return (
          <CardButton
            key={action}
            label={t("Add to My Day")}
            icon="ti ti-sun"
            onClick={() => review.addToMyDay(task.id, onHandled(task))}
          />
        );
      // A kept card that changed already offers nothing the status menu
      // would not: undo, or the status menu, changes it back.
      case "backToTodo":
        return task.status === "waiting" ? (
          <CardButton
            key={action}
            label={t("Back to todo")}
            icon="ti ti-arrow-back-up"
            onClick={() => review.backToTodo(task.id, onHandled(task))}
          />
        ) : null;
      case "activate":
        return task.status === "someday" ? (
          <CardButton
            key={action}
            label={t("Activate")}
            icon="ti ti-player-play"
            onClick={() => review.backToTodo(task.id, onHandled(task))}
          />
        ) : null;
      case "drop":
        return (
          <CardButton
            key={action}
            label={t("Drop task")}
            icon="ti ti-trash"
            dangerous
            onClick={() => review.drop(task.id, onHandled(task))}
          />
        );
      case "changeReviewInterval":
        return (
          <CardButton
            key={action}
            label={t("Change review interval")}
            icon="ti ti-calendar"
            onClick={() => deps.openReviewPopup(task, onHandled(task))}
          />
        );
      // A kept card can be rescheduled again: the user may change their mind.
      case "reschedule":
        return (
          <RescheduleButton
            key={action}
            task={task}
            today={deps.today()}
            onChoose={(due) => review.reschedule(task.id, due, onHandled(task))}
          />
        );
    }
  };
  return { actions, button };
}

/** A step's list: its cards with the step's actions, or what an empty one says. */
function StepList(props: {
  query: ViewQuery<ReadReviewResult>;
  deps: ReviewViewDeps;
  list: ReviewStepList;
  fullReview?: boolean;
}) {
  const { query, deps, list } = props;
  const state = useViewQuery(query);
  const { actions, button } = useCardActionButtons(
    deps,
    props.fullReview ? list.key : undefined,
  );
  const menuItems = deps.menuItems();
  const { selectedTaskId, selectTask } = usePanel();
  const menuPlace = React.useMemo(() => ({ selectTask }), [selectTask]);
  const today = deps.today();
  const linkTaskInNote = useLinkTaskInNote(
    deps.linkTaskInNote,
    deps.taskActions.notify,
  );

  if (state.kind === "loading") return <TaskListPlaceholder />;
  if (state.kind === "paused") return <PausedNotice />;
  if (state.kind === "failed") {
    return (
      <FailedNotice
        error={state.error}
        message={(reason) =>
          t("Could not read the review: ${reason}", { reason })
        }
        onRetry={() => query.reset()}
      />
    );
  }
  const { items } = state.data.steps[list.key];
  if (items.length === 0) {
    return (
      <ViewNotice
        icon={list.emptyIcon}
        title={list.empty()}
        hint={list.emptyHint?.()}
      />
    );
  }
  const shown = cardActions(list);
  return (
    <CardDragArea onNoteDrop={linkTaskInNote}>
      <ul className="nextaction-task-list">
        {items.map(({ task, kept, project }) => (
          <StepItem key={task.id} task={task}>
            <TaskCard
              task={task}
              today={today}
              actions={actions}
              menuItems={menuItems}
              menuPlace={menuPlace}
              onOpen={(open) => selectTask(open.id)}
              selected={task.id === selectedTaskId}
              kept={kept}
              keptStatusShown={list.keptStatusShown}
              project={project}
              buttons={shown.map((action) => button(action, task))}
            />
          </StepItem>
        ))}
      </ul>
    </CardDragArea>
  );
}

/**
 * The projects step's page (#161): the projects grouped by project status,
 * each as its project row, no filter or search. A click on the rest of a row
 * opens its project details in the projects view; the review stays on this
 * step, in memory.
 */
function ProjectsStepPage(props: {
  query: ViewQuery<ReadReviewResult>;
  deps: ReviewViewDeps;
}) {
  const { query, deps } = props;
  const state = useViewQuery(query);
  const actions = useTaskActions(deps.taskActions);
  const markReviewed = useMarkProjectReviewed(
    deps.markProjectReviewed,
    deps.taskActions.notify,
  );
  const { showView } = usePanel();
  const turned = React.useSyncExternalStore(
    deps.projectGroups.subscribe,
    deps.projectGroups.current,
  );

  if (state.kind === "loading") return <TaskListPlaceholder />;
  if (state.kind === "paused") return <PausedNotice />;
  if (state.kind === "failed") {
    return (
      <FailedNotice
        error={state.error}
        message={(reason) =>
          t("Could not read the review: ${reason}", { reason })
        }
        onRetry={() => query.reset()}
      />
    );
  }
  const read = state.data.projects;
  if (read.kind === "paused") return <ProjectsPausedNotice />;
  if (read.groups.length === 0) {
    return <ViewNotice icon="ti ti-folder" title={t("No projects")} />;
  }
  const today = deps.today();
  const menuItems = deps.projectMenuItems();
  const open = (id: ProjectId) => {
    deps.openProject.set(id);
    showView("projects");
  };
  return (
    <div className="nextaction-project-groups">
      {read.groups.map((group) => (
        <ProjectGroupPart
          key={group.status}
          group={group}
          // Every group expanded by default: the done one holds only the
          // projects with tasks not done.
          collapsed={isGroupCollapsed(turned, group.status, [])}
          onToggle={() => deps.projectGroups.toggle(group.status)}
          today={today}
          actions={actions}
          menuItems={menuItems}
          onOpen={open}
          // "Create task" on every row, the done group's too (#162); "Mark
          // reviewed" on a row that can be marked (#276). A row marked stays,
          // faded, until the step is left: the step keeps what it listed.
          action={(node) => (
            <>
              {deps.canMarkProjectReviewed(node.project) && (
                <CardButton
                  label={t("Mark reviewed")}
                  icon="ti ti-checks"
                  onClick={() => {
                    const handling = deps.page.handling();
                    markReviewed(node.project.id, () =>
                      handling?.recordProject(node.project),
                    );
                  }}
                />
              )}
              <CardButton
                label={t("Create task")}
                icon="ti ti-plus"
                onClick={() => deps.openQuickCapture(node.project.id)}
              />
            </>
          )}
        />
      ))}
    </div>
  );
}

/** A step's card list item, dragged by a press anywhere on it (#127). */
function StepItem(props: { task: Task; children: React.ReactNode }) {
  return <li {...useCardDrag(props.task)}>{props.children}</li>;
}

/** "Create task" beside a step's title: the quick capture popup. */
function CaptureButton(props: { onClick: () => void }) {
  const { Button, Tooltip } = orca.components;
  return (
    <Tooltip text={t("Create task")}>
      <Button
        variant="plain"
        className="nextaction-review-capture"
        aria-label={t("Create task")}
        onClick={() => props.onClick()}
      >
        <i className="ti ti-plus" aria-hidden="true" />
      </Button>
    </Tooltip>
  );
}

/** How long ago the last full review was completed, in logical days. */
function lastFullReviewText(last: ReadReviewResult["lastFullReview"]): string {
  if (last === null) return t("No full review completed yet");
  if (last.daysAgo <= 0) return t("Last full review: today");
  if (last.daysAgo === 1) return t("Last full review: yesterday");
  return t("Last full review: ${count} days ago", {
    count: String(last.daysAgo),
  });
}

/**
 * Look back's completions and skips (#102), above its tasks planned but not
 * done: one row each, the latest first, saying which it was and when. A
 * click on a row opens the task panel; a task can show in several rows.
 */
function LookBackHistory(props: {
  query: ViewQuery<ReadReviewResult>;
  deps: ReviewViewDeps;
}) {
  const state = useViewQuery(props.query);
  const { selectedTaskId, selectTask } = usePanel();
  // The list below says what loading or a failure looks like.
  if (state.kind !== "loaded") return null;
  const { since, entries } = state.data.steps.lookBack;
  const today = props.deps.today();
  /** A moment as its local date and time: "10/9 Fri 23:30". */
  const moment = (at: Date) =>
    `${formatDate(toCalendarDate(at), today)} ${formatClock(at)}`;
  const sinceText = t("Since ${moment}", { moment: moment(since) });
  return (
    <section className="nextaction-review-look-back">
      <div className="nextaction-review-start-status">{sinceText}</div>
      <h3 className="nextaction-review-group-title">
        {t("Completed and skipped")}
      </h3>
      {entries.length === 0 ? (
        <div className="nextaction-review-look-back-empty">
          {t("Nothing completed or skipped")}
        </div>
      ) : (
        <ul className="nextaction-review-look-back-list">
          {entries.map((entry) => {
            const skipped = entry.kind === "skip";
            const kind = skipped ? t("Skipped") : t("Done");
            const when = moment(entry.at);
            return (
              <li key={`${entry.task.id}-${entry.at.getTime()}-${entry.kind}`}>
                <button
                  type="button"
                  className="nextaction-review-look-back-entry"
                  data-kind={entry.kind}
                  aria-current={entry.task.id === selectedTaskId || undefined}
                  onClick={() => selectTask(entry.task.id)}
                >
                  <i
                    className={
                      skipped
                        ? "ti ti-player-skip-forward"
                        : "ti ti-circle-check"
                    }
                    aria-hidden="true"
                  />
                  <span className="nextaction-review-look-back-kind">
                    {kind}
                  </span>
                  <span className="nextaction-review-look-back-text">
                    {shownText(entry.task).text}
                  </span>
                  <span className="nextaction-review-look-back-when">
                    {when}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * The summary (#309): handled work, look back, what remains, and the
 * steps still unopened.
 */
function SummaryPage(props: {
  query: ViewQuery<ReadReviewResult>;
  deps: ReviewViewDeps;
  opened: readonly FullReviewStepId[];
  onOpen: (step: FullReviewStepId) => void;
  openShare: ReturnType<typeof createOpenReviewShare>;
}) {
  const handled = React.useSyncExternalStore(
    props.deps.page.handled.subscribe,
    props.deps.page.handled.current,
  );
  const aiSummary = useAiSummary({
    writeAiSummary: props.deps.writeAiSummary,
    writeSummaryToJournal: props.deps.writeSummaryToJournal,
    notify: props.deps.taskActions.notify,
  });
  const state = useViewQuery(props.query);
  const header = (
    <ViewHeader
      title={t("Summary")}
      actions={
        <>
          <CaptureButton onClick={() => props.deps.openQuickCapture()} />
          <ShareButton
            // Not while the AI summary is being written: the share would
            // freeze half of it.
            disabled={
              state.kind !== "loaded" || aiSummary.phase.kind === "streaming"
            }
            onClick={() =>
              props.openShare(props.deps.page.handled.current(), aiSummary.text)
            }
          />
        </>
      }
    />
  );
  return (
    <>
      {header}
      <SummaryContent
        {...props}
        state={state}
        handled={handled}
        aiSummary={aiSummary}
      />
    </>
  );
}

function SummaryContent(props: {
  query: ViewQuery<ReadReviewResult>;
  opened: readonly FullReviewStepId[];
  onOpen: (step: FullReviewStepId) => void;
  state: ReturnType<ViewQuery<ReadReviewResult>["current"]>;
  handled: ReturnType<ReviewPageStore["handled"]["current"]>;
  aiSummary: ReturnType<typeof useAiSummary>;
}) {
  const { Button } = orca.components;
  const { state, handled, aiSummary } = props;
  if (state.kind === "loading") return <TaskListPlaceholder />;
  if (state.kind === "paused") return <PausedNotice />;
  if (state.kind === "failed") {
    return (
      <FailedNotice
        error={state.error}
        message={(reason) =>
          t("Could not read the review: ${reason}", { reason })
        }
        onRetry={() => props.query.reset()}
      />
    );
  }
  const { steps, summary } = state.data;
  const notOpened = fullReviewSteps.filter(
    (step) =>
      step.id !== "summary" &&
      isAvailable(step) &&
      !props.opened.includes(step.id),
  );
  const days = steps.lookBack.days;
  const skips = steps.lookBack.entries.filter(
    (entry) => entry.kind === "skip",
  ).length;
  const remaining = [
    { label: t("Inbox tasks"), count: steps.inbox.total },
    { label: t("Overdue tasks"), count: steps.overdue.total },
    {
      label: t("Projects with no next action"),
      count: summary.projectsWithNoNextAction,
    },
    {
      label: t("Projects without progress"),
      count: summary.projectsWithoutProgress,
    },
  ]
    .filter(({ count }) => count > 0)
    .map(({ label, count }) =>
      t("${label} (${count})", { label, count: String(count) }),
    )
    .join(t(", "));
  return (
    <div className="nextaction-review-summary">
      <section>
        <h3 className="nextaction-review-group-title">{t("This review")}</h3>
        {handled.steps.length === 0 ? (
          <div>{t("No tasks handled in this review")}</div>
        ) : (
          <>
            <ul className="nextaction-review-summary-counts">
              {handled.steps.map(({ step, count }) => (
                <li key={step}>{reviewHandledStepText(step, count, t)}</li>
              ))}
            </ul>
            <div className="nextaction-review-summary-total">
              {t("Handled ${count} tasks in total", {
                count: String(handled.totalTasks),
              })}
            </div>
          </>
        )}
      </section>
      <section>
        <h3 className="nextaction-review-group-title">
          {t("Since last full review (${count} days)", { count: String(days) })}
        </h3>
        <div>
          {t("Completed ${completions}, skipped ${skips} recurrences", {
            completions: String(summary.completedInLookBack),
            skips: String(skips),
          })}
        </div>
      </section>
      {remaining && (
        <div className="nextaction-review-summary-remaining">
          {t("Still remaining: ${items}", { items: remaining })}
        </div>
      )}
      {notOpened.length > 0 && (
        <div className="nextaction-review-summary-unopened">
          <div>{t("Not opened in this review:")}</div>
          <ul>
            {notOpened.map((step) => (
              <li key={step.id}>
                <Button variant="plain" onClick={() => props.onOpen(step.id)}>
                  {step.label()}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <AiSummarySection summary={aiSummary} />
    </div>
  );
}

/** The start page: how many tasks are due for review, and the entries. */
function ReviewStart(props: {
  query: ViewQuery<ReadReviewResult>;
  onFullReview: () => void;
  onDueForReview: () => void;
}) {
  const { Button } = orca.components;
  const state = useViewQuery(props.query);
  const read = state.kind === "loaded" ? state.data : undefined;
  return (
    <>
      <ViewHeader title={t("Review")} />
      <div className="nextaction-review-start">
        {read && (
          <div className="nextaction-review-start-status">
            <div>{lastFullReviewText(read.lastFullReview)}</div>
            <div>
              {read.steps.dueForReview.total === 0
                ? t("No tasks due for review")
                : t("${count} tasks due for review", {
                    count: String(read.steps.dueForReview.total),
                  })}
            </div>
          </div>
        )}
        <div className="nextaction-review-entries">
          <Button variant="solid" onClick={props.onFullReview}>
            <i className="ti ti-route" aria-hidden="true" />
            {t("Start full review")}
          </Button>
          <Button variant="outline" onClick={props.onDueForReview}>
            <i className="ti ti-list-check" aria-hidden="true" />
            {t("Only tasks due for review")}
          </Button>
        </div>
      </div>
    </>
  );
}

/** The ordered review steps, with the current step number beside them. */
function StepBar(props: {
  current: FullReviewStepId;
  opened: readonly FullReviewStepId[];
  onOpen: (step: FullReviewStepId) => void;
}) {
  const { Tooltip } = orca.components;
  const currentNumber =
    fullReviewSteps.findIndex((step) => step.id === props.current) + 1;
  return (
    <div className="nextaction-review-steps">
      <ol>
        {fullReviewSteps.map((step, index) => {
          const available = isAvailable(step);
          const current = step.id === props.current;
          const opened = current || props.opened.includes(step.id);
          const name = step.label();
          return (
            <li key={step.id}>
              <Tooltip
                text={available ? name : t("Not available yet")}
                defaultPlacement="bottom"
              >
                <span>
                  <button
                    type="button"
                    className="nextaction-review-step"
                    aria-label={t("${number}. ${name} ${status}", {
                      number: String(index + 1),
                      name,
                      status: opened ? t("(opened)") : t("(not opened)"),
                    })}
                    aria-current={current ? "step" : undefined}
                    data-opened={opened || undefined}
                    disabled={!available}
                    onClick={() => props.onOpen(step.id)}
                  />
                </span>
              </Tooltip>
            </li>
          );
        })}
      </ol>
      <span className="nextaction-review-step-count">
        {currentNumber}/{fullReviewSteps.length}
      </span>
    </div>
  );
}

function ReviewStepButton(props: {
  direction: "previous" | "next";
  onClick?: () => void;
}) {
  const { Button, Tooltip } = orca.components;
  const { tier } = usePanel();
  const previous = props.direction === "previous";
  const label = previous ? t("Previous") : t("Next");
  const button = (
    <Button
      variant="outline"
      aria-label={label}
      disabled={!props.onClick}
      onClick={props.onClick}
    >
      {previous && <i className="ti ti-chevron-left" aria-hidden="true" />}
      {tier !== "narrow" && label}
      {!previous && <i className="ti ti-chevron-right" aria-hidden="true" />}
    </Button>
  );
  return tier === "narrow" ? (
    <Tooltip text={label} defaultPlacement="bottom">
      <span>{button}</span>
    </Tooltip>
  ) : (
    button
  );
}

/** Only the tasks due for review: their list and "Back". */
function DueForReviewPage(props: {
  query: ViewQuery<ReadReviewResult>;
  deps: ReviewViewDeps;
  total: number | undefined;
  onBack: () => void;
}) {
  return (
    <>
      <BackButton onClick={props.onBack} />
      <div className="nextaction-review-title">
        <ViewHeader title={t("Tasks due for review")} count={props.total} />
        <CaptureButton onClick={() => props.deps.openQuickCapture()} />
      </div>
      <StepList
        query={props.query}
        deps={props.deps}
        list={dueForReviewList()}
      />
    </>
  );
}

function BackButton(props: { onClick: () => void }) {
  const { Button } = orca.components;
  return (
    <div className="nextaction-review-back">
      <Button variant="plain" onClick={props.onClick}>
        <i className="ti ti-arrow-left" aria-hidden="true" />
        {t("Back")}
      </Button>
    </div>
  );
}

/** A full review's page: navigation and the current step. */
function FullReviewPage(props: {
  query: ViewQuery<ReadReviewResult>;
  deps: ReviewViewDeps;
  page: Extract<ReviewPage, { kind: "full" }>;
  onOpen: (step: FullReviewStepId) => void;
  onLeave: () => void;
  /** The summary's "Complete review". */
  onComplete: () => void;
  openShare: ReturnType<typeof createOpenReviewShare>;
}) {
  const { query, deps, page, onOpen } = props;
  const { Button } = orca.components;
  const state = useViewQuery(query);
  const step = fullReviewStep(page.step);
  const previous = adjacentStep(page.step, -1);
  const next = adjacentStep(page.step, 1);
  const total =
    state.kind !== "loaded"
      ? undefined
      : step.list
        ? state.data.steps[step.list.key].total
        : page.step === "projects" && state.data.projects.kind === "projects"
          ? state.data.projects.total
          : undefined;
  return (
    <>
      <BackButton onClick={props.onLeave} />
      <nav
        className="nextaction-review-navigation"
        aria-label={t("Review steps")}
      >
        <ReviewStepButton
          direction="previous"
          onClick={previous ? () => onOpen(previous.id) : undefined}
        />
        <StepBar current={page.step} opened={page.opened} onOpen={onOpen} />
        {page.step === "summary" ? (
          <Button
            variant="solid"
            disabled={state.kind !== "loaded"}
            onClick={props.onComplete}
          >
            <i className="ti ti-circle-check" aria-hidden="true" />
            {t("Complete review")}
          </Button>
        ) : (
          <ReviewStepButton
            direction="next"
            onClick={next ? () => onOpen(next.id) : undefined}
          />
        )}
      </nav>
      {page.step !== "summary" && (
        <div className="nextaction-review-title">
          <ViewHeader title={step.label()} count={total} countInEveryTier />
          <CaptureButton onClick={() => deps.openQuickCapture()} />
        </div>
      )}
      {page.step === "lookBack" && (
        <LookBackHistory query={query} deps={deps} />
      )}
      {page.step === "lookBack" && (
        <h3 className="nextaction-review-group-title">
          {t("Planned but not done")}
        </h3>
      )}
      {step.list && (
        <StepList query={query} deps={deps} list={step.list} fullReview />
      )}
      {page.step === "projects" && (
        <ProjectsStepPage query={query} deps={deps} />
      )}
      {page.step === "summary" && (
        <SummaryPage
          query={query}
          deps={deps}
          openShare={props.openShare}
          opened={page.opened}
          onOpen={onOpen}
        />
      )}
    </>
  );
}

/**
 * The review view. Its query is shared with the count in the navigation; it
 * starts when the plugin panel opens and stops when it closes, so every
 * opening starts from what the notes hold then.
 */
export function createReviewView(deps: ReviewViewDeps): PanelView {
  const openShare = createOpenReviewShare(deps);
  /**
   * The tasks listed in the step shown, each with the day it was listed
   * under for the tasks due for review: every one stays in its place,
   * whatever was done to it, until the step or the page is left (#98,
   * #99). One value serves the whole view: there is at most one plugin
   * panel.
   */
  let keeping: KeptStep | undefined;
  const keep = new Map<TaskId, CalendarDate | null>();
  /** The projects listed in the projects step while it shows (#161). */
  const keepProjects = new Set<ProjectId>();
  /**
   * The projects marked reviewed from their row in the projects step while
   * it shows: faded until the step is left, even those still in it (#276).
   */
  const reviewedProjects = new Set<ProjectId>();
  /**
   * The rows' "Mark reviewed", remembering the project. It is remembered
   * before the write, so the read the write sets off already fades it, and
   * forgotten again when the write fails.
   */
  const markProjectReviewed: MarkProjectReviewed = async (id) => {
    const remembered = keeping === "projects" && !reviewedProjects.has(id);
    if (remembered) reviewedProjects.add(id);
    try {
      await deps.markProjectReviewed(id);
    } catch (error) {
      if (remembered) {
        reviewedProjects.delete(id);
        query.reload();
      }
      throw error;
    }
  };
  /** The deps the pages get: "Mark reviewed" remembers the project. */
  const pageDeps: ReviewViewDeps = { ...deps, markProjectReviewed };
  /** What the read keeps: the step shown's tasks or projects. */
  const keepOption = (): ReviewKeep | undefined => {
    if (keeping === undefined) return undefined;
    if (keeping === "projects") {
      return {
        step: keeping,
        projects: new Set(keepProjects),
        reviewed: new Set(reviewedProjects),
      };
    }
    if (isDatedReviewStep(keeping)) {
      const tasks = new Map<TaskId, CalendarDate>();
      for (const [id, on] of keep) if (on) tasks.set(id, on);
      return { step: keeping, tasks };
    }
    return { step: keeping, tasks: new Set(keep.keys()) };
  };
  /** Remembers where each task still in the step is listed, while keeping. */
  const remember = (read: ReadReviewResult, step: KeptStep) => {
    if (step === "projects") {
      if (read.projects.kind !== "projects") return;
      for (const group of read.projects.groups) {
        for (const node of group.projects) {
          if (node.faded !== "kept") keepProjects.add(node.project.id);
        }
      }
      return;
    }
    if (isDatedReviewStep(step)) {
      for (const item of read.steps[step].items) {
        if (!item.kept) keep.set(item.task.id, item.dueOn);
      }
      return;
    }
    for (const item of read.steps[step].items) {
      if (!item.kept) keep.set(item.task.id, null);
    }
  };
  const query = createViewQuery(
    () => deps.readReview({ keep: keepOption() }),
    deps.changes,
  );
  /**
   * Set while the step just left reads again: the step opening next, in
   * the same commit, takes that read as its first instead of reading too.
   */
  let readOnLeave = false;

  /**
   * Counts what `step` lists as handled there once a read tells the task
   * was changed out of it (GLOSSARY: 本次回顾处理的任务, `handledByChange`):
   * each task as first read after the step opened, against every later
   * read. Into the full review under way when the step opened: a read that
   * ends after it was completed or given up records nothing.
   */
  function watchHandled(step: ReviewStepKey, handling: ReviewHandling) {
    const listed = new Map<TaskId, ListedInReviewStep>();
    return (read: ReadReviewResult) => {
      for (const [id, entry] of listed) {
        const now = read.tasks.get(id);
        if (!handledByChange(step, entry, now)) continue;
        handling.recordTask(step, now ?? entry.task);
        listed.delete(id);
      }
      const days = { today: read.today, startsBy: read.startsBy };
      for (const item of read.steps[step].items) {
        if (!item.kept && !listed.has(item.task.id)) {
          listed.set(item.task.id, { task: item.task, days });
        }
      }
    };
  }

  /** Tasks due for review: kept ones are not counted. */
  const useCount = () => {
    const state = useViewQuery(query);
    return state.kind === "loaded"
      ? state.data.steps.dueForReview.total
      : undefined;
  };

  /**
   * Keeps what `step` lists while it shows; leaving it (another step, the
   * page, the view) forgets it and reads again. In a full review it also
   * counts the tasks changed out of the step (`watchHandled`), from the
   * reads started after it opened, the one read on leaving it included:
   * a change made just before leaving still counts in it, even when the
   * plugin panel closes.
   */
  function useKeepWhileShown(step: KeptStep | undefined) {
    React.useEffect(() => {
      if (step === undefined) return;
      keeping = step;
      const handling = deps.page.handling();
      const observe =
        step !== "projects" && handling
          ? watchHandled(step, handling)
          : undefined;
      // What shows already, read before the step opened: kept in place,
      // but not what the step's tasks were when it opened.
      const shown = query.current();
      if (shown.kind === "loaded") remember(shown.data, step);
      const stop = query.subscribe(() => {
        const state = query.current();
        if (state.kind !== "loaded") return;
        remember(state.data, step);
        observe?.(state.data);
      });
      // Only the latest read's outcome shows: from here on, each started
      // after the step opened.
      if (observe && !readOnLeave && query.current().kind !== "loading") {
        query.reload();
      }
      return () => {
        // The read on leaving, still for this step; it keeps the query
        // going until it ends, should the panel be closing.
        const stopLeaving = observe
          ? query.subscribe(() => {
              const state = query.current();
              if (state.kind === "loading") return;
              stopLeaving?.();
              if (state.kind === "loaded") observe(state.data);
            })
          : undefined;
        stop();
        keeping = undefined;
        keep.clear();
        keepProjects.clear();
        reviewedProjects.clear();
        query.reload();
        readOnLeave = true;
        queueMicrotask(() => {
          readOnLeave = false;
        });
      };
    }, [step]);
  }

  function KeptDueForReviewPage(props: { onBack: () => void }) {
    useKeepWhileShown("dueForReview");
    const total = useCount();
    return (
      <DueForReviewPage
        query={query}
        deps={deps}
        total={total}
        onBack={props.onBack}
      />
    );
  }

  function KeptFullReviewPage(props: {
    page: Extract<ReviewPage, { kind: "full" }>;
  }) {
    const { page } = props;
    useKeepWhileShown(
      page.step === "projects"
        ? "projects"
        : fullReviewStep(page.step).list?.key,
    );
    const open = (step: FullReviewStepId) => {
      if (step === page.step) return;
      deps.page.set({
        ...page,
        step,
        opened: page.opened.includes(step)
          ? page.opened
          : [...page.opened, step],
      });
    };
    // Done: the progress is cleared and the start page shows, read again
    // so its days since the last full review start from 0.
    const complete = useCompleteFullReview(
      deps.completeFullReview,
      deps.taskActions.notify,
      React.useCallback(() => {
        deps.page.clear();
        query.reload();
      }, []),
    );
    return (
      <FullReviewPage
        query={query}
        deps={pageDeps}
        page={page}
        onOpen={open}
        onLeave={deps.page.clear}
        onComplete={complete}
        openShare={openShare}
      />
    );
  }

  function ReviewView() {
    const page = React.useSyncExternalStore(
      deps.page.subscribe,
      deps.page.current,
    );
    if (page.kind === "dueForReview") {
      return <KeptDueForReviewPage onBack={deps.page.clear} />;
    }
    if (page.kind === "full") return <KeptFullReviewPage page={page} />;
    return (
      <ReviewStart
        query={query}
        onFullReview={() => {
          const step = firstStep();
          deps.page.set({ kind: "full", step, opened: [step] });
        }}
        onDueForReview={() => deps.page.set({ kind: "dueForReview" })}
      />
    );
  }

  return {
    id: "review",
    // After the all tasks view (20).
    order: 30,
    icon: "ti ti-list-check",
    label: () => t("Review"),
    useCount,
    component: ReviewView,
  };
}
