import { describe, expect, it } from "vitest";
import type { ProjectId } from "../project/project";
import type { Task, TaskId } from "../task/task";
import type {
  SnapshotProject,
  SnapshotTask,
  TaskGraphSnapshot,
} from "./task-graph";
import { movedToJournalSnapshot, withOwnProjectSetting } from "./task-move";
import { taskRelationsOf } from "./task-relations";

function task(
  id: TaskId,
  setup: {
    parent?: TaskId;
    /** Its nearest project block. */
    block?: ProjectId;
    /** Its own 所属项目 setting. */
    set?: ProjectId;
    position?: number;
    /** Its block has no parent block. */
    root?: boolean;
  } = {},
): SnapshotTask {
  const full = { id, text: `task ${id}`, status: "todo" } as Task;
  return {
    task: full,
    parentId: setup.parent ?? null,
    position: setup.position ?? id,
    ...(setup.block !== undefined && { projectBlock: setup.block }),
    ...(setup.set !== undefined && {
      projectSetting: { refId: 900 + id, target: setup.set },
    }),
    ...(setup.root && { root: true }),
  };
}

function project(
  id: ProjectId,
  position: number,
  /** The task its block sits below (ADR 0025). */
  parent?: TaskId,
): SnapshotProject {
  return {
    project: {
      id,
      text: `project ${id}`,
      status: "active",
      sequential: true,
    },
    position,
    ...(parent !== undefined && { parentId: parent }),
  } as SnapshotProject;
}

/** Each task as `id:parent:block`, in note order. */
const arrangement = (snapshot: TaskGraphSnapshot | null) =>
  snapshot &&
  [...snapshot.tasks]
    .sort((a, b) => a.position - b.position)
    .map((item) => `${item.task.id}:${item.parentId}:${item.projectBlock}`);

describe("moving a task to the end of a journal (#222)", () => {
  it("the task and every task below it go after the others, in their order, the task with no parent task", () => {
    const snapshot: TaskGraphSnapshot = {
      tasks: [
        task(1),
        task(2, { parent: 1, position: 2 }),
        task(3, { parent: 2, position: 3 }),
        task(4, { parent: 1, position: 4 }),
        task(5, { position: 5 }),
      ],
    };

    const after = movedToJournalSnapshot(snapshot, 2);

    expect(arrangement(after)).toEqual([
      "1:null:undefined",
      "4:1:undefined",
      "5:null:undefined",
      "2:null:undefined",
      "3:2:undefined",
    ]);
    expect(after?.tasks.map((item) => item.position).sort()).toEqual([
      0, 1, 2, 3, 4,
    ]);
  });

  it("they leave the project block, except those under a project block of their own below the task", () => {
    // Project 10's block holds 1 and 4; below 1 sits project 11's block,
    // holding 3.
    const snapshot: TaskGraphSnapshot = {
      tasks: [
        task(1, { block: 10, position: 1 }),
        task(2, { parent: 1, block: 10, position: 2 }),
        task(3, { parent: 1, block: 11, position: 4 }),
        task(4, { block: 10, position: 5 }),
      ],
      projects: [project(10, 0), project(11, 3, 1)],
    };

    const after = movedToJournalSnapshot(snapshot, 1);

    expect(arrangement(after)).toEqual([
      "4:null:10",
      "1:null:undefined",
      "2:1:undefined",
      "3:1:11",
    ]);
  });

  it("a page at the top of the notes gets the journal as its parent block", () => {
    const after = movedToJournalSnapshot(
      { tasks: [task(1, { root: true }), task(2, { root: true })] },
      1,
    );

    expect(after?.tasks.find((item) => item.task.id === 1)?.root).toBe(
      undefined,
    );
    expect(after?.tasks.find((item) => item.task.id === 2)?.root).toBe(true);
  });

  it("is null for a task not in the snapshot", () => {
    expect(movedToJournalSnapshot({ tasks: [task(1)] }, 7)).toBeNull();
  });
});

describe("a task's own 所属项目 setting as it would be written", () => {
  const settingOf = (snapshot: TaskGraphSnapshot, id: TaskId) =>
    snapshot.tasks.find((item) => item.task.id === id)?.projectSetting?.target;

  it("sets it on that task only, replacing any it had", () => {
    const snapshot: TaskGraphSnapshot = {
      tasks: [task(1, { set: 10 }), task(2, { set: 10 })],
      projects: [project(10, 0), project(11, 50)],
    };

    const after = withOwnProjectSetting(snapshot, 1, 11);

    expect(settingOf(after, 1)).toBe(11);
    expect(settingOf(after, 2)).toBe(10);
  });

  it("clears it for none", () => {
    const after = withOwnProjectSetting(
      { tasks: [task(1, { set: 10 })] },
      1,
      null,
    );

    expect(after.tasks[0]?.projectSetting).toBeUndefined();
  });

  it("decides the task's project: set to another project, a task under this block leaves its order", () => {
    const snapshot: TaskGraphSnapshot = {
      tasks: [task(1, { block: 10 }), task(2, { block: 10 })],
      projects: [project(10, 0), project(11, 50)],
    };
    const sequence = (of: TaskGraphSnapshot) =>
      taskRelationsOf(of)
        .projectSequence(10)
        .map((item) => item.task.id);

    expect(sequence(withOwnProjectSetting(snapshot, 2, 11))).toEqual([1]);
    expect(sequence(withOwnProjectSetting(snapshot, 2, 10))).toEqual([1, 2]);
  });

  it("leaves the snapshot as it was when the task is not in it", () => {
    const snapshot: TaskGraphSnapshot = { tasks: [task(1, { set: 10 })] };

    expect(withOwnProjectSetting(snapshot, 7, 11)).toEqual(snapshot);
  });
});
