import { describe, expect, it } from "vitest";
import type { Project, ProjectId } from "../project/project";
import type {
  CalendarDate,
  DependencyMode,
  Task,
  TaskId,
  TaskStatus,
} from "../task/task";
import {
  changeCycle,
  dependencyTargetsThatCycle,
  moveCycle,
  projectSequentialCycle,
  projectSettingCycle,
  sequentialCycle,
  targetsThatCycle,
} from "./dependency-cycles";
import {
  analyzeTaskGraph,
  type SnapshotProject,
  type SnapshotTask,
  type TaskGraphSnapshot,
} from "./task-graph";

const today: CalendarDate = { year: 2026, month: 10, day: 9 };

function task(
  id: TaskId,
  setup: {
    status?: TaskStatus;
    parent?: TaskId;
    sequential?: boolean;
    dependencies?: TaskId[];
    dependencyMode?: DependencyMode;
    /** Its place in the notes; defaults to its ID. */
    position?: number;
    /** Its nearest project block. */
    block?: ProjectId;
    /** Its own 所属项目 setting. */
    set?: ProjectId;
  } = {},
): SnapshotTask {
  const full: Task = {
    id,
    text: `task ${id}`,
    searchText: "",
    created: new Date("2026-01-01T00:00:00Z"),
    status: setup.status ?? "todo",
    importance: 4,
    urgency: 4,
    effort: 4,
    start: null,
    due: null,
    contexts: [],
    tags: [],
    note: null,
    sequential: setup.sequential ?? false,
    dependencies: setup.dependencies ?? [],
    dependencyMode: setup.dependencyMode ?? "all",
    dependencyDelay: 0,
    recurrence: { kind: "none" },
    review: { kind: "none" },
    reminders: { kind: "none" },
    standingSchedule: { kind: "none" },
    customProperties: {},
    anomalies: [],
  };
  return {
    task: full,
    parentId: setup.parent ?? null,
    position: setup.position ?? id,
    ...(setup.block !== undefined && { projectBlock: setup.block }),
    ...(setup.set !== undefined && {
      projectSetting: { refId: 900 + id, target: setup.set },
    }),
  };
}

/** Project `id`, its block before every task, sequential unless told. */
function project(id: ProjectId, sequential = true): SnapshotProject {
  return {
    project: {
      id,
      text: `project ${id}`,
      status: "active",
      sequential,
    } as Project,
    position: 0,
  };
}

const analyze = (tasks: SnapshotTask[]) =>
  analyzeTaskGraph({ tasks }, { today, previewDays: 0 });

/** The cycle reason of task `id`, `undefined` when it is on no cycle. */
const cycleOf = (tasks: SnapshotTask[], id: TaskId) =>
  analyze(tasks)
    .entry(id)
    ?.blockedBy.find((reason) => reason.kind === "cycle");

