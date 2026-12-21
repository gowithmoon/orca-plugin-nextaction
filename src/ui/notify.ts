// Telling the user what happened (docs/ARCHITECTURE.md §4 错误处理: errors are
// caught in ui and reported with orca.notify). Verified by hand in Orca.
import { AiRequestFailedError } from "../application/ports/ai-chat";
import {
  NoNotePanelError,
  NotAProjectError,
  TaskFeaturesPausedError,
} from "../application/ports/task-repository";
import type { ChangeStatus } from "../application/usecases/change-status";
import { CompletionHistoryUnreadableError } from "../application/usecases/completion-history-unreadable-error";
import {
  DependencyCycleError,
  type RefusedCycle,
} from "../application/usecases/dependency-cycle-error";
import { NotMarkableError } from "../application/usecases/mark-reviewed";
import { MyDayUnreadableError } from "../application/usecases/my-day-unreadable-error";
import { RecurrenceUnreadableError } from "../application/usecases/recurrence-unreadable-error";
import { RemindersUnreadableError } from "../application/usecases/reminders-unreadable-error";
import { ReviewUnreadableError } from "../application/usecases/review-unreadable-error";
import { PastReminderError } from "../application/usecases/set-reminders";
import { NoNextOccurrenceError } from "../domain/recurrence/recurrence";
import type { CalendarDate, TaskId, TaskStatus } from "../domain/task/task";
import { describeError } from "../shared/describe-error";
import { t } from "../shared/l10n/l10n";
import { formatDate, shownText } from "./components/format";
import { readFailureText } from "./components/read-failure";

export type Notify = (
  type: "info" | "success" | "warn" | "error",
  message: string,
) => void;

/** Notices titled with the plugin's name. */
export function createNotify(pluginName: string): Notify {
  return (type, message) => orca.notify(type, message, { title: pluginName });
}

/**
 * Why a recurring task did not advance: its rule lays out no next occurrence
 * from the day it counts from (#265). From the task's dates, changing them
 * may help; from the day it is done (after completion, or without dates),
 * another day may. Shared by completing, resuming and the repair of a task
 * not advanced.
 */
function noNextOccurrenceText(error: NoNextOccurrenceError): string {
  return error.countedFrom.date === "event"
    ? t(
        "Its recurrence rule has no next occurrence counted from the day it is done. Change the rule, or do it on another day.",
      )
    : t(
        "Its recurrence rule has no next occurrence after the task's dates. Change the rule or the dates.",
      );
}

/** What the user is told while task features are paused. */
export function pausedText(): string {
  return t("Task features are paused. Check the task tag setting.");
}

/**
 * What an AI window or step shows when its request failed: `failed(reason)`
 * unless it got no reply or task features are paused. Orca has already told
 * the user about a request that got no reply ("Error calling AI", orca-ai),
 * so nothing is notified again: the text says where to look.
 */
export function aiFailureText(
  error: unknown,
  failed: (reason: string) => string,
): string {
  if (error instanceof AiRequestFailedError) {
    return t(
      "The AI did not answer. Check that the AI chat is set up in Orca's settings, then try again.",
    );
  }
  if (error instanceof TaskFeaturesPausedError) return pausedText();
  return failed(describeError(error));
}

/**
 * Tells the user why an action failed: a warning with `paused` while task
 * features are paused, otherwise an error with `failed(reason)`.
 */
export function notifyFailure(
  notify: Notify,
  error: unknown,
  messages: { paused: string; failed: (reason: string) => string },
): void {
  if (error instanceof TaskFeaturesPausedError) {
    notify("warn", messages.paused);
  } else if (error instanceof DependencyCycleError) {
    notify("warn", refusedCycleText(error.cycle));
  } else if (error instanceof NoNextOccurrenceError) {
    notify("warn", noNextOccurrenceText(error));
  } else if (error instanceof NoNotePanelError) {
    notify(
      "warn",
      t(
        "Open a journal or page first: Orca saves changes to tasks through a note panel.",
      ),
    );
  } else {
    notify("error", messages.failed(describeError(error)));
  }
}

