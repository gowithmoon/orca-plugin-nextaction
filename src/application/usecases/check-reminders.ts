// Use case: check reminders (GLOSSARY: 提醒, 错过的提醒). Every reminder due
// since the last check is notified, one notice each; missed reminders and
// those on time come this one way.
import { dueReminders, nextWakeUp } from "../../domain/reminder/reminder";
import type { Clock } from "../ports/clock";
import type { ReminderCheckpointStore } from "../ports/reminder-checkpoint";
import type { ReminderNotifier } from "../ports/reminder-notifier";
import type { TaskRepository } from "../ports/task-repository";

/**
 * How far the clock may go back and still be the same clock, put right by a
 * little (#262): the checkpoint stays, so nothing is notified twice. Further
 * back, the clock it was taken by is taken to have been wrong, and checking
 * starts again from now rather than waiting for the checkpoint to come.
 */
const clockCorrectionMs = 60 * 60 * 1000;

/**
 * Notifies every reminder due after the checkpoint up to now, in order of
 * moment, records the checkpoint, and returns when reminders next need
 * checking (`null` when none is to come). Without a checkpoint it starts from
 * now and catches nothing up.
 *
 * Each reminder is notified at most once while this check lives (one load),
 * and at least once across loads: the checkpoint is written after the
 * notices, as it is discardable (ADR 0022) and failing to write it must not
 * hold a notice back; it is also kept in memory, so a write that fails does
 * not bring the same notices again (#259). The notifier does not throw, so a
 * notice that cannot be shown holds back neither the others nor the
 * checkpoint. Once `stopped` after reading, it notifies and records nothing,
 * leaving the notices to the next load (#258); nothing is awaited between
 * the notices and the write, so both are done or neither. The checkpoint
 * does not go back as the clock is put right (`clockCorrectionMs`). Errors
 * reading or writing are thrown as they are.
 */
export type CheckReminders = () => Promise<Date | null>;

export function createCheckReminders(deps: {
  repository: TaskRepository;
  clock: Clock;
  checkpoint: ReminderCheckpointStore;
  notifier: ReminderNotifier;
  /** The plugin has stopped (unloaded, or unloading). */
  stopped: () => boolean;
}): CheckReminders {
  /** Checked up to, in this load: holds even when the write failed. */
  let checkedUpTo: Date | null = null;
  return async () => {
    const now = deps.clock.now();
    // No checkpoint (lost, or never kept): nothing before now is caught up.
    const since = checkpointFor(
      later(await deps.checkpoint.read(), checkedUpTo),
      now,
    );
    // One read: done tasks are read too, and skipped by the domain.
    const tasks = await deps.repository.queryTasks({});
    if (deps.stopped()) return null;
    const text = new Map(tasks.map((task) => [task.id, task.text]));
    for (const due of dueReminders(tasks, since, now)) {
      deps.notifier.notify({
        taskId: due.taskId,
        text: text.get(due.taskId) ?? "",
      });
    }
    // Not back with the clock: what is up to `since` was notified already.
    const upTo = since.getTime() > now.getTime() ? since : now;
    checkedUpTo = upTo;
    await deps.checkpoint.write(upTo);
    return nextWakeUp(tasks, now);
  };
}

/**
 * Where checking at `now` starts from: the checkpoint; now without one, or
 * when it is later than now by more than a correction of the clock.
 */
function checkpointFor(checkpoint: Date | null, now: Date): Date {
  if (checkpoint === null) return now;
  return checkpoint.getTime() - now.getTime() > clockCorrectionMs
    ? now
    : checkpoint;
}

/** The later of two moments, either `null` for none. */
function later(a: Date | null, b: Date | null): Date | null {
  if (a === null) return b;
  if (b === null) return a;
  return a.getTime() >= b.getTime() ? a : b;
}