describe("dependency cycles at read time", () => {
  it("two tasks depending on each other are both blocked by a cycle, naming the other", () => {
    const tasks = [
      task(1, { dependencies: [2] }),
      task(2, { dependencies: [1] }),
    ];

    expect(cycleOf(tasks, 1)).toEqual({
      kind: "cycle",
      source: 1,
      waitingFor: [2],
    });
    expect(cycleOf(tasks, 2)).toEqual({
      kind: "cycle",
      source: 2,
      waitingFor: [1],
    });
  });

  it("a task on a cycle is not a next action", () => {
    const graph = analyze([
      task(1, { dependencies: [2] }),
      task(2, { dependencies: [1] }),
      task(3),
    ]);

    expect(graph.nextActions.map((entry) => entry.task.id)).toEqual([3]);
  });

  it("a task depending on itself is on a cycle", () => {
    expect(cycleOf([task(1, { dependencies: [1] })], 1)).toEqual({
      kind: "cycle",
      source: 1,
      waitingFor: [1],
    });
  });

  it("a parent depending on its own descendant puts that descendant on a cycle: it waits for itself", () => {
    const tasks = [
      task(1, { dependencies: [3] }),
      task(2, { parent: 1 }),
      task(3, { parent: 2 }),
    ];

    expect(cycleOf(tasks, 3)).toEqual({
      kind: "cycle",
      source: 3,
      waitingFor: [3],
    });
    // The parent and the task in between wait for it, but are on no cycle.
    expect(cycleOf(tasks, 1)).toBeUndefined();
    expect(cycleOf(tasks, 2)).toBeUndefined();
  });

  it("a descendant depending on its ancestor puts every task between them on a cycle", () => {
    const tasks = [
      task(1),
      task(2, { parent: 1 }),
      task(3, { parent: 2, dependencies: [1] }),
      task(4, { parent: 1 }),
    ];

    expect(cycleOf(tasks, 1)?.waitingFor).toEqual([2]);
    expect(cycleOf(tasks, 2)?.waitingFor).toEqual([3]);
    expect(cycleOf(tasks, 3)?.waitingFor).toEqual([1]);
    expect(cycleOf(tasks, 4)).toBeUndefined();
  });

  it("under a sequential parent, an earlier subtask depending on a later one makes a cycle", () => {
    const tasks = [
      task(1, { sequential: true }),
      task(2, { parent: 1, dependencies: [3] }),
      task(3, { parent: 1 }),
    ];

    expect(cycleOf(tasks, 2)?.waitingFor).toEqual([3]);
    expect(cycleOf(tasks, 3)?.waitingFor).toEqual([2]);
  });

  it("under a sequential parent, a later subtask depending on an earlier one makes no cycle", () => {
    const tasks = [
      task(1, { sequential: true }),
      task(2, { parent: 1 }),
      task(3, { parent: 1, dependencies: [2] }),
    ];

    expect(cycleOf(tasks, 2)).toBeUndefined();
    expect(cycleOf(tasks, 3)).toBeUndefined();
  });

  it("the descendants of a later subtask wait for every earlier subtask too", () => {
    // 5 (below the later subtask 4) waits for the earlier subtask 2, which
    // depends on 5.
    const tasks = [
      task(1, { sequential: true }),
      task(2, { parent: 1, dependencies: [5] }),
      task(4, { parent: 1 }),
      task(5, { parent: 4 }),
    ];

    expect(cycleOf(tasks, 2)?.waitingFor).toEqual([5]);
    expect(cycleOf(tasks, 5)?.waitingFor).toEqual([2]);
  });

  it("a long chain across dependencies, subtasks and sequential order is a cycle", () => {
    // 1 depends on 12; 12 comes after 11 under the sequential 10; 11 waits
    // for its subtask 13; 13 depends on 1.
    const tasks = [
      task(1, { dependencies: [12] }),
      task(10, { sequential: true }),
      task(11, { parent: 10 }),
      task(13, { parent: 11, dependencies: [1], position: 12 }),
      task(12, { parent: 10, position: 13 }),
    ];

    for (const id of [1, 11, 12, 13]) {
      expect(cycleOf(tasks, id)).toBeDefined();
    }
    expect(cycleOf(tasks, 10)).toBeUndefined();
  });

  it("a stale dependency (its target is not a task) makes no cycle", () => {
    const tasks = [task(1, { dependencies: [9] }), task(2, { parent: 1 })];

    expect(cycleOf(tasks, 1)).toBeUndefined();
    expect(cycleOf(tasks, 2)).toBeUndefined();
  });

  it("goes by structure only: statuses and the dependency mode do not matter", () => {
    const tasks = [
      task(1, { status: "done", dependencies: [2, 3], dependencyMode: "any" }),
      task(2, { status: "someday", dependencies: [1] }),
      task(3),
    ];

    expect(cycleOf(tasks, 1)?.waitingFor).toEqual([2]);
    expect(cycleOf(tasks, 2)?.waitingFor).toEqual([1]);
    expect(cycleOf(tasks, 3)).toBeUndefined();
  });
});

