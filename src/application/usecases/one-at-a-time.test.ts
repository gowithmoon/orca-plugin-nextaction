import { describe, expect, it } from "vitest";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { oneAtATime } from "./one-at-a-time";

/** A promise to resolve by hand, and whether `run` has started. */
function gate() {
  let open = () => {};
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open, opened };
}

describe("one at a time per task (#267)", () => {
  it("runs the second write on a task once the first is done", async () => {
    const repository = createInMemoryTaskRepository();
    const order: string[] = [];
    const first = gate();
    const a = oneAtATime(repository, 1, async () => {
      order.push("a starts");
      await first.opened;
      order.push("a ends");
    });
    const b = oneAtATime(repository, 1, async () => {
      order.push("b starts");
    });
    await Promise.resolve();
    expect(order).toEqual(["a starts"]);
    first.open();
    await Promise.all([a, b]);
    expect(order).toEqual(["a starts", "a ends", "b starts"]);
  });

  it("does not hold up writes on another task", async () => {
    const repository = createInMemoryTaskRepository();
    const first = gate();
    const a = oneAtATime(repository, 1, () => first.opened);
    let ranOther = false;
    await oneAtATime(repository, 2, async () => {
      ranOther = true;
    });
    expect(ranOther).toBe(true);
    first.open();
    await a;
  });

  it("runs the next write after one that failed, which still rejects", async () => {
    const repository = createInMemoryTaskRepository();
    const failed = oneAtATime(repository, 1, async () => {
      throw new Error("write failed");
    });
    const next = oneAtATime(repository, 1, async () => "written");
    await expect(failed).rejects.toThrow("write failed");
    expect(await next).toBe("written");
  });

  it("keeps the writes of separate repositories apart", async () => {
    const first = gate();
    const a = oneAtATime(createInMemoryTaskRepository(), 1, () => first.opened);
    let ran = false;
    await oneAtATime(createInMemoryTaskRepository(), 1, async () => {
      ran = true;
    });
    expect(ran).toBe(true);
    first.open();
    await a;
  });
});
