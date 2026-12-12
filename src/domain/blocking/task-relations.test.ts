import { describe, expect, it } from "vitest";
import type { ProjectId } from "../project/project";
import type { TaskId } from "../task/task";
import type { SnapshotProject, SnapshotTask } from "./task-graph";
import {
  buildTaskRelations,
  type RelatedTask,
  taskRelationsOf,
} from "./task-relations";

function task(
  id: TaskId,
  setup: {
    parent?: TaskId;
    sequential?: boolean;
    dependencies?: TaskId[];
    /** Its place in the notes; defaults to its ID. */
    position?: number;
  } = {},
): RelatedTask {
  return {
    task: {
      id,
      sequential: setup.sequential ?? false,
      dependencies: setup.dependencies ?? [],
    },
    parentId: setup.parent ?? null,
    position: setup.position ?? id,
  };
}

const ids = (items: readonly RelatedTask[]) =>
  items.map((item) => item.task.id);

describe("task relations: dependencies", () => {
  it("a task waits for each task it depends on, in the order the notes hold them, and each is waited for by it", () => {
    const relations = buildTaskRelations([
      task(1),
      task(2),
      task(3, { dependencies: [2, 1] }),
    ]);

    expect(relations.waitsFor(3)).toEqual([
      { kind: "dependency", waiting: 3, waitingFor: 2 },
      { kind: "dependency", waiting: 3, waitingFor: 1 },
    ]);
    expect(relations.waitersOf(1)).toEqual([
      { kind: "dependency", waiting: 3, waitingFor: 1 },
    ]);
  });

  it("a stale dependency is no relation", () => {
    const relations = buildTaskRelations([task(1, { dependencies: [9] })]);

    expect(relations.waitsFor(1)).toEqual([]);
    expect(relations.waitersOf(9)).toEqual([]);
  });

  it("the tasks depending on a task wait for it in note order, not in the order given", () => {
    const relations = buildTaskRelations([
      task(3, { dependencies: [1] }),
      task(2, { dependencies: [1] }),
      task(1),
    ]);

    expect(relations.waitersOf(1).map((relation) => relation.waiting)).toEqual([
      2, 3,
    ]);
  });

  it("a dependency held twice is one relation", () => {
    const relations = buildTaskRelations([
      task(1),
      task(2, { dependencies: [1, 1] }),
    ]);

    expect(relations.waitsFor(2)).toEqual([
      { kind: "dependency", waiting: 2, waitingFor: 1 },
    ]);
  });
});

describe("task relations: subtasks and sequential order", () => {
  it("a parent task waits for each direct subtask in note order, not for deeper ones", () => {
    const relations = buildTaskRelations([
      task(1),
      task(3, { parent: 1 }),
      task(2, { parent: 1 }),
      task(4, { parent: 2 }),
    ]);

    expect(ids(relations.childrenOf(1))).toEqual([2, 3]);
    expect(relations.waitsFor(1)).toEqual([
      { kind: "subtask", waiting: 1, waitingFor: 2 },
      { kind: "subtask", waiting: 1, waitingFor: 3 },
    ]);
    expect(relations.parentOf(4)?.task.id).toBe(2);
  });

  it("a task whose parent task is not among them has none and is waited for by nothing", () => {
    const relations = buildTaskRelations([task(2, { parent: 9 })]);

    expect(relations.parentOf(2)).toBeUndefined();
    expect(relations.waitersOf(2)).toEqual([]);
    expect(relations.ancestorsOf(2)).toEqual([]);
  });

  it("under a sequential parent each subtask waits for the one just before only", () => {
    const relations = buildTaskRelations([
      task(1, { sequential: true }),
      task(2, { parent: 1 }),
      task(3, { parent: 1 }),
      task(4, { parent: 1 }),
    ]);

    expect(relations.waitsFor(4)).toEqual([
      { kind: "sequential", waiting: 4, waitingFor: 3 },
    ]);
    expect(relations.waitersOf(2)).toEqual([
      { kind: "subtask", waiting: 1, waitingFor: 2 },
      { kind: "sequential", waiting: 3, waitingFor: 2 },
    ]);
  });

  it("siblings follow note order whether or not the parent is sequential, and make no relation when it is not", () => {
    const relations = buildTaskRelations([
      task(1),
      task(2, { parent: 1 }),
      task(3, { parent: 1 }),
    ]);

    expect(relations.nextSiblingOf(2)?.task.id).toBe(3);
    expect(relations.waitsFor(3)).toEqual([]);
  });

  it("the waiters of a task list its parent task, then the subtask after it, then the tasks depending on it", () => {
    const relations = buildTaskRelations([
      task(1, { sequential: true }),
      task(2, { parent: 1 }),
      task(3, { parent: 1, dependencies: [2] }),
      task(4, { dependencies: [2] }),
    ]);

    expect(relations.waitersOf(2)).toEqual([
      { kind: "subtask", waiting: 1, waitingFor: 2 },
      { kind: "sequential", waiting: 3, waitingFor: 2 },
      { kind: "dependency", waiting: 3, waitingFor: 2 },
      { kind: "dependency", waiting: 4, waitingFor: 2 },
    ]);
  });
});