describe("would setting dependencies make a cycle", () => {
  it("marks the task's own descendants as below it", () => {
    const tasks = [
      task(1),
      task(2, { parent: 1 }),
      task(3, { parent: 2 }),
      task(4),
    ];

    expect(dependencyTargetsThatCycle({ tasks }, 1)).toEqual(
      new Map([
        [1, "below"],
        [2, "below"],
        [3, "below"],
      ]),
    );
  });

  it("marks the tasks that already wait for the task, or for something below it, as waiting for it", () => {
    const tasks = [
      task(1),
      task(2, { parent: 1 }),
      // Waits for 1 through a dependency.
      task(3, { dependencies: [1] }),
      // Waits for 3, so for 1 too.
      task(4, { dependencies: [3] }),
      // Its subtask 6 depends on 2, below 1.
      task(5),
      task(6, { parent: 5, dependencies: [2] }),
      task(7),
    ];

    const marked = dependencyTargetsThatCycle({ tasks }, 1);

    expect(marked.get(3)).toBe("waits");
    expect(marked.get(4)).toBe("waits");
    expect(marked.get(5)).toBe("waits");
    expect(marked.get(6)).toBe("waits");
    expect(marked.has(7)).toBe(false);
  });

  it("an ancestor task is marked: the task's parent waits for it", () => {
    const tasks = [task(1), task(2, { parent: 1 })];

    expect(dependencyTargetsThatCycle({ tasks }, 2).get(1)).toBe("waits");
  });

  it("an earlier sibling under a sequential parent is not marked, a later one is", () => {
    const tasks = [
      task(1, { sequential: true }),
      task(2, { parent: 1 }),
      task(3, { parent: 1 }),
    ];

    expect(dependencyTargetsThatCycle({ tasks }, 3).has(2)).toBe(false);
    expect(dependencyTargetsThatCycle({ tasks }, 2).get(3)).toBe("waits");
  });

  it("only targets added to the list count: a dependency already held is left alone", () => {
    // 1 and 2 already wait for each other (made in Orca). Removing a
    // dependency, or keeping one, never makes a cycle.
    const tasks = [
      task(1, { dependencies: [2, 3] }),
      task(2, { dependencies: [1] }),
      task(3),
      task(4, { dependencies: [1] }),
    ];

    expect(targetsThatCycle({ tasks }, 1, [2])).toEqual([]);
    expect(targetsThatCycle({ tasks }, 1, [2, 4, 3])).toEqual([4]);
  });

  it("a stale target makes no cycle", () => {
    expect(targetsThatCycle({ tasks: [task(1)] }, 1, [9])).toEqual([]);
  });
});

describe("would turning sequential on make a cycle", () => {
  it("an earlier subtask depending on a later one makes a cycle: names the two", () => {
    const tasks = [
      task(1),
      task(2, { parent: 1, dependencies: [3] }),
      task(3, { parent: 1 }),
    ];

    expect(sequentialCycle({ tasks }, 1)).toEqual({
      waiting: 3,
      waitingFor: 2,
    });
  });

  it("an earlier subtask waiting for something below a later one makes a cycle", () => {
    const tasks = [
      task(1),
      task(2, { parent: 1, dependencies: [5] }),
      task(4, { parent: 1 }),
      task(5, { parent: 4 }),
    ];

    expect(sequentialCycle({ tasks }, 1)).toEqual({
      waiting: 5,
      waitingFor: 2,
    });
  });

  it("subtasks depending on earlier ones, or on nothing, make no cycle", () => {
    const tasks = [
      task(1),
      task(2, { parent: 1 }),
      task(3, { parent: 1, dependencies: [2] }),
    ];

    expect(sequentialCycle({ tasks }, 1)).toBeNull();
  });

  it("a task already sequential, or not a task, makes no new cycle", () => {
    const tasks = [
      task(1, { sequential: true }),
      task(2, { parent: 1, dependencies: [3] }),
      task(3, { parent: 1 }),
    ];

    expect(sequentialCycle({ tasks }, 1)).toBeNull();
    expect(sequentialCycle({ tasks }, 9)).toBeNull();
  });
});

