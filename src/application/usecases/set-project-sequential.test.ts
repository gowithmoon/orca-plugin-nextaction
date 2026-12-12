import { describe, expect, it } from "vitest";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { NotAProjectError } from "../ports/task-repository";
import { DependencyCycleError } from "./dependency-cycle-error";
import { createSetProjectSequential } from "./set-project-sequential";

describe("set project sequential (ADR 0030)", () => {
  it("switches sequential on and off, one write each, leaving the rest as it is", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10, status: "active", importance: 6 });
    const setProjectSequential = createSetProjectSequential({ repository });

    await setProjectSequential(10, true);
    expect(await repository.getProject(10)).toMatchObject({
      sequential: true,
      status: "active",
      importance: 6,
    });

    await setProjectSequential(10, false);
    expect((await repository.getProject(10))?.sequential).toBe(false);
    expect(repository.writeCount()).toBe(2);
  });

  it("switches it on for a project without project root tasks", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10 });
    const setProjectSequential = createSetProjectSequential({ repository });

    await setProjectSequential(10, true);

    expect((await repository.getProject(10))?.sequential).toBe(true);
  });

  it("leaves the task on a block that is both a task and a project as it is", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 10, status: "todo" });
    repository.addProject({ id: 10 });
    const setProjectSequential = createSetProjectSequential({ repository });

    await setProjectSequential(10, true);

    expect((await repository.getProject(10))?.sequential).toBe(true);
    expect((await repository.getTask(10))?.sequential).toBe(false);
  });

  it("refuses to switch it on when it would make a cycle, naming the two, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10, text: "Move house" });
    repository.addTask(
      { id: 1, text: "Pack", dependencies: [2] },
      { parentId: 10 },
    );
    repository.addTask({ id: 2, text: "Clean" }, { parentId: 10 });
    const setProjectSequential = createSetProjectSequential({ repository });

    const refused = setProjectSequential(10, true);

    await expect(refused).rejects.toBeInstanceOf(DependencyCycleError);
    await expect(refused).rejects.toMatchObject({
      cycle: {
        kind: "sequential",
        waiting: { id: 2, text: "Clean" },
        waitingFor: { id: 1, text: "Pack" },
      },
    });
    expect((await repository.getProject(10))?.sequential).toBe(false);
    expect(repository.writeCount()).toBe(0);
  });

  it("switching it off is never refused", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10, sequential: true });
    repository.addTask({ id: 1, dependencies: [2] }, { parentId: 10 });
    repository.addTask({ id: 2 }, { parentId: 10 });
    const setProjectSequential = createSetProjectSequential({ repository });

    await setProjectSequential(10, false);

    expect((await repository.getProject(10))?.sequential).toBe(false);
  });

  it("fails on a block that is not a project, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 1 });
    const setProjectSequential = createSetProjectSequential({ repository });

    await expect(setProjectSequential(1, true)).rejects.toBeInstanceOf(
      NotAProjectError,
    );
    expect(repository.writeCount()).toBe(0);
  });

  it("fails while the project tag is paused, writing nothing", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addProject({ id: 10 });
    repository.pauseProjectTag(true);
    const setProjectSequential = createSetProjectSequential({ repository });

    await expect(setProjectSequential(10, true)).rejects.toThrow();
    await expect(setProjectSequential(10, false)).rejects.toThrow();
    expect(repository.writeCount()).toBe(0);
  });
});
