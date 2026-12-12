// Use case: switch a project's sequential setting on or off from the project
// panel (GLOSSARY: 顺序执行, ADR 0030). Switching it on is refused when it
// would make a dependency cycle, as a task's is (`SetSequential`).
import { projectSequentialCycle } from "../../domain/blocking/dependency-cycles";
import type { ProjectId } from "../../domain/project/project";
import type { TaskRepository } from "../ports/task-repository";
import { cycleTask, DependencyCycleError } from "./dependency-cycle-error";

/**
 * Writes sequential on or off for project `id`, in one undo; its other
 * properties, and the task on a block that is both, are left as they are.
 * Switching on fails with `DependencyCycleError`, writing nothing, when it
 * would make a dependency cycle; switching off is never refused. Throws
 * `NotAProjectError`, writing nothing, when the block is not a project
 * (the project tag paused included); other errors are thrown as they are,
 * for `ui` to report.
 */
export type SetProjectSequential = (
  id: ProjectId,
  sequential: boolean,
) => Promise<void>;

export function createSetProjectSequential(deps: {
  repository: TaskRepository;
}): SetProjectSequential {
  return async (id, sequential) => {
    if (sequential) {
      const snapshot = await deps.repository.readTaskGraph();
      const cycle = projectSequentialCycle(snapshot, id);
      if (cycle) {
        throw new DependencyCycleError({
          kind: "sequential",
          waiting: cycleTask(snapshot, cycle.waiting),
          waitingFor: cycleTask(snapshot, cycle.waitingFor),
        });
      }
    }
    // Not a project, or the project tag paused: it fails, writing nothing.
    await deps.repository.updateProject(id, { sequential });
  };
}