/** Why a write was refused for making a dependency cycle (#60). */
export function refusedCycleText(cycle: RefusedCycle): string {
  switch (cycle.kind) {
    case "dependencies":
      return t(
        "Not added: depending on ${tasks} would make a dependency cycle.",
        {
          tasks: cycle.targets
            .map((task) => shownText(task).text)
            .join(t(", ")),
        },
      );
    case "sequential":
      return t(
        "Sequential not switched on: ${waiting} would wait for ${waitingFor}, which already waits for it, making a dependency cycle.",
        {
          waiting: shownText(cycle.waiting).text,
          waitingFor: shownText(cycle.waitingFor).text,
        },
      );
    case "move":
      return t(
        "Not moved: there, ${moved} and ${cycleWith} would wait for each other, making a dependency cycle.",
        {
          moved: shownText(cycle.moved).text,
          cycleWith: shownText(cycle.cycleWith).text,
        },
      );
    case "project":
      return t(
        "Project not changed: ${task} and ${cycleWith} would wait for each other, making a dependency cycle.",
        {
          task: shownText(cycle.task).text,
          cycleWith: shownText(cycle.cycleWith).text,
        },
      );
  }
}

/**
 * Tells the user why an action on a task failed (the task menu, the plugin
 * panel, the task panel), with the shared paused notice.
 */
export function notifyActionFailure(
  notify: Notify,
  error: unknown,
  failed: (reason: string) => string,
): void {
  notifyFailure(notify, error, { paused: pausedText(), failed });
}

/**
 * Tells where a recurring task went once it advanced (GLOSSARY: 安排下一次):
 * its icon shows todo again, so the next occurrence is told (#95), beside
 * `on`, the logical day it advanced. `next` being `null`, this was its last
 * occurrence (#89): the task stays done, its rule removed. Shared by
 * completing, resuming and the repair of a task not advanced.
 */
export function notifyAdvanced(
  notify: Notify,
  advance:
    | { readonly next: CalendarDate; readonly on: CalendarDate }
    | { readonly next: null },
): void {
  if (advance.next === null) {
    notify("success", t("Recurrence ended"));
    return;
  }
  notify(
    "success",
    t("Next: ${date}", { date: formatDate(advance.next, advance.on) }),
  );
}

/**
 * Tells the user why advancing a recurring task failed: its rule or its
 * completion history cannot be read (kept as they are), each with its own
 * text, else as `notifyActionFailure` does. Shared by completing and
 * skipping.
 */
export function notifyAdvanceFailure(
  notify: Notify,
  error: unknown,
  texts: {
    recurrenceUnreadable: (reason: string) => string;
    historyUnreadable: () => string;
    failed: (reason: string) => string;
  },
): void {
  if (error instanceof RecurrenceUnreadableError) {
    notify("error", texts.recurrenceUnreadable(error.reason));
  } else if (error instanceof CompletionHistoryUnreadableError) {
    notify("error", texts.historyUnreadable());
  } else {
    notifyActionFailure(notify, error, texts.failed);
  }
}

/**
 * Changes the status and reports a failure; success says nothing (the icon
 * changes), except for a recurring task that advanced or ended
 * (`notifyAdvanced`). Never throws. Shared by the task menu, the task card
 * and the task panel. `onChanged` runs once the status changed: not when the
 * task already had it, nor on a failure.
 */
export async function changeStatusReporting(
  changeStatus: ChangeStatus,
  notify: Notify,
  id: TaskId,
  status: TaskStatus,
  onChanged?: () => void,
): Promise<void> {
  try {
    const result = await changeStatus(id, status);
    if (result.kind !== "unchanged") onChanged?.();
    if (result.kind === "advanced") {
      notifyAdvanced(notify, { next: result.next, on: result.completedOn });
    } else if (result.kind === "ended") {
      notifyAdvanced(notify, { next: null });
    }
  } catch (error) {
    notifyAdvanceFailure(notify, error, {
      recurrenceUnreadable: (reason) =>
        t(
          "Could not mark the task done: its recurrence rule cannot be read (${reason}) and is kept as it is.",
          { reason: readFailureText(reason) },
        ),
      historyUnreadable: () =>
        t(
          "Could not mark the task done: its completion history cannot be read and is kept as it is.",
        ),
      failed: (reason) =>
        t("Could not change the status: ${reason}", { reason }),
    });
  }
}

/**
 * Tells the user why marking a task reviewed failed: it cannot be marked
 * (the notes changed since the menu was shown), its review plan cannot be
 * read, or as `notifyActionFailure` does. Shared by the task menu and the
 * task panel.
 */
