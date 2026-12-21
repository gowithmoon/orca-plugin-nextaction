import {
  entryKind,
  lastCompletion,
} from "../../domain/task/completion-history";
import { isOverdue } from "../../domain/task/overdue";
import type { TaskId } from "../../domain/task/task";
import { NotATaskError } from "../ports/task-repository";
import { shareName } from "../share/share-format";
import type {
  TaskShareCustomProperty,
  TaskShareSnapshot,
} from "../share/share-snapshot";
import { customPropertiesForPanel } from "./read-task";
import {
  readTodaysTaskGraph,
  type TaskGraphReading,
} from "./todays-task-graph";

export type ReadTaskShare = (id: TaskId) => Promise<TaskShareSnapshot>;

async function readCustomProperties(
  repository: TaskGraphReading["repository"],
  id: TaskId,
): Promise<TaskShareCustomProperty[]> {
  const read = await repository.getTaskWithDefinitions(id);
  if (!read) throw new NotATaskError(id);
  const properties = await customPropertiesForPanel(
    repository,
    read.definitions,
    read.task.customProperties,
  );
  return properties.flatMap(
    ({ definition: { name }, value, targets }): TaskShareCustomProperty[] => {
      if (value.kind === "blockRefs") {
        const texts = (targets ?? []).flatMap(({ text }) =>
          text === null ? [] : [text],
        );
        return texts.length
          ? [{ name, value: { kind: "blockRefs", value: texts } }]
          : [];
      }
      // An unset boolean custom property is represented by false, so omit it.
      if (value.value === null || value.value === false) return [];
      if (typeof value.value === "string" && !value.value.trim()) return [];
      if (value.kind === "multi" && value.value.length === 0) return [];
      return [{ name, value }];
    },
  );
}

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
    const project = graph.entry(task.id)?.project;
    const parent = relations.parentOf(task.id)?.task;
    const subtasks = relations.childrenOf(task.id).map(({ task: child }) => ({
      taskId: child.id,
      name: shareName(child.text),
      mark: child.status,
    }));
    const rule = task.recurrence.kind === "rule" ? task.recurrence.rule : null;
    const [history, customProperties] = await Promise.all([
      task.status === "done" || rule
        ? deps.repository.readCompletionHistory(task.id)
        : undefined,
      readCustomProperties(deps.repository, task.id),
    ]);
    const entries = history?.kind === "readable" ? history.history : [];
    const completedOn = lastCompletion(entries)?.day;
    const completions =
      rule && completedOn
        ? {
            count: entries.filter((entry) => entryKind(entry) === "completion")
              .length,
            latestDay: completedOn,
          }
        : undefined;
    const timing: TaskShareSnapshot["timing"] =
      task.status === "done"
        ? completedOn
          ? { kind: "completed", day: completedOn }
          : null
        : task.due
          ? { kind: "due", day: task.due, overdue: isOverdue(task, today) }
          : null;
    return {
      kind: "task",
      taskId: task.id,
      defaultTitle: shareName(task.text),
      date: today,
      generatedAt: now,
      status: task.status,
      projectName: project ? shareName(project.text) : null,
      parentTaskName: parent ? shareName(parent.text) : null,
      timing,
      recurrence: rule
        ? completions
          ? { rule, completions }
          : { rule }
        : null,
      importance: task.importance,
      urgency: task.urgency,
      effort: task.effort,
      contexts: [...task.contexts],
      tags: [...task.tags],
      note: task.note,
      customProperties,
      subtaskCounts: {
        done: subtasks.filter(({ mark }) => mark === "done").length,
        total: subtasks.length,
      },
      sections: subtasks.length ? [{ items: subtasks }] : [],
    };
  };
}
