import { projectProgress } from "../../domain/project/progress";
import type { ProjectId } from "../../domain/project/project";
import { NotAProjectError } from "../ports/task-repository";
import { shareName } from "../share/share-format";
import type {
  ProjectShareItem,
  ProjectShareSnapshot,
} from "../share/share-snapshot";
import { summarizeProjects } from "./project-nodes";
import { projectRootTasks } from "./read-all-tasks";
import {
  readTodaysTaskGraph,
  type TaskGraphReading,
} from "./todays-task-graph";

export type ReadProjectShare = (id: ProjectId) => Promise<ProjectShareSnapshot>;

export function createReadProjectShare(
  deps: TaskGraphReading,
): ReadProjectShare {
  return async (id) => {
    const { snapshot, graph, now, today } = await readTodaysTaskGraph(deps);
    const project = snapshot.projects?.find(
      ({ project }) => project.id === id,
    )?.project;
    if (!project) throw new NotAProjectError(id);

    const items: ProjectShareItem[] = [];
    const visit = ({ task }: (typeof graph.relations.tasks)[number]) => {
      items.push({ taskId: task.id, name: task.text, mark: task.status });
      graph.relations.childrenOf(task.id).forEach(visit);
    };
    projectRootTasks(graph, id).forEach(visit);
    const tasks = summarizeProjects(snapshot, graph).get(id)?.tasks ?? [];
    return {
      kind: "project",
      defaultTitle: shareName(project.text),
      date: today,
      generatedAt: now,
      status: project.status,
      goal: project.goal,
      progress: projectProgress(tasks),
      taskCounts: {
        done: tasks.filter(({ status }) => status === "done").length,
        total: tasks.length,
      },
      sections: [{ items }],
    };
  };
}