export function notifyMarkReviewedFailure(
  notify: Notify,
  error: unknown,
): void {
  if (error instanceof NotMarkableError) {
    notify(
      "warn",
      error.reason === "done"
        ? t("Not marked reviewed: the task is done.")
        : t(
            "Not marked reviewed: the task has no review interval or review-on day.",
          ),
    );
    return;
  }
  notifyReviewFailure(
    notify,
    error,
    (reason) =>
      t(
        "Could not mark reviewed: its review plan cannot be read (${reason}) and is kept as it is.",
        { reason: readFailureText(reason) },
      ),
    (reason) => t("Could not mark reviewed: ${reason}", { reason }),
  );
}

/**
 * Tells the user why setting a review plan failed: it cannot be read, or as
 * `notifyActionFailure` does.
 */
export function notifySetReviewFailure(notify: Notify, error: unknown): void {
  notifyReviewFailure(
    notify,
    error,
    (reason) =>
      t(
        "Could not save the review: its review plan cannot be read (${reason}) and is kept as it is.",
        { reason: readFailureText(reason) },
      ),
    (reason) => t("Could not save the change: ${reason}", { reason }),
  );
}

/**
 * Tells the user why marking a project reviewed failed (#274): the block is
 * no longer a project, it cannot be marked (the notes changed since the menu
 * was shown), its review plan cannot be read, or as `notifyActionFailure`
 * does. Shared by the project menu and the project panel.
 */
export function notifyMarkProjectReviewedFailure(
  notify: Notify,
  error: unknown,
): void {
  if (error instanceof NotMarkableError) {
    notify(
      "warn",
      error.reason === "done"
        ? t("Not marked reviewed: the project is done.")
        : t(
            "Not marked reviewed: the project has no review interval or review-on day.",
          ),
    );
    return;
  }
  if (error instanceof NotAProjectError) {
    notify("warn", t("Nothing changed: the block is no longer a project."));
    return;
  }
  notifyMarkReviewedFailure(notify, error);
}

/**
 * Tells the user why setting a project's review plan failed (#274): the
 * block is no longer a project, or as `notifySetReviewFailure` does.
 */
export function notifySetProjectReviewFailure(
  notify: Notify,
  error: unknown,
): void {
  if (error instanceof NotAProjectError) {
    notify("warn", t("Nothing changed: the block is no longer a project."));
    return;
  }
  notifySetReviewFailure(notify, error);
}

/**
 * Tells the user why saving a task's reminders (#107) failed: a reminder in
 * the past, reminders that cannot be read, or anything else as
 * `notifyActionFailure` does.
 */
export function notifySetRemindersFailure(
  notify: Notify,
  error: unknown,
): void {
  if (error instanceof PastReminderError) {
    notify("warn", t("A reminder cannot be set in the past."));
    return;
  }
  if (error instanceof RemindersUnreadableError) {
    notify(
      "error",
      t(
        "Could not save the reminders: they cannot be read (${reason}) and are kept as they are.",
        { reason: readFailureText(error.reason) },
      ),
    );
    return;
  }
  notifyActionFailure(notify, error, (reason) =>
    t("Could not save the change: ${reason}", { reason }),
  );
}

/**
 * The review notifiers' shared part: a review plan that cannot be read is
 * told with `unreadable`, anything else as `notifyActionFailure` does with
 * `failed`.
 */
function notifyReviewFailure(
  notify: Notify,
  error: unknown,
  unreadable: (reason: string) => string,
  failed: (reason: string) => string,
): void {
  if (error instanceof ReviewUnreadableError) {
    notify("error", unreadable(error.reason));
    return;
  }
  notifyActionFailure(notify, error, failed);
}

/**
 * Tells the user why adding to or removing from My Day failed, with the
 * shared paused notice. Shared by the task menu and the My Day view.
 */
export function notifyMyDayFailure(notify: Notify, error: unknown): void {
  if (error instanceof MyDayUnreadableError) {
    notify(
      "error",
      t(
        "Could not change My Day: this task's My Day entries cannot be read (${reason}) and are kept as they are.",
        { reason: readFailureText(error.reason) },
      ),
    );
    return;
  }
  notifyActionFailure(notify, error, (reason) =>
    t("Could not change My Day: ${reason}", { reason }),
  );
}
