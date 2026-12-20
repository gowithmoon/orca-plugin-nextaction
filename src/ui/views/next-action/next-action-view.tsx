// The next action view (GLOSSARY: 下一步行动视图, #53): the tasks that can be
// done now, highest score first, as task cards with their actions and their
// parent task's text, filtered from a button by the title (#55). First in
// the navigation, so the plugin panel opens on it. It reads when the plugin
// panel opens and again on every task change signal (ADR 0007). Verified by
// hand in Orca (docs/ARCHITECTURE.md §5). A card dragged onto a block in a
// note panel links the task there (#127).
import * as React from "react";
import type { LinkTaskInNote } from "../../../application/usecases/link-task-in-note";
import type { ReadCandidates } from "../../../application/usecases/read-candidates";
import type {
  NextActionItem,
  NextActionsRead,
  ReadNextActions,
} from "../../../application/usecases/read-next-actions";
import type { ReadNextActionsShare } from "../../../application/usecases/read-next-actions-share";
import type { WriteShareToJournal } from "../../../application/usecases/write-share-to-journal";
import type { CalendarDate, Task, TaskId } from "../../../domain/task/task";
import { filterChoosesAny } from "../../../domain/task/task-filter";
import type { ChangeSignalSource } from "../../../shared/change-signal";
import { t } from "../../../shared/l10n/l10n";
import { TaskListPlaceholder } from "../../components/loading-placeholder";
import type { MemoryStore } from "../../components/memory-store";
import { TaskCard } from "../../components/task-card";
import { ViewHeader } from "../../components/view-header";
import {
  FailedNotice,
  PausedNotice,
  ViewNotice,
} from "../../components/view-notice";
import { CardDragArea, useCardDrag } from "../../drag/card-drag";
import { useCandidates } from "../../hooks/use-candidates";
import { useLinkTaskInNote } from "../../hooks/use-link-task-in-note";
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
import type { ShareCardTheme } from "../../share/share-card";
import type { TaskMenuItems } from "../../task-menu/menu-items";
import { NextActionFilterButton } from "./next-action-filter-button";
import type { NextActionFilterStore } from "./next-action-filter-store";
import { ShareNextActionsWindow } from "./share-next-actions-window";

export interface NextActionViewDeps {
  readNextActions: ReadNextActions;
  readNextActionsShare: ReadNextActionsShare;
  shareCardTheme: MemoryStore<ShareCardTheme>;
  writeShareToJournal: WriteShareToJournal;
  openShareWindow: (node: React.ReactNode) => void;
  /** A card dropped on a block in a note panel links the task there (#127). */
  linkTaskInNote: LinkTaskInNote;
  /** The current logical day, for dates and overdue. */
  today: () => CalendarDate;
  /** Tasks may have changed: the next actions are read again. */
  changes: ChangeSignalSource;
  /** The cards' status menu and "open in notes". */
  taskActions: TaskActionsDeps;
  /** The task menu's registrations, for a right-click on a card. */
  menuItems: () => TaskMenuItems | undefined;
  /** The filter's contexts and tags to offer (#55, #224). */
  readCandidates: ReadCandidates;
  /** The filter, kept in the plugin instance's memory (#55). */
  filter: NextActionFilterStore;
}

/**
 * What the list shows of a read: the next actions the filter lets through,
 * plus the selected task if it has left them, in its place. A task kept for
 * an earlier selection is no longer shown once the selection moves on.
 */
function shownItems(
  read: NextActionsRead,
  selected: TaskId | undefined,
): NextActionItem[] {
  return read.items.filter((item) => !item.kept || item.task.id === selected);
}

