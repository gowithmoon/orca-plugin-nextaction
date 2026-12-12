import { describe, expect, it } from "vitest";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { DependencyCycleError } from "./dependency-cycle-error";
import { createSetProjectOfTask } from "./set-project-of-task";

function setup() {
  const repository = createInMemoryTaskRepository();
  const setProjectOfTask = createSetProjectOfTask({ repository });
  /** The project task `id` sets for itself, as the task graph reads it. */
  const setting = async (id: number) =>
    (await repository.readTaskGraph()).tasks.find((t) => t.task.id === id)
      ?.projectSetting?.target ?? null;
  return { repository, setProjectOfTask, setting };
}

describe("set the project of a task", () => {
  it("sets a project on a task with none, in one write", async () => {
    const { repository, setProjectOfTask, setting } = setup();
    repository.addProject({ id: 10, text: "Move house" });
    repository.addTask({ id: 1 });

    await setProjectOfTask(1, 10);

    expect(await setting(1)).toBe(10);
    expect(repository.writeCount()).toBe(1);
  });

  it("changes the project, the old one no longer set", async () => {
    const { repository, setProjectOfTask, setting } = setup();
    repository.addProject({ id: 10, text: "Move house" });
    repository.addProject({ id: 11, text: "Year-end trip" });
    repository.addTask({ id: 1 }, { project: [10] });

    await setProjectOfTask(1, 11);

    expect(await setting(1)).toBe(11);
  });

  it("clears the project", async () => {
    const { repository, setProjectOfTask } = setup();
    repository.addProject({ id: 10 });
    repository.addTask({ id: 1 }, { project: [10] });

    await setProjectOfTask(1, null);

    const graph = await repository.readTaskGraph();
    expect(graph.tasks[0]?.projectSetting).toBeUndefined();
    expect(repository.writeCount()).toBe(1);
  });

  it("an edit replaces a stale setting in the same write", async () => {
    const { repository, setProjectOfTask, setting } = setup();
    // 7 had its project tag removed in Orca: the setting is stale.
    repository.addBlock(7);
    repository.addProject({ id: 10 });
    repository.addTask({ id: 1 }, { project: [7] });

    await setProjectOfTask(1, 10);

    expect(await setting(1)).toBe(10);
    expect(repository.writeCount()).toBe(1);
  });

  it("a block that is no longer a project clears the setting instead", async () => {
    const { repository, setProjectOfTask } = setup();
    repository.addBlock(7);
    repository.addProject({ id: 10 });
    repository.addTask({ id: 1 }, { project: [10] });

    await setProjectOfTask(1, 7);

    const graph = await repository.readTaskGraph();
    expect(graph.tasks[0]?.projectSetting).toBeUndefined();
  });

  it("a task that is also a project is not its own project", async () => {
    const { repository, setProjectOfTask } = setup();
    repository.addTask({ id: 1 });
    repository.addProject({ id: 1 });

    await setProjectOfTask(1, 1);

    const graph = await repository.readTaskGraph();
    expect(graph.tasks[0]?.projectSetting).toBeUndefined();
  });

  it("refuses a change that would make a cycle in a sequential project's order (ADR 0030), naming the two, writing nothing", async () => {
    const { repository, setProjectOfTask, setting } = setup();
    repository.addProject({ id: 10, text: "Move house", sequential: true });
    repository.addProject({ id: 11, text: "Year-end trip" });
    repository.addTask(
      { id: 1, text: "Pack", dependencies: [2] },
      { parentId: 10 },
    );
    // Under the block of 10 but set to 11: it takes no part in 10's order.
    repository.addTask(
      { id: 2, text: "Clean" },
      { parentId: 10, project: [11] },
    );

    for (const project of [null, 10]) {
      const refused = setProjectOfTask(2, project);
      await expect(refused).rejects.toBeInstanceOf(DependencyCycleError);
      await expect(refused).rejects.toMatchObject({
        cycle: {
          kind: "project",
          task: { id: 2, text: "Clean" },
          cycleWith: { id: 1, text: "Pack" },
        },
      });
    }
    // A block no longer a project is written as clearing: refused as well.
    repository.addBlock(7);
    await expect(setProjectOfTask(2, 7)).rejects.toBeInstanceOf(
      DependencyCycleError,
    );
    expect(await setting(2)).toBe(11);
    expect(repository.writeCount()).toBe(0);
  });

  it("writes a change making no cycle in a sequential project's order, in one write", async () => {
    const { repository, setProjectOfTask, setting } = setup();
    repository.addProject({ id: 10, sequential: true });
    repository.addProject({ id: 11 });
    repository.addTask({ id: 1 }, { parentId: 10 });
    repository.addTask({ id: 2, dependencies: [1] }, { parentId: 10 });

    await setProjectOfTask(2, 11);

    expect(await setting(2)).toBe(11);
    expect(repository.writeCount()).toBe(1);
  });
});
