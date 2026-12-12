// Use case: the task panel's 阻塞 row (#208, GLOSSARY: 它阻塞的任务): the
// tasks waiting for a task directly, from the task relations (#211).
import type { SnapshotTask } from "../../domain/blocking/task-graph";
import type {
  TaskRelation,
  TaskRelationKind,
  TaskRelations,
} from "../../domain/blocking/task-relations";
import type { TaskId, TaskStatus } from "../../domain/task/task";

/**
 * What a listed task is to the task: `parent`, its parent task (子任务阻塞);
 * `laterInSequence`, a subtask after it under a sequential parent, or a
 * project root task after it in a sequential project (顺序阻塞, ADR 0030);
 * `dependent`, a task depending on it (后续任务, 依赖阻塞).
 */
export type WaiterKind = "parent" | "laterInSequence" | "dependent";

/** A task waiting for the task, as the row shows it. */
export interface Waiter {
  readonly id: TaskId;
  /** As the notes hold it; may be empty. */
  readonly text: string;
  readonly status: TaskStatus;
  /** Every way it waits for the task, in the order the row lists them. */
  readonly kinds: readonly WaiterKind[];
}

/**
 * The waiters of task `source` (a source block's ID), from the task
 * relations; none when it is not a task.
 */
export function waitersIn(
  relations: TaskRelations<SnapshotTask>,
  source: TaskId,
): Waiter[] {
  // A block that is not a task waits for nothing and blocks nothing.
  if (!relations.get(source)) return [];
  const found: { item: SnapshotTask; kind: WaiterKind }[] = [];
  /** The relations of tasks waiting for task `of` directly in the `kind` way. */
  const relationsOn = (of: TaskId, kind: TaskRelationKind) =>
    relations.waitersOf(of).filter((relation) => relation.kind === kind);
  /** The tasks waiting for task `of` directly in the `kind` way. */
  const waitingOn = (of: TaskId, kind: TaskRelationKind) =>
    relationsOn(of, kind).map(
      (relation) => relations.get(relation.waiting) as SnapshotTask,
    );
  for (const parent of waitingOn(source, "subtask")) {
    found.push({ item: parent, kind: "parent" });
  }
  // Every later one, link by link along each order it is in: a sequential
  // parent's, then a sequential project's (ADR 0030). Each waits for the one
  // just before it in that order. The block tree cannot loop, but a task is
  // visited once per order all the same.
  for (const first of relationsOn(source, "sequential")) {
    const inOrder = (relation: TaskRelation) =>
      relation.project === first.project;
    const seen = new Set<TaskId>([source]);
    for (
      let later: TaskRelation | undefined = first;
      later && !seen.has(later.waiting);
      later = relationsOn(later.waiting, "sequential").find(inOrder)
    ) {
      seen.add(later.waiting);
      found.push({
        item: relations.get(later.waiting) as SnapshotTask,
        kind: "laterInSequence",
      });
    }
  }
  // Its 后续任务, in note order.
  for (const dependent of waitingOn(source, "dependency")) {
    found.push({ item: dependent, kind: "dependent" });
  }
  // A task waiting in two ways is listed once, where it comes first.
  const merged = new Map<TaskId, { item: SnapshotTask; kinds: WaiterKind[] }>();
  for (const { item, kind } of found) {
    // Someday and waiting ones count: only done ones no longer wait.
    if (item.task.status === "done") continue;
    const entry = merged.get(item.task.id);
    // Later in both a parent's order and a project's: one kind.
    if (entry) {
      if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
    } else merged.set(item.task.id, { item, kinds: [kind] });
  }
  return [...merged.values()].map(({ item, kinds }) => ({
    id: item.task.id,
    text: item.task.text,
    status: item.task.status,
    kinds,
  }));
}