describe("task relations: ancestors and lookup", () => {
  it("the ancestor tasks come nearest first", () => {
    const relations = buildTaskRelations([
      task(1),
      task(2, { parent: 1 }),
      task(3, { parent: 2 }),
    ]);

    expect(ids(relations.ancestorsOf(3))).toEqual([2, 1]);
  });

  it("a parent chain that loops back is cut where it does", () => {
    const relations = buildTaskRelations([
      task(1, { parent: 2 }),
      task(2, { parent: 1 }),
    ]);

    expect(ids(relations.ancestorsOf(1))).toEqual([2]);
  });

  it("every task comes in note order, and each by its ID", () => {
    const relations = buildTaskRelations([
      task(2, { position: 5 }),
      task(1, { position: 7 }),
    ]);

    expect(ids(relations.tasks)).toEqual([2, 1]);
    expect(relations.get(1)?.position).toBe(7);
    expect(relations.get(9)).toBeUndefined();
  });
});

describe("task relations: from a snapshot", () => {
  /** A snapshot task with only what the relations read filled in. */
  const snapshotTask = (item: RelatedTask) => item as SnapshotTask;

  it("relates the snapshot's tasks: subtasks, sequential order and dependencies", () => {
    const relations = taskRelationsOf({
      tasks: [
        task(1, { sequential: true }),
        task(2, { parent: 1 }),
        task(3, { parent: 1 }),
        task(4, { dependencies: [3] }),
      ].map(snapshotTask),
    });

    expect(relations.waitsFor(3)).toEqual([
      { kind: "sequential", waiting: 3, waitingFor: 2 },
    ]);
    expect(relations.waitersOf(3)).toEqual([
      { kind: "subtask", waiting: 1, waitingFor: 3 },
      { kind: "dependency", waiting: 4, waitingFor: 3 },
    ]);
  });
});

