// Writes to one task that read it first run one after another (#267):
// completing, skipping, advancing, setting the rule and deleting completion
// entries each read the task or its completion history and write what follows
// from it. Two of them on the same task at once (two quick clicks) would each
// write from what it read before the other wrote: a completion lost, or two
// recorded for one advance. Queued per repository, since the use cases are
// created in several features over the one repository; tasks do not wait for
// each other.
import type { TaskId } from "../../domain/task/task";
import type { TaskRepository } from "../ports/task-repository";

/** Per repository, per task: settles once the last write queued is done. */
const queues = new WeakMap<TaskRepository, Map<TaskId, Promise<void>>>();

/**
 * Runs `run` once every write queued before it on task `id` of `repository`
 * is done, failed or not. Its result or error is passed on.
 */
export function oneAtATime<T>(
  repository: TaskRepository,
  id: TaskId,
  run: () => Promise<T>,
): Promise<T> {
  let tails = queues.get(repository);
  if (!tails) {
    tails = new Map();
    queues.set(repository, tails);
  }
  const result = (tails.get(id) ?? Promise.resolve()).then(run);
  const tail = result.then(
    () => undefined,
    () => undefined,
  );
  tails.set(id, tail);
  // Nothing left queued on the task: forget it.
  void tail.then(() => {
    if (tails.get(id) === tail) tails.delete(id);
  });
  return result;
}