function NextActionContent(props: {
  query: ViewQuery<NextActionsRead>;
  today: CalendarDate;
  deps: NextActionViewDeps;
  /** A filter is set: an empty list says so and offers to clear it. */
  filtered: boolean;
  onClearFilter: () => void;
}) {
  const { query, today, deps, filtered } = props;
  const state = useViewQuery(query);
  const actions = useTaskActions(deps.taskActions);
  const menuItems = deps.menuItems();
  const { selectedTaskId, selectTask } = usePanel();
  const menuPlace = React.useMemo(() => ({ selectTask }), [selectTask]);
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
          t("Could not read the next actions: ${reason}", { reason })
        }
        onRetry={() => query.reset()}
      />
    );
  }
  const items = shownItems(state.data, selectedTaskId);
  if (items.length === 0 && filtered && state.data.total > 0) {
    const { Button } = orca.components;
    return (
      <ViewNotice
        icon="ti ti-filter-off"
        title={t("No tasks match the filter")}
        action={
          <Button variant="outline" onClick={props.onClearFilter}>
            {t("Clear filter")}
          </Button>
        }
      />
    );
  }
  if (items.length === 0) {
    return (
      <ViewNotice
        icon="ti ti-player-play"
        title={t("Nothing to do right now")}
        hint={t(
          "Shows unblocked to-do and in-progress tasks whose start day has come.",
        )}
      />
    );
  }
  return (
    <CardDragArea onNoteDrop={linkTaskInNote}>
      <ul className="nextaction-task-list">
        {items.map(({ task, kept, parentText, project }) => (
          <NextActionItemRow key={task.id} task={task}>
            <TaskCard
              task={task}
              today={today}
              actions={actions}
              menuItems={menuItems}
              menuPlace={menuPlace}
              onOpen={(open) => selectTask(open.id)}
              selected={task.id === selectedTaskId}
              kept={kept}
              // Only faded: a task leaves for many reasons besides its status
              // (a filter, something blocking it), so "Changed to" would
              // often mislead (#53, confirmed 2026-10-10).
              keptStatusShown={false}
              parentText={parentText}
              project={project}
            />
          </NextActionItemRow>
        ))}
      </ul>
    </CardDragArea>
  );
}

/** A card's list item, dragged by a press anywhere on it (#127). */
function NextActionItemRow(props: { task: Task; children: React.ReactNode }) {
  return <li {...useCardDrag(props.task)}>{props.children}</li>;
}

/**
 * The next action view. Its query is shared with the count in the
 * navigation; it starts when the plugin panel opens and stops when it
 * closes, so every opening starts from what the notes hold then.
 */
export function createNextActionView(deps: NextActionViewDeps): PanelView {
  /**
   * The selected task, kept by every read while it is selected. One value
   * serves the whole view: there is at most one plugin panel.
   */
  let selected: TaskId | undefined;
  const query = createViewQuery(
    () =>
      deps.readNextActions({ keep: selected, filter: deps.filter.current() }),
    deps.changes,
  );
  // A new filter reads again; both live as long as the plugin instance.
  deps.filter.subscribe(() => query.reload());

  /**
   * How many next actions there are, whatever the filter (the navigation's
   * number); a selected task that left is not counted.
   */
  const useCount = () => {
    const state = useViewQuery(query);
    return state.kind === "loaded" ? state.data.total : undefined;
  };

  function NextActionView() {
    const { Button, Tooltip } = orca.components;
    const total = useCount();
    const state = useViewQuery(query);
    const filter = React.useSyncExternalStore(
      deps.filter.subscribe,
      deps.filter.current,
    );
    const filtering = filterChoosesAny(filter);
    const candidates = useCandidates(
      deps.readCandidates,
      deps.changes,
      deps.taskActions.notify,
    );
    // The header counts what the filter lets through; unfiltered, the total.
    const count =
      state.kind !== "loaded"
        ? undefined
        : filtering
          ? state.data.items.filter((item) => !item.kept).length
          : total;
    const { selectedTaskId } = usePanel();
    // Before any read the selection may cause: effects run before the
    // change signal's debounced read.
    React.useEffect(() => {
      selected = selectedTaskId;
      return () => {
        selected = undefined;
      };
    }, [selectedTaskId]);
    return (
      <>
        <ViewHeader
          title={t("Next actions")}
          count={count}
          // The navigation shows the total; a filtered count shows here in
          // every tier, or it would show nowhere outside the narrow one.
          countInEveryTier={filtering}
          actions={
            <>
              <NextActionFilterButton
                filter={filter}
                candidates={candidates}
                onChange={deps.filter.set}
                onClear={deps.filter.clear}
              />
              <Tooltip text={t("Share")}>
                <Button
                  variant="plain"
                  aria-label={t("Share")}
                  onClick={() =>
                    deps.openShareWindow(
                      <ShareNextActionsWindow
                        filter={filter}
                        readNextActionsShare={deps.readNextActionsShare}
                        shareCardTheme={deps.shareCardTheme}
                        writeShareToJournal={deps.writeShareToJournal}
                        notify={deps.taskActions.notify}
                        onClose={() => deps.openShareWindow(null)}
                      />,
                    )
                  }
                >
                  <i className="ti ti-share" aria-hidden="true" />
                </Button>
              </Tooltip>
            </>
          }
        />
        <NextActionContent
          query={query}
          today={deps.today()}
          deps={deps}
          filtered={filtering}
          onClearFilter={deps.filter.clear}
        />
      </>
    );
  }

  return {
    id: "next-action",
    // Before the inbox (10): first in the navigation, and the view the
    // plugin panel opens on.
    order: 5,
    icon: "ti ti-player-play",
    label: () => t("Next actions"),
    useCount,
    component: NextActionView,
  };
}