describe("would moving a task make a cycle", () => {
  it("moving a task below a task that depends on it makes a cycle with that task", () => {
    // 1 depends on 2; 2 as a subtask of 1 would wait for itself.
    const tasks = [task(1, { dependencies: [2] }), task(2)];

    expect(
      moveCycle({ tasks }, { id: 2, target: 1, placement: "lastChild" }),
    ).toEqual({ cycleWith: 1 });
    // Read after the move, by hand: 2 below 1.
    const after = [task(1, { dependencies: [2] }), task(2, { parent: 1 })];
    expect(cycleOf(after, 2)).toBeDefined();
  });

  it("moving a task below a task it depends on makes a cycle with that task", () => {
    // 2 depends on 1; as 1's subtask, 1 would wait for 2.
    const tasks = [task(1), task(2, { dependencies: [1] })];

    expect(
      moveCycle({ tasks }, { id: 2, target: 1, placement: "lastChild" }),
    ).toEqual({ cycleWith: 1 });
    const after = [task(1), task(2, { parent: 1, dependencies: [1] })];
    expect(cycleOf(after, 1)).toBeDefined();
  });

  it("under a sequential parent, a place where an earlier subtask would depend on a later one makes a cycle", () => {
    // 2 depends on 5. Last under the sequential 1, 5 would wait for 2;
    // before 2, it would not.
    const tasks = [
      task(1, { sequential: true }),
      task(2, { parent: 1, dependencies: [5] }),
      task(3, { parent: 1 }),
      task(5),
    ];

    expect(
      moveCycle({ tasks }, { id: 5, target: 1, placement: "lastChild" }),
    ).toEqual({ cycleWith: 2 });
    expect(
      moveCycle({ tasks }, { id: 5, target: 3, placement: "after" }),
    ).toEqual({ cycleWith: 2 });
    expect(
      moveCycle({ tasks }, { id: 5, target: 2, placement: "before" }),
    ).toBeNull();
  });

  it("a long chain across dependencies, subtasks and sequential order makes a cycle", () => {
    // 1 depends on 12. Moved after 11 under the sequential 10, 12 waits for
    // 11, 11 for its subtask 13, and 13 depends on 1.
    const tasks = [
      task(1, { dependencies: [12] }),
      task(10, { sequential: true }),
      task(11, { parent: 10 }),
      task(13, { parent: 11, dependencies: [1] }),
      task(12),
    ];

    expect(
      moveCycle({ tasks }, { id: 12, target: 10, placement: "lastChild" }),
    ).toEqual({ cycleWith: 1 });
    expect(
      moveCycle({ tasks }, { id: 12, target: 11, placement: "before" }),
    ).toBeNull();
  });

  it("a move that makes no new cycle is not refused, nor one onto the task itself or below it", () => {
    const tasks = [task(1), task(2, { parent: 1 }), task(3)];

    expect(
      moveCycle({ tasks }, { id: 3, target: 2, placement: "lastChild" }),
    ).toBeNull();
    // Refused by the use case before the cycle check.
    expect(
      moveCycle({ tasks }, { id: 1, target: 2, placement: "lastChild" }),
    ).toBeNull();
  });
});

