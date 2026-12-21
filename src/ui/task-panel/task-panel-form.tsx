// The task panel's form (GLOSSARY: 任务属性面板, #35 "任务属性面板"): shows and
// edits one task's properties. It gets a task ID, reads the task itself and
// calls the use cases; it does not know whether it sits in a popup or a side
// pane. Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type {
  Candidates,
  CompletionHistoryRead,
} from "../../application/ports/task-repository";
import type { AddNewBlockRefTarget } from "../../application/usecases/add-new-block-ref-target";
import type { DropTask } from "../../application/usecases/drop-task";
import type { EditTask } from "../../application/usecases/edit-task";
import type {
  CanMarkReviewed,
  MarkReviewed,
} from "../../application/usecases/mark-reviewed";
import type { ReadBlockRefCandidates } from "../../application/usecases/read-block-ref-candidates";
import type { ReadCandidates } from "../../application/usecases/read-candidates";
import type {
  ReadTaskForPanel,
  TaskCustomProperty,
} from "../../application/usecases/read-task";
import type { ReadTaskPanelRelations } from "../../application/usecases/read-task-panel-relations";
import type { RepairNotAdvanced } from "../../application/usecases/repair-not-advanced";
import type { SetCustomProperty } from "../../application/usecases/set-custom-property";
import type { SetDependencies } from "../../application/usecases/set-dependencies";
import type { SetDependencyMode } from "../../application/usecases/set-dependency-mode";
import type { SetProjectOfTask } from "../../application/usecases/set-project-of-task";
import type { SetSequential } from "../../application/usecases/set-sequential";
import { isNotAdvanced } from "../../domain/recurrence/recurrence";
import { isOverdue } from "../../domain/task/overdue";
import type { CalendarDate, Task, TaskId } from "../../domain/task/task";
import type { ChangeSignalSource } from "../../shared/change-signal";
import { t } from "../../shared/l10n/l10n";
import { effortName } from "../../shared/l10n/rating-name";
import {
  formatContext,
  formatTag,
  importanceName,
  shownText,
  urgencyName,
} from "../components/format";
import { TaskPlaceholder } from "../components/loading-placeholder";
import { StatusIcon } from "../components/status-icon";
import { markedStatus } from "../components/status-menu";
import { FailedNotice, PausedNotice } from "../components/view-notice";
import { useCandidates } from "../hooks/use-candidates";
import { useLiveTask } from "../hooks/use-live-task";
import { useNow } from "../hooks/use-now";
import {
  type TaskActionsDeps,
  useTaskActions,
} from "../hooks/use-task-actions";
import { useTaskPanelActions } from "../hooks/use-task-panel-actions";
import { useTaskPanelRelations } from "../hooks/use-task-panel-relations";
import { ShareButton } from "../share/share-button";
import { ChoicesField } from "./choices-field";
import { CompletionHistoryField } from "./completion-history-field";
import type { OpenCompletionHistoryPopup } from "./completion-history-popup";
import {
  type BlockRefsDeps,
  CustomPropertiesField,
} from "./custom-properties-field";
import { DependenciesField } from "./dependencies-field";
import { NotNextActionReasonsField } from "./not-next-action-reasons-field";
import { ProjectOfTaskField } from "./project-of-task-field";
import type { OpenRecurrencePopup } from "./recurrence-popup";
import { ReminderField } from "./reminder-field";
import type { OpenReminderPopup } from "./reminder-popup";
import { ReviewField } from "./review-field";
import type { OpenReviewPopup } from "./review-popup";
import {
  DateField,
  DependencyDelayField,
  DependencyModeField,
  Field,
  NotAdvancedNotice,
  NoteField,
  RatingField,
  RecurrenceField,
  SequentialField,
  StatusField,
} from "./task-panel-fields";
import { WaitersField } from "./waiters-field";

