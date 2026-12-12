// Use case: set, change or clear a task's own 所属项目 setting from the task
// panel (#146, GLOSSARY: 所属项目). One value at most (ADR 0025).
import { projectSettingCycle } from "../../domain/blocking/dependency-cycles";
import type { ProjectId } from "../../domain/project/project";
import type { TaskId } from "../../domain/task/task";
import type { TaskRepository } from "../ports/task-repository";
import { DependencyCycleError } from "./dependency-cycle-error";

/**
 * Writes `project` as task `id`'s own 所属项目 setting, `null` clearing it,
 * in one undo; the other properties are left as they are. Whatever the
 * notes held is replaced, so a stale setting goes with the edit (ADR 0016).
 * A block that is no longer a project, or the task itself, is not written:
 * the setting is cleared instead. Fails with `DependencyCycleError`, writing
 * nothing, when the value written would make a dependency cycle through a
 * sequential project's order (#278, ADR 0030). Errors are thrown as they are.
 */
export type SetProjectOfTask = (
  id: TaskId,
  project: ProjectId | null,
) => Promise<void>;

export function createSetProjectOfTask(deps: {
  repository: TaskRepository;
}): SetProjectOfTask {
  return async (id, project) => {
    const snapshot = await deps.repository.readTaskGraph();
    const isProject =
      project !== null &&
      project !== id &&
      (snapshot.projects ?? []).some((item) => item.project.id === project);
    const written = isProject ? project : null;
    const cycle = projectSettingCycle(snapshot, id, written);
    if (cycle) {
      const task = (of: TaskId) => ({
        id: of,
        text:
          snapshot.tasks.find((item) => item.task.id === of)?.task.text ?? "",
      });
      throw new DependencyCycleError({
        kind: "project",
        task: task(id),
        cycleWith: task(cycle.cycleWith),
      });
    }
    await deps.repository.updateTask(id, { changes: { project: written } });
  };
}