describe("what would make a cycle agrees with what reading finds", {
  tags: ["slow"],
}, () => {
  /** A small pseudo-random task tree with dependencies, the same each run. */
  function randomTasks(seed: number): SnapshotTask[] {
    let state = seed;
    const random = () => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state / 2147483648;
    };
    const tasks: SnapshotTask[] = [];
    for (let id = 1; id <= 8; id += 1) {
      const parent =
        id > 1 && random() < 0.6 ? Math.ceil(random() * (id - 1)) : undefined;
      const dependencies = random() < 0.3 ? [Math.ceil(random() * 9)] : [];
      tasks.push(
        task(id, { parent, dependencies, sequential: random() < 0.3 }),
      );
    }
    return tasks;
  }
  /** Whether reading finds any task on a cycle, from one analysis. */
  const onAnyCycle = (tasks: SnapshotTask[]) => {
    const graph = analyze(tasks);
    return tasks.some((item) =>
      graph
        .entry(item.task.id)
        ?.blockedBy.some((reason) => reason.kind === "cycle"),
    );
  };
  const withTask = (
    tasks: SnapshotTask[],
    id: TaskId,
    change: Partial<Task>,
  ): SnapshotTask[] =>
    tasks.map((item) =>
      item.task.id === id
        ? { ...item, task: { ...item.task, ...change } }
        : item,
    );

  it("adding a dependency is refused exactly when reading would then find a cycle", () => {
    let checked = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const tasks = randomTasks(seed);
      if (onAnyCycle(tasks)) continue;
      for (const item of tasks) {
        for (let target = 1; target <= 8; target += 1) {
          const targets = [...item.task.dependencies, target];
          const after = withTask(tasks, item.task.id, {
            dependencies: targets,
          });
          expect(
            targetsThatCycle({ tasks }, item.task.id, targets).length > 0,
          ).toBe(onAnyCycle(after));
          checked += 1;
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it("a move is refused exactly when reading would then find a cycle", () => {
    const placements = ["lastChild", "before", "after"] as const;
    /** Subtree of `root` in the tasks given, by parent. */
    const below = (tasks: SnapshotTask[], id: TaskId, root: TaskId) => {
      let current: TaskId | null | undefined = id;
      while (current != null) {
        if (current === root) return true;
        const at: TaskId = current;
        current = tasks.find((item) => item.task.id === at)?.parentId;
      }
      return false;
    };
    let checked = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const tasks = randomTasks(seed);
      if (onAnyCycle(tasks)) continue;
      for (const moved of tasks) {
        for (const target of tasks) {
          if (below(tasks, target.task.id, moved.task.id)) continue;
          for (const placement of placements) {
            // The moved snapshot, built here from the rules of block moves:
            // the moved subtree goes, in its order, just before the target,
            // or just after the target's subtree.
            const id = moved.task.id;
            const sorted = [...tasks].sort((a, b) => a.position - b.position);
            const subtree = sorted.filter((i) => below(tasks, i.task.id, id));
            const rest = sorted.filter((i) => !below(tasks, i.task.id, id));
            const targetAt = rest.indexOf(target);
            const afterAt =
              targetAt +
              1 +
              rest
                .slice(targetAt + 1)
                .findIndex((i) => !below(tasks, i.task.id, target.task.id));
            const end = afterAt <= targetAt ? rest.length : afterAt;
            const at = placement === "before" ? targetAt : end;
            const parentId =
              placement === "lastChild" ? target.task.id : target.parentId;
            const after = [
              ...rest.slice(0, at),
              ...subtree.map((i) => (i === moved ? { ...i, parentId } : i)),
              ...rest.slice(at),
            ].map((i, position) => ({ ...i, position }));
            expect(
              moveCycle(
                { tasks },
                { id, target: target.task.id, placement },
              ) !== null,
            ).toBe(onAnyCycle(after));
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(1000);
  });

  it("turning sequential on is refused exactly when reading would then find a cycle", () => {
    let checked = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const tasks = randomTasks(seed);
      if (onAnyCycle(tasks)) continue;
      for (const item of tasks) {
        const after = withTask(tasks, item.task.id, { sequential: true });
        expect(sequentialCycle({ tasks }, item.task.id) !== null).toBe(
          onAnyCycle(after),
        );
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe("dependency cycles in a sequential project's order (ADR 0030)", () => {
  const inProject = (
    tasks: readonly SnapshotTask[],
    sequential = true,
  ): TaskGraphSnapshot => ({ tasks, projects: [project(10, sequential)] });

  it("an earlier project root task depending on a later one is a cycle", () => {
    const snapshot = inProject([
      task(1, { block: 10, dependencies: [2] }),
      task(2, { block: 10 }),
    ]);
    const graph = analyzeTaskGraph(snapshot, { today, previewDays: 0 });

    expect(
      graph.entry(2)?.blockedBy.find((reason) => reason.kind === "cycle"),
    ).toEqual({ kind: "cycle", source: 2, waitingFor: [1] });
  });

  it("an earlier project root task cannot depend on a later one or below it; a later one can depend on an earlier", () => {
    const snapshot = inProject([
      task(1, { block: 10 }),
      task(2, { block: 10 }),
      task(3, { block: 10, parent: 2 }),
    ]);

    expect(targetsThatCycle(snapshot, 1, [2, 3])).toEqual([2, 3]);
    expect(targetsThatCycle(snapshot, 2, [1])).toEqual([]);
  });

  it("moving a task to the project block's end, after a project root task depending on it, makes a cycle", () => {
    const snapshot = inProject([
      task(1, { block: 10, dependencies: [5] }),
      task(5),
    ]);

    expect(moveCycle(snapshot, { id: 5, projectEnd: 10 })).toEqual({
      cycleWith: 1,
    });
    expect(
      moveCycle(inProject(snapshot.tasks, false), { id: 5, projectEnd: 10 }),
    ).toBeNull();
  });

  it("turning the project's order on, when an earlier project root task waits for a later one, names the two", () => {
    const snapshot = inProject(
      [
        task(1, { block: 10, dependencies: [4] }),
        task(3, { block: 10 }),
        task(4, { block: 10, parent: 3 }),
      ],
      false,
    );

    expect(projectSequentialCycle(snapshot, 10)).toEqual({
      waiting: 4,
      waitingFor: 1,
    });
  });

  it("turning it on makes no cycle when later project root tasks depend on earlier ones, or one written elsewhere waits", () => {
    const snapshot = inProject(
      [
        // Written elsewhere, before them in the notes: were it first in the
        // order, 1 would wait for it, and it depends on 1.
        task(3, { set: 10, dependencies: [1], position: -1 }),
        task(1, { block: 10 }),
        task(2, { block: 10, dependencies: [1] }),
      ],
      false,
    );

    expect(projectSequentialCycle(snapshot, 10)).toBeNull();
  });

  it("a project already sequential, or not a project, makes no new cycle", () => {
    const tasks = [
      task(1, { block: 10, dependencies: [2] }),
      task(2, { block: 10 }),
    ];

    expect(projectSequentialCycle(inProject(tasks), 10)).toBeNull();
    expect(projectSequentialCycle(inProject(tasks, false), 9)).toBeNull();
    expect(
      projectSequentialCycle({ tasks, projectsPaused: true }, 10),
    ).toBeNull();
  });
});

describe("would changing a task's own 所属项目 make a cycle (ADR 0030)", () => {
  /** Sequential project 10, with project 11 beside it. */
  const projects = (sequential = true) => [
    project(10, sequential),
    project(11),
  ];

  it("clearing the setting of a project root task under the block makes it take part, so a cycle with the one depending on it", () => {
    const snapshot: TaskGraphSnapshot = {
      tasks: [
        task(1, { block: 10, dependencies: [2] }),
        // Under 10's block, set to 11: it takes no part in 10's order.
        task(2, { block: 10, set: 11 }),
      ],
      projects: projects(),
    };

    expect(projectSettingCycle(snapshot, 2, null)).toEqual({ cycleWith: 1 });
    // Set to the project whose block it is under, it takes part as well.
    expect(projectSettingCycle(snapshot, 2, 10)).toEqual({ cycleWith: 1 });
    // Left set to the other project, or the project not sequential: none.
    expect(projectSettingCycle(snapshot, 2, 11)).toBeNull();
    expect(
      projectSettingCycle({ ...snapshot, projects: projects(false) }, 2, null),
    ).toBeNull();
  });

  it("clearing a parent task's setting lets a task below it under the block take part", () => {
    const snapshot: TaskGraphSnapshot = {
      tasks: [
        task(1, { block: 10, dependencies: [3], position: 1 }),
        // Written elsewhere, set to 11; a block of project 10 sits below it,
        // with task 3 under that block.
        task(2, { set: 11, position: 2 }),
        task(3, { parent: 2, block: 10, position: 3 }),
      ],
      projects: projects(),
    };

    expect(projectSettingCycle(snapshot, 2, null)).toEqual({ cycleWith: 1 });
  });

  it("a change that takes a task out of the order makes no cycle", () => {
    const snapshot: TaskGraphSnapshot = {
      tasks: [
        task(1, { block: 10 }),
        task(2, { block: 10, dependencies: [1] }),
      ],
      projects: projects(),
    };

    expect(projectSettingCycle(snapshot, 2, 11)).toBeNull();
    expect(projectSettingCycle(snapshot, 1, 11)).toBeNull();
  });
});

describe("would a change to one task make a cycle", () => {
  it("none when the snapshot after makes no new cycle", () => {
    const before: TaskGraphSnapshot = { tasks: [task(1), task(2)] };
    const after: TaskGraphSnapshot = {
      tasks: [task(1), task(2, { parent: 1 })],
    };

    expect(changeCycle(before, after, 2)).toBeNull();
  });

  it("leaving a cycle that already stands is not refused", () => {
    // 1 and 2 depend on each other; 3, below 1, waits for 2 as 1 does.
    const cycle = [
      task(1, { dependencies: [2] }),
      task(2, { dependencies: [1] }),
    ];
    const before: TaskGraphSnapshot = {
      tasks: [...cycle, task(3, { parent: 1 })],
    };
    const after: TaskGraphSnapshot = { tasks: [...cycle, task(3)] };

    expect(changeCycle(before, after, 3)).toBeNull();
  });

  it("names the first task on the new cycle outside the changed one, in note order", () => {
    // 2 goes below 1, so waits for 3 as 1 does; 3 depends on 4 and 4 on 2.
    // 4 comes first in the notes.
    const tasks = [
      task(1, { dependencies: [3], position: 1 }),
      task(3, { dependencies: [4], position: 5 }),
      task(4, { dependencies: [2], position: 0 }),
    ];
    const before: TaskGraphSnapshot = {
      tasks: [...tasks, task(2, { position: 2 })],
    };
    const after: TaskGraphSnapshot = {
      tasks: [...tasks, task(2, { parent: 1, position: 2 })],
    };

    expect(changeCycle(before, after, 2)).toEqual({ cycleWith: 4 });
  });

  it("names the nearest new ancestor task depending on a task below the changed one", () => {
    // 2 and its subtask 3 go below 1, below 7; 1 and 7 both depend on 3.
    const above = [
      task(7, { dependencies: [3], position: 0 }),
      task(1, { parent: 7, dependencies: [3], position: 1 }),
    ];
    const before: TaskGraphSnapshot = {
      tasks: [
        ...above,
        task(2, { position: 2 }),
        task(3, { parent: 2, position: 3 }),
      ],
    };
    const after: TaskGraphSnapshot = {
      tasks: [
        ...above,
        task(2, { parent: 1, position: 2 }),
        task(3, { parent: 2, position: 3 }),
      ],
    };

    expect(changeCycle(before, after, 2)).toEqual({ cycleWith: 1 });
  });

  it("names the first other task on a cycle wholly below the changed one", () => {
    // A block of project 10 sits below task 2, holding 3 and 4; 3 depends on
    // 4. Once 10 is sequential, 4 waits for 3 (#278).
    const tasks = [
      task(2, { position: 1 }),
      task(3, { parent: 2, block: 10, dependencies: [4], position: 3 }),
      task(4, { parent: 2, block: 10, position: 4 }),
    ];
    const inBlock = (sequential: boolean): SnapshotProject => ({
      ...project(10, sequential),
      position: 2,
      parentId: 2,
    });

    expect(
      changeCycle(
        { tasks, projects: [inBlock(false)] },
        { tasks, projects: [inBlock(true)] },
        2,
      ),
    ).toEqual({ cycleWith: 3 });
  });
});