export interface TaskPanelFormDeps {
  /** The task with its custom properties (#113). */
  readTaskForPanel: ReadTaskForPanel;
  /** Writes one custom property (#113). */
  setCustomProperty: SetCustomProperty;
  /** Adds a new page to a block reference custom property. */
  addNewBlockRefTarget: AddNewBlockRefTarget;
  /** Blocks offered to a block reference custom property (#115). */
  readBlockRefCandidates: ReadBlockRefCandidates;
  editTask: EditTask;
  dropTask: DropTask;
  /** Values offered for contexts. */
  readCandidates: ReadCandidates;
  /**
   * In one read: why the task is not a next action (#78), the tasks offered
   * as dependencies (#57), the tasks it blocks (#208), its 所属项目 and the
   * projects offered for it (#146).
   */
  readTaskPanelRelations: ReadTaskPanelRelations;
  /** Switches sequential on or off (#59). */
  setSequential: SetSequential;
  /** Replaces the task's dependencies (#57). */
  setDependencies: SetDependencies;
  /** Chooses how the task's dependencies are met (#58). */
  setDependencyMode: SetDependencyMode;
  /** Sets, changes or clears the task's own 所属项目 (#146). */
  setProjectOfTask: SetProjectOfTask;
  /** Opens the recurrence rule popup for the task (#95). */
  openRecurrencePopup: OpenRecurrencePopup;
  /** Advances a recurring task not advanced (GLOSSARY: 未自动重复, #93). */
  repairNotAdvanced: RepairNotAdvanced;
  /** Opens the review popup for the task (#103). */
  openReviewPopup: OpenReviewPopup;
  /** Opens the reminder popup for the task (#107). */
  openReminderPopup: OpenReminderPopup;
  /** Opens the completion history popup for the task (#209). */
  openCompletionHistoryPopup: OpenCompletionHistoryPopup;
  openTaskShare: (taskId: TaskId) => void;
  /** The current time, for which reminders are still to come. */
  now: () => Date;
  /** Marks the task reviewed (GLOSSARY: 标记已回顾, #103). */
  markReviewed: MarkReviewed;
  /** Whether "Mark reviewed" shows for the task. */
  canMarkReviewed: CanMarkReviewed;
  /** Status change, "open in notes" and notices, shared with the task card (#39). */
  actions: TaskActionsDeps;
  /** Tasks may have changed: the task is read again. */
  changes: ChangeSignalSource;
  /** The current logical day, for dates and overdue. */
  today: () => CalendarDate;
  /**
   * The plugin is unloading: the form unmounting now writes nothing, as
   * what writes is being released.
   */
  unloading: () => boolean;
}

export interface TaskPanelFormProps {
  deps: TaskPanelFormDeps;
  /** May be a mirror's ID; the task read is the source's. */
  taskId: TaskId;
  /** The task went away (dropped here or elsewhere) or the user closed it. */
  onClose: () => void;
  /** After "Open in notes" (e.g. a popup closes, as it would cover the block). */
  onOpenedInNotes?: () => void;
  /**
   * The user picked another task from inside the form (a task named in the
   * reasons it is not a next action, #54, #78): the task panel switches to
   * it.
   */
  onSelectTask: (taskId: TaskId) => void;
}

function Header(props: {
  task: Task | undefined;
  titleId: string;
  onOpenInNotes: (() => void) | undefined;
  onShare: (taskId: TaskId) => void;
  onClose: () => void;
}) {
  const { Button, Tooltip } = orca.components;
  const { task } = props;
  const title = task && shownText(task);
  return (
    <header className="nextaction-task-panel-header">
      {task && <StatusIcon status={task.status} />}
      <div
        className="nextaction-task-panel-title"
        id={props.titleId}
        data-empty={title?.empty || undefined}
      >
        {title ? title.text : t("Task panel")}
      </div>
      <div className="nextaction-task-panel-header-actions">
        {props.onOpenInNotes && (
          <Tooltip text={t("Open in notes")}>
            <Button
              variant="plain"
              aria-label={t("Open in notes")}
              onClick={props.onOpenInNotes}
            >
              <i className="ti ti-external-link" aria-hidden="true" />
            </Button>
          </Tooltip>
        )}
        {task && <ShareButton onClick={() => props.onShare(task.id)} />}
        <Tooltip text={t("Close")}>
          <Button
            variant="plain"
            aria-label={t("Close")}
            onClick={props.onClose}
          >
            <i className="ti ti-x" aria-hidden="true" />
          </Button>
        </Tooltip>
      </div>
    </header>
  );
}

