import { describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createInMemoryReminderCheckpoint } from "../../../tests/in-memory-reminder-checkpoint";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { createRecordingReminderNotifier } from "../../../tests/recording-reminder-notifier";
import { createCheckReminders } from "./check-reminders";

const at = (local: string) => new Date(`${local}+08:00`);
const list = (...moments: Date[]) =>
  ({ kind: "list", reminders: moments }) as const;
const running = () => false;

/** A checkpoint whose next `failures` writes throw, writing nothing. */
function failingCheckpoint(at: Date, failures: number) {
  const inner = createInMemoryReminderCheckpoint(at);
  let left = failures;
  return {
    ...inner,
    async write(next: Date) {
      if (left > 0) {
        left -= 1;
        throw new Error("setData failed");
      }
      await inner.write(next);
    },
  };
}

describe("check reminders (GLOSSARY: 提醒, 错过的提醒)", () => {
  it("notifies every reminder after the checkpoint up to now, once", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      text: "Call the bank",
      status: "waiting",
      reminders: list(at("2026-10-10T09:00:00"), at("2026-10-12T09:00:00")),
    });
    repository.addTask({
      id: 2,
      text: "Send the report",
      status: "todo",
      reminders: list(at("2026-10-11T09:00:00")),
    });
    const clock = createFixedClock(at("2026-10-12T10:00:00"));
    const notifier = createRecordingReminderNotifier();
    const checkReminders = createCheckReminders({
      repository,
      clock,
      checkpoint: createInMemoryReminderCheckpoint(at("2026-10-09T18:00:00")),
      notifier,
      stopped: running,
    });

    await checkReminders();
    clock.set(at("2026-10-12T10:05:00"));
    await checkReminders();

    expect(notifier.notices).toEqual([
      { taskId: 1, text: "Call the bank" },
      { taskId: 2, text: "Send the report" },
      { taskId: 1, text: "Call the bank" },
    ]);
  });

  it("without a checkpoint, starts from now and catches nothing up", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      text: "Call the bank",
      status: "todo",
      reminders: list(at("2026-10-11T09:00:00"), at("2026-10-12T10:00:00")),
    });
    const checkpoint = createInMemoryReminderCheckpoint(null);
    const notifier = createRecordingReminderNotifier();
    await createCheckReminders({
      repository,
      clock: createFixedClock(at("2026-10-12T10:00:00")),
      checkpoint,
      notifier,
      stopped: running,
    })();

    expect(notifier.notices).toEqual([]);
    expect(checkpoint.current()).toEqual(at("2026-10-12T10:00:00"));
  });

  it("writes the checkpoint as now and returns the next wake-up", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      status: "todo",
      reminders: list(at("2026-10-12T09:30:00"), at("2026-10-15T09:00:00")),
    });
    repository.addTask({
      id: 2,
      status: "done",
      reminders: list(at("2026-10-13T09:00:00")),
    });
    const checkpoint = createInMemoryReminderCheckpoint(
      at("2026-10-12T09:00:00"),
    );
    const checkReminders = createCheckReminders({
      repository,
      clock: createFixedClock(at("2026-10-12T10:00:00")),
      checkpoint,
      notifier: createRecordingReminderNotifier(),
      stopped: running,
    });

    expect(await checkReminders()).toEqual(at("2026-10-15T09:00:00"));
    expect(checkpoint.current()).toEqual(at("2026-10-12T10:00:00"));
  });

  it("returns none when no reminder is to come", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({ id: 1, status: "todo" });
    const checkReminders = createCheckReminders({
      repository,
      clock: createFixedClock(at("2026-10-12T10:00:00")),
      checkpoint: createInMemoryReminderCheckpoint(at("2026-10-12T09:00:00")),
      notifier: createRecordingReminderNotifier(),
      stopped: running,
    });

    expect(await checkReminders()).toBeNull();
  });

  it("notifies nothing and records nothing when the plugin stopped while it read (#258)", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      status: "todo",
      reminders: list(at("2026-10-12T09:30:00")),
    });
    let stopped = false;
    const checkpoint = createInMemoryReminderCheckpoint(
      at("2026-10-12T09:00:00"),
    );
    const notifier = createRecordingReminderNotifier();
    await createCheckReminders({
      repository: {
        ...repository,
        async queryTasks(filter) {
          const tasks = await repository.queryTasks(filter);
          stopped = true;
          return tasks;
        },
      },
      clock: createFixedClock(at("2026-10-12T10:00:00")),
      checkpoint,
      notifier,
      stopped: () => stopped,
    })();

    expect(notifier.notices).toEqual([]);
    expect(checkpoint.current()).toEqual(at("2026-10-12T09:00:00"));
  });

  it("does not notify again after the checkpoint could not be written (#259)", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      text: "Call the bank",
      status: "todo",
      reminders: list(at("2026-10-12T09:30:00")),
    });
    const clock = createFixedClock(at("2026-10-12T10:00:00"));
    const checkpoint = failingCheckpoint(at("2026-10-12T09:00:00"), 1);
    const notifier = createRecordingReminderNotifier();
    const checkReminders = createCheckReminders({
      repository,
      clock,
      checkpoint,
      notifier,
      stopped: running,
    });

    await expect(checkReminders()).rejects.toThrow("setData failed");
    clock.set(at("2026-10-12T10:01:00"));
    await checkReminders();

    expect(notifier.notices).toEqual([{ taskId: 1, text: "Call the bank" }]);
    expect(checkpoint.current()).toEqual(at("2026-10-12T10:01:00"));
  });

  it("keeps the checkpoint when the clock goes back an hour or less (#262)", async () => {
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      text: "Call the bank",
      status: "todo",
      reminders: list(at("2026-10-12T10:00:00")),
    });
    const clock = createFixedClock(at("2026-10-12T10:00:00"));
    const checkpoint = createInMemoryReminderCheckpoint(
      at("2026-10-12T09:00:00"),
    );
    const notifier = createRecordingReminderNotifier();
    const checkReminders = createCheckReminders({
      repository,
      clock,
      checkpoint,
      notifier,
      stopped: running,
    });

    await checkReminders();
    clock.set(at("2026-10-12T09:00:00"));
    await checkReminders();
    expect(checkpoint.current()).toEqual(at("2026-10-12T10:00:00"));
    clock.set(at("2026-10-12T10:00:00"));
    await checkReminders();

    expect(notifier.notices).toEqual([{ taskId: 1, text: "Call the bank" }]);
  });

  it("keeps starting from now after a clock put right, though the write failed (#262)", async () => {
    // Back from noon to 10:50; the checkpoint still reads noon on the retry
    // at 11:00, within an hour of it.
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      text: "Call the bank",
      status: "todo",
      reminders: list(at("2026-10-12T11:30:00")),
    });
    const clock = createFixedClock(at("2026-10-12T10:50:00"));
    const checkpoint = failingCheckpoint(at("2026-10-12T12:00:00"), 1);
    const notifier = createRecordingReminderNotifier();
    const checkReminders = createCheckReminders({
      repository,
      clock,
      checkpoint,
      notifier,
      stopped: running,
    });

    await expect(checkReminders()).rejects.toThrow("setData failed");
    clock.set(at("2026-10-12T11:00:00"));
    await checkReminders();
    expect(checkpoint.current()).toEqual(at("2026-10-12T11:00:00"));
    clock.set(at("2026-10-12T11:30:00"));
    await checkReminders();

    expect(notifier.notices).toEqual([{ taskId: 1, text: "Call the bank" }]);
  });

  it("starts again from now when the clock goes back more than an hour (#262)", async () => {
    // The clock was set a day ahead and put right: the checkpoint is not
    // left a day ahead, holding back every reminder until then.
    const repository = createInMemoryTaskRepository();
    repository.addTask({
      id: 1,
      text: "Call the bank",
      status: "todo",
      reminders: list(at("2026-10-12T10:30:00")),
    });
    const clock = createFixedClock(at("2026-10-12T10:00:00"));
    const checkpoint = createInMemoryReminderCheckpoint(
      at("2026-10-13T10:00:00"),
    );
    const notifier = createRecordingReminderNotifier();
    const checkReminders = createCheckReminders({
      repository,
      clock,
      checkpoint,
      notifier,
      stopped: running,
    });

    await checkReminders();
    expect(checkpoint.current()).toEqual(at("2026-10-12T10:00:00"));
    clock.set(at("2026-10-12T10:30:00"));
    await checkReminders();

    expect(notifier.notices).toEqual([{ taskId: 1, text: "Call the bank" }]);
  });
});
