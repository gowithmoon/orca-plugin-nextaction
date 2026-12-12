// Discarding a task's recurrence rule, review plan or reminders that this
// plugin cannot read, at the user's request in their popup (#106), or a
// project's review plan (#274). Once discarded, the task or project is read
// again so the popup shows it afresh, with the empty value to edit. Verified
// by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type { DiscardableData } from "../../application/ports/task-repository";
import type { DiscardUnreadable } from "../../application/usecases/discard-unreadable";
import type { ReadTask } from "../../application/usecases/read-task";
import type { Task, TaskId } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { type Notify, notifyActionFailure } from "../notify";

export interface DiscardUnreadableDeps {
  discardUnreadable: DiscardUnreadable;
  readTask: ReadTask;
  notify: Notify;
}

/**
 * Discards task `id`'s `data`, then hands `onDiscarded` the task read again,
 * `null` when the block is no longer a task. A failure is told to the user;
 * never throws. `busy` while it is under way.
 */
export function useDiscardUnreadable(
  deps: DiscardUnreadableDeps,
  id: TaskId,
  data: DiscardableData,
  onDiscarded: (task: Task | null) => void,
): { discard: () => void; busy: boolean } {
  const run = React.useCallback(async () => {
    await deps.discardUnreadable(id, data);
    return deps.readTask(id);
  }, [deps, id, data]);
  return useDiscard(run, deps.notify, onDiscarded);
}

/**
 * Runs `discardAndRead` (discarding unreadable data, then reading what it
 * belonged to again, `null` when it is gone) and hands `onDiscarded` what it
 * read: for a task's data, or a project's review plan (#274). A failure is
 * told to the user; never throws. `busy` while it is under way.
 */
export function useDiscard<S>(
  discardAndRead: () => Promise<S | null>,
  notify: Notify,
  onDiscarded: (read: S | null) => void,
): { discard: () => void; busy: boolean } {
  const [busy, setBusy] = React.useState(false);
  const discard = React.useCallback(() => {
    if (busy) return;
    setBusy(true);
    void (async () => {
      try {
        onDiscarded(await discardAndRead());
      } catch (error) {
        notifyActionFailure(notify, error, (reason) =>
          t("Could not discard: ${reason}", { reason }),
        );
        setBusy(false);
      }
    })();
  }, [busy, discardAndRead, notify, onDiscarded]);
  return { discard, busy };
}