describe("task relations: project root tasks in a sequential project (ADR 0030)", () => {
  /** A snapshot task with what the project order reads filled in. */
  function rooted(
    id: TaskId,
    setup: {
      parent?: TaskId;
      sequential?: boolean;
      dependencies?: TaskId[];
      /** Its nearest project block. */
      block?: ProjectId;
      /** Its own 所属项目 setting. */
      set?: ProjectId;
      position?: number;
    } = {},
  ): SnapshotTask {
    return {
      ...task(id, setup),
      ...(setup.block !== undefined && { projectBlock: setup.block }),
      ...(setup.set !== undefined && {
        projectSetting: { refId: 900 + id, target: setup.set },
      }),
    } as SnapshotTask;
  }
  function project(
    id: ProjectId,
    setup: { sequential?: boolean; position?: number; parent?: TaskId } = {},
  ): SnapshotProject {
    return {
      project: {
        id,
        text: `project ${id}`,
        status: "active",
        sequential: setup.sequential ?? true,
      },
      position: setup.position ?? 0,
      ...(setup.parent !== undefined && { parentId: setup.parent }),
    } as SnapshotProject;
  }

  it("each project root task under the project block waits for the one just before it, in note order", () => {
    const relations = taskRelationsOf({
      tasks: [
        rooted(3, { block: 10 }),
        rooted(1, { block: 10 }),
        rooted(2, { block: 10 }),
      ],
      projects: [project(10)],
    });

    expect(relations.waitsFor(1)).toEqual([]);
    expect(relations.waitsFor(3)).toEqual([
      { kind: "sequential", waiting: 3, waitingFor: 2, project: 10 },
    ]);
    expect(relations.waitersOf(1)).toEqual([
      { kind: "sequential", waiting: 2, waitingFor: 1, project: 10 },
    ]);
    expect(ids(relations.projectSequence(10))).toEqual([1, 2, 3]);
  });

  it("a project not sequential orders nothing", () => {
    const relations = taskRelationsOf({
      tasks: [rooted(1, { block: 10 }), rooted(2, { block: 10 })],
      projects: [project(10, { sequential: false })],
    });

    expect(relations.waitsFor(2)).toEqual([]);
    expect(relations.projectSequence(10)).toEqual([]);
  });

  it("while the project tag is paused nothing is ordered", () => {
    // Paused: no project, and no task holds a project block.
    const relations = taskRelationsOf({
      tasks: [rooted(1), rooted(2)],
      projectsPaused: true,
    });

    expect(relations.waitsFor(2)).toEqual([]);
  });

  it("only project root tasks take part: subtasks follow their parent task", () => {
    const relations = taskRelationsOf({
      tasks: [
        rooted(1, { block: 10 }),
        rooted(2, { block: 10, parent: 1 }),
        rooted(3, { block: 10 }),
      ],
      projects: [project(10)],
    });

    expect(ids(relations.projectSequence(10))).toEqual([1, 3]);
    expect(relations.waitsFor(3)).toEqual([
      { kind: "sequential", waiting: 3, waitingFor: 1, project: 10 },
    ]);
  });

  it("a project root task written elsewhere, belonging by its setting, takes no part", () => {
    const relations = taskRelationsOf({
      tasks: [
        rooted(1, { block: 10 }),
        rooted(2, { set: 10 }),
        rooted(3, { block: 10 }),
      ],
      projects: [project(10)],
    });

    expect(ids(relations.projectSequence(10))).toEqual([1, 3]);
    expect(relations.waitsFor(2)).toEqual([]);
    expect(relations.waitersOf(2)).toEqual([]);
  });

  it("a project root task set to another project, though under this block, takes part in neither", () => {
    const relations = taskRelationsOf({
      tasks: [
        rooted(1, { block: 10 }),
        rooted(2, { block: 10, set: 11 }),
        rooted(3, { block: 10 }),
      ],
      projects: [project(10), project(11, { position: 50 })],
    });

    expect(ids(relations.projectSequence(10))).toEqual([1, 3]);
    expect(relations.projectSequence(11)).toEqual([]);
  });

  it("a project root task whose nearest project block is another project's takes no part", () => {
    // Project 11's block sits below project 10's: 2 is project 11's.
    const relations = taskRelationsOf({
      tasks: [rooted(1, { block: 10 }), rooted(2, { block: 11 })],
      projects: [project(10), project(11, { position: 1.5 })],
    });

    expect(ids(relations.projectSequence(10))).toEqual([1]);
  });

  it("a project root task below a sequential parent task, under the project block, waits in both orders", () => {
    // Project 10's block sits below task 1 (ADR 0025): 2 and 3 are its
    // project root tasks and also subtasks of 1.
    const relations = taskRelationsOf({
      tasks: [
        rooted(1, { sequential: true }),
        rooted(2, { parent: 1, block: 10 }),
        rooted(3, { parent: 1, block: 10 }),
      ],
      projects: [project(10, { parent: 1, position: 1.5 })],
    });

    expect(relations.waitsFor(3)).toEqual([
      { kind: "sequential", waiting: 3, waitingFor: 2 },
      { kind: "sequential", waiting: 3, waitingFor: 2, project: 10 },
    ]);
  });
});
