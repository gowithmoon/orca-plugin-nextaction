// The write would make a dependency cycle (GLOSSARY: 循环依赖, #60), so it
// was refused: thrown by setting dependencies, by switching sequential on and
// by moving a task (#70) and by changing a task's own 所属项目 (#278).
import type { TaskGraphSnapshot } from "../../domain/blocking/task-graph";
import type { TaskId } from "../../domain/task/task";

/** A task the refusal names, with its text for the notice. */
export interface CycleTask {
  readonly id: TaskId;
  /** As the notes hold it; may be empty. */
  readonly text: string;
}

/** Task `id` with its text as `snapshot` holds it; empty when it is not there. */
export function cycleTask(snapshot: TaskGraphSnapshot, id: TaskId): CycleTask {
  const text =
    snapshot.tasks.find((item) => item.task.id === id)?.task.text ?? "";
  return { id, text };
}

/** What the refused write would have made wait for what. */
export type RefusedCycle =
  /** Depending on `targets` (in the order given) would make a cycle. */
  | { readonly kind: "dependencies"; readonly targets: readonly CycleTask[] }
  /**
   * Turning sequential on would make `waiting` (a later subtask, or a task
   * below one) wait for the earlier subtask `waitingFor`, which already waits
   * for it.
   */
  | {
      readonly kind: "sequential";
      readonly waiting: CycleTask;
      readonly waitingFor: CycleTask;
    }
  /**
   * Moving `moved` (with every task below it) would put it on a dependency
   * cycle with `cycleWith` (#70).
   */
  | {
      readonly kind: "move";
      readonly moved: CycleTask;
      readonly cycleWith: CycleTask;
    }
  /**
   * Changing `task`'s own 所属项目 would put it (or a task below it) on a
   * dependency cycle with `cycleWith`, through a sequential project's order
   * (#278, ADR 0030).
   */
  | {
      readonly kind: "project";
      readonly task: CycleTask;
      readonly cycleWith: CycleTask;
    };

/** Nothing was written; `ui` tells the user why. */
export class DependencyCycleError extends Error {
  override name = "DependencyCycleError";

  constructor(readonly cycle: RefusedCycle) {
    super("The change would make a dependency cycle");
  }
}
