import type { TaskId } from "../../domain/task/task";
import { NotATaskError } from "../ports/task-repository";
import { shareName } from "../share/share-format";
import type { TaskShareSnapshot } from "../share/share-snapshot";
import {
  readTodaysTaskGraph,
  type TaskGraphReading,
} from "./todays-task-graph";

export type ReadTaskShare = (id: TaskId) => Promise<TaskShareSnapshot>;

export function createReadTaskShare(deps: TaskGraphReading): ReadTaskShare {
  return async (id) => {
    const { graph, now, today } = await readTodaysTaskGraph(deps);
    const { relations } = graph;
    let node = relations.get(id);
    if (!node) {
      const source = await deps.repository.getTask(id);
      if (source) node = relations.get(source.id);
    }
    if (!node) throw new NotATaskError(id);

    const { task } = node;
    return {
      kind: "task",
      taskId: task.id,
      defaultTitle: shareName(task.text),
      date: today,
      generatedAt: now,
      status: task.status,
      sections: [],
    };
  };
}