function Fields(props: {
  task: Task;
  /** In Orca's order; shown after the built-in fields (#113). */
  customProperties: readonly TaskCustomProperty[];
  /** The completion history row's, last (#209). */
  completionHistory: CompletionHistoryRead;
  today: CalendarDate;
  idPrefix: string;
  actions: ReturnType<typeof useTaskPanelActions>;
  /** Whether a note typed but not saved is still written on leaving. */
  saveOnLeave: () => boolean;
  candidates: Candidates;
  /** Read only, after the status: only shown while the task is not a next action. */
  notNextActionReasons: React.ReactNode;
  /** The dependencies list and search to add (#57). */
  dependencies: React.ReactNode;
  /** The 所属项目 field (#146). */
  projectOfTask: React.ReactNode;
  /** Read only, after the custom properties: only shown with waiters (#208). */
  waiters: React.ReactNode;
  /** For block reference custom properties (#115). */
  blockRefs: BlockRefsDeps;
  /** Opens the recurrence rule popup (#95). */
  onOpenRecurrence: () => void;
  /** Opens the review popup (#103). */
  onOpenReview: () => void;
  /** Opens the reminder popup (#107). */
  onOpenReminders: () => void;
  /** Opens the completion history popup (#209). */
  onOpenCompletionHistory: () => void;
  /** The current time, for the reminder row. */
  now: Date;
  /** Whether "Mark reviewed" shows (#103). */
  canMarkReviewed: boolean;
}) {
  const { task, today, idPrefix, actions } = props;
  const id = (field: string) => `${idPrefix}-${field}`;
  const saveNote = React.useCallback(
    (note: string | null) => actions.edit({ note }),
    [actions],
  );
  return (
    <div className="nextaction-task-fields">
      <Field label={t("Status")} labelId={id("status")}>
        <StatusField
          labelId={id("status")}
          status={markedStatus(task)}
          onChange={(status) => void actions.changeStatus(status)}
        />
      </Field>
      {isNotAdvanced(task) && (
        <NotAdvancedNotice onAdvance={() => void actions.repairNotAdvanced()} />
      )}
      {props.notNextActionReasons}
      <Field label={t("Importance")} labelId={id("importance")}>
        <RatingField
          labelId={id("importance")}
          value={task.importance}
          name={importanceName}
          onChange={(importance) => void actions.edit({ importance })}
        />
      </Field>
      <Field label={t("Urgency")} labelId={id("urgency")}>
        <RatingField
          labelId={id("urgency")}
          value={task.urgency}
          name={urgencyName}
          onChange={(urgency) => void actions.edit({ urgency })}
        />
      </Field>
      <Field label={t("Effort")} labelId={id("effort")}>
        <RatingField
          labelId={id("effort")}
          value={task.effort}
          name={(level) => effortName(level, t)}
          onChange={(effort) => void actions.edit({ effort })}
        />
      </Field>
      <Field label={t("Start")} labelId={id("start")}>
        <DateField
          labelId={id("start")}
          value={task.start}
          today={today}
          onChange={(start) => void actions.edit({ start })}
        />
      </Field>
      <Field label={t("Due")} labelId={id("due")}>
        <DateField
          labelId={id("due")}
          value={task.due}
          today={today}
          overdue={isOverdue(task, today)}
          onChange={(due) => void actions.edit({ due })}
        />
      </Field>
      <Field label={t("Repeat")} labelId={id("recurrence")}>
        <RecurrenceField
          labelId={id("recurrence")}
          recurrence={task.recurrence}
          onOpen={props.onOpenRecurrence}
        />
      </Field>
      <Field label={t("Reminders")} labelId={id("reminders")}>
        <ReminderField
          labelId={id("reminders")}
          reminders={task.reminders}
          now={props.now}
          today={today}
          onOpen={props.onOpenReminders}
        />
      </Field>
      <Field label={t("Review")} labelId={id("review")}>
        <ReviewField
          labelId={id("review")}
          review={task.review}
          today={today}
          canMark={props.canMarkReviewed}
          onOpen={props.onOpenReview}
          onMark={() => void actions.markReviewed()}
        />
      </Field>
      <Field label={t("Context")} labelId={id("contexts")}>
        <ChoicesField
          labelId={id("contexts")}
          values={task.contexts}
          candidates={props.candidates.contexts}
          display={formatContext}
          placeholder={t("No context")}
          onChange={(contexts) => void actions.edit({ contexts })}
        />
      </Field>
      {/* Read only (ADR 0028): tags are put on and taken off in Orca, so
          the row shows only with tags (#252). */}
      {task.tags.length > 0 && (
        <Field label={t("Tag")} labelId={id("tags")}>
          <ul className="nextaction-task-tags" aria-labelledby={id("tags")}>
            {task.tags.map((tag) => (
              <li
                key={tag}
                className="nextaction-property-chip nextaction-property-tag"
              >
                {formatTag(tag)}
              </li>
            ))}
          </ul>
        </Field>
      )}
      <Field label={t("Note")} labelId={id("note")}>
        <NoteField
          labelId={id("note")}
          note={task.note}
          onSave={saveNote}
          saveOnLeave={props.saveOnLeave}
        />
      </Field>
      {/* Always shown, whether or not the task has subtasks (#59). */}
      <Field
        label={t("Sequential")}
        labelId={id("sequential")}
        hint={t("Subtasks one at a time, in note order")}
      >
        <SequentialField
          labelId={id("sequential")}
          on={task.sequential}
          onChange={(sequential) => void actions.setSequential(sequential)}
        />
      </Field>
      <Field label={t("Dependencies")} labelId={id("dependencies")}>
        {props.dependencies}
      </Field>
      {/* Only with two dependencies or more, stale ones included (#58). */}
      {task.dependencies.length >= 2 && (
        <Field label={t("Dependency mode")} labelId={id("dependency-mode")}>
          <DependencyModeField
            labelId={id("dependency-mode")}
            mode={task.dependencyMode}
            onChange={(mode) => actions.setDependencyMode(mode)}
          />
        </Field>
      )}
      {/* Only with dependencies, stale ones included (#77). */}
      {task.dependencies.length >= 1 && (
        <Field
          label={t("Dependency delay")}
          labelId={id("dependency-delay")}
          hint={t("Days to wait after the dependencies are met")}
        >
          <DependencyDelayField
            labelId={id("dependency-delay")}
            days={task.dependencyDelay}
            onSave={(dependencyDelay) => void actions.edit({ dependencyDelay })}
          />
        </Field>
      )}
      <Field label={t("Project")} labelId={id("project")}>
        {props.projectOfTask}
      </Field>
      <CustomPropertiesField
        idPrefix={idPrefix}
        properties={props.customProperties}
        today={today}
        now={props.now}
        saveOnLeave={props.saveOnLeave}
        onChange={actions.setCustomProperty}
        blockRefs={props.blockRefs}
      />
      {/* What is read, not set, in a group of its own after the properties;
          hidden by CSS when both rows are. */}
      <div className="nextaction-task-panel-records">
        {props.waiters}
        {/* Only with an entry, or one this plugin cannot read (#209). */}
        <CompletionHistoryField
          labelId={id("completion-history")}
          completionHistory={props.completionHistory}
          today={today}
          onOpen={props.onOpenCompletionHistory}
        />
      </div>
    </div>
  );
}

