import type { ProjectId } from "../../domain/project/project";
import { t } from "../../shared/l10n/l10n";
import {
  type ProjectShareItem,
  type ProjectShareSnapshot,
  projectShareProgress,
} from "../share/share-snapshot";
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
    if (!project) throw new Error(t("This block is no longer a project"));

    const items: ProjectShareItem[] = [];
    const visit = ({ task }: (typeof graph.relations.tasks)[number]) => {
      items.push({ taskId: task.id, name: task.text, mark: task.status });
      graph.relations.childrenOf(task.id).forEach(visit);
    };
    projectRootTasks(graph, id).forEach(visit);
    const sections = [{ items }];
    return {
      kind: "project",
      defaultTitle: project.text.trim() ? project.text : t("(No text)"),
      date: today,
      generatedAt: now,
      status: project.status,
      goal: project.goal,
      progress: projectShareProgress(sections),
      sections,
    };
  };
}