export function TaskPanelForm(props: TaskPanelFormProps) {
  const { deps, taskId, onClose } = props;
  const { Button, Tooltip } = orca.components;
  const idPrefix = React.useId();
  const { state, reload } = useLiveTask(
    deps.readTaskForPanel,
    taskId,
    deps.changes,
  );
  const actions = useTaskPanelActions(deps, taskId, reload);
  // Read again once a minute, so a reminder passing shows as passed.
  const now = useNow(deps.now);
  const taskActions = useTaskActions(deps.actions);
  const { notify } = deps.actions;
  const candidates = useCandidates(deps.readCandidates, deps.changes, notify);
  // Shown once the task is (the form needs its ID); `null` until read.
  const relations = useTaskPanelRelations(
    deps.readTaskPanelRelations,
    taskId,
    deps.changes,
    notify,
  );
  /** Set once the task is going away, so nothing more is written or told. */
  const leaving = React.useRef(false);
  // Leaving writes the note unless the task went away or the plugin is
  // unloading (what writes is being released then).
  const { unloading } = deps;
  const saveOnLeave = React.useCallback(
    () => !leaving.current && !unloading(),
    [unloading],
  );

  // Dropped, deleted or untagged (here or elsewhere): tell the user, then close.
  React.useEffect(() => {
    if (state.kind !== "gone" || leaving.current) return;
    leaving.current = true;
    deps.actions.notify("warn", t("This block is no longer a task"));
    onClose();
  }, [state.kind, deps.actions, onClose]);

  const drop = async () => {
    leaving.current = true;
    if (await actions.drop()) onClose();
    else leaving.current = false;
  };

  const task = state.kind === "loaded" ? state.task : undefined;
  let body: React.ReactNode;
  if (state.kind === "loaded") {
    body = (
      <Fields
        task={state.task}
        customProperties={state.customProperties}
        completionHistory={state.completionHistory}
        today={deps.today()}
        idPrefix={idPrefix}
        actions={actions}
        saveOnLeave={saveOnLeave}
        candidates={candidates}
        onOpenRecurrence={() => deps.openRecurrencePopup(state.task)}
        onOpenReview={() => deps.openReviewPopup(state.task)}
        onOpenReminders={() => deps.openReminderPopup(state.task)}
        onOpenCompletionHistory={() => deps.openCompletionHistoryPopup(state)}
        now={now}
        canMarkReviewed={deps.canMarkReviewed(state.task)}
        blockRefs={{
          readBlockRefCandidates: deps.readBlockRefCandidates,
          addNew: actions.addNewBlockRefTarget,
          notify,
          onOpen: (blockId) => {
            // Failures are told by the shared action (#39).
            taskActions.openBlockInNotes(blockId);
            props.onOpenedInNotes?.();
          },
        }}
        notNextActionReasons={
          // Only a task to do or in progress gets reasons (#78); the use
          // case returns none for the rest, so the row stays hidden.
          relations && (
            <NotNextActionReasonsField
              read={relations.reasons}
              taskId={state.task.id}
              labelId={`${idPrefix}-not-next-action`}
              today={deps.today()}
              onSelectTask={props.onSelectTask}
              onOpenProject={(projectId) => {
                // Failures are told by the shared action (#39).
                taskActions.openBlockInNotes(projectId);
                props.onOpenedInNotes?.();
              }}
            />
          )
        }
        dependencies={
          <DependenciesField
            labelId={`${idPrefix}-dependencies`}
            dependencies={state.task.dependencies}
            shown={relations?.reasons.dependencies ?? []}
            candidates={relations?.dependencyCandidates ?? []}
            notify={notify}
            onChange={(dependencies) =>
              void actions.setDependencies(dependencies)
            }
            onSelectTask={props.onSelectTask}
          />
        }
        projectOfTask={
          relations && (
            <ProjectOfTaskField
              labelId={`${idPrefix}-project`}
              read={relations.projectOfTask}
              candidates={relations.projectCandidates}
              onChange={(project) => void actions.setProjectOfTask(project)}
              onOpenProject={(projectId) => {
                // Failures are told by the shared action (#39).
                taskActions.openBlockInNotes(projectId);
                props.onOpenedInNotes?.();
              }}
            />
          )
        }
        waiters={
          relations && (
            <WaitersField
              waiters={relations.waiters}
              labelId={`${idPrefix}-waiters`}
              onSelectTask={props.onSelectTask}
            />
          )
        }
      />
    );
  } else if (state.kind === "paused") {
    body = <PausedNotice />;
  } else if (state.kind === "failed") {
    body = (
      <FailedNotice
        error={state.error}
        message={(reason) =>
          t("Could not read the task: ${reason}", { reason })
        }
        onRetry={reload}
      />
    );
  } else {
    body = <TaskPlaceholder />;
  }

  return (
    <section
      className="nextaction-task-panel"
      aria-labelledby={`${idPrefix}-title`}
    >
      <Header
        task={task}
        titleId={`${idPrefix}-title`}
        onOpenInNotes={
          task &&
          (() => {
            // Failures are told by the shared action (#39).
            taskActions.openInNotes(task);
            props.onOpenedInNotes?.();
          })
        }
        onShare={props.deps.openTaskShare}
        onClose={onClose}
      />
      <div className="nextaction-task-panel-body">{body}</div>
      {task && (
        <footer className="nextaction-task-panel-footer">
          {/* An icon, grey until pointed at; one click drops, undoable in Orca. */}
          <Tooltip text={t("Drop this task")}>
            <Button
              variant="plain"
              className="nextaction-task-drop"
              aria-label={t("Drop this task")}
              onClick={() => void drop()}
            >
              <i className="ti ti-trash" aria-hidden="true" />
            </Button>
          </Tooltip>
        </footer>
      )}
    </section>
  );
}
