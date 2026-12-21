// Which page of the review view shows (GLOSSARY: 回顾视图, #98), and a full
// review's progress (#99): its step and the steps opened.
// It lives in the plugin instance's memory, as the views' filters:
// switching views and closing the plugin panel keep it; unloading clears it
// (platform/panel-feature.ts), and it is never written with
// `plugins.setData`.
import type { Project } from "../../../domain/project/project";
import {
  emptyHandledInReview,
  type ReviewHandledSummary,
  type ReviewHandledTaskStep,
  recordHandledProject,
  recordHandledTask,
  summarizeHandledInReview,
} from "../../../domain/review/handled-in-review";
import type { FullReviewStepId } from "../../../domain/review/review-steps";
import type { Task } from "../../../domain/task/task";
import {
  createMemoryStore,
  type MemoryStore,
} from "../../components/memory-store";

export type ReviewPage =
  /** The entries: a full review, or only the tasks due for review. */
  | { readonly kind: "start" }
  /** Only the tasks due for review: their list and "Back", no step bar. */
  | { readonly kind: "dueForReview" }
  /** A full review (GLOSSARY: 完整回顾) under way. */
  | {
      readonly kind: "full";
      /** The step shown. */
      readonly step: FullReviewStepId;
      /** Every step shown so far in this full review, the current one too. */
      readonly opened: readonly FullReviewStepId[];
    };

const start: ReviewPage = { kind: "start" };

/** A recorder belongs to one full review, so late writes cannot reach the next. */
export interface ReviewHandling {
  recordTask(
    step: ReviewHandledTaskStep,
    task: Pick<Task, "id" | "text">,
  ): void;
  recordProject(project: Pick<Project, "id" | "text">): void;
}

export interface ReviewPageStore {
  readonly handled: Pick<
    MemoryStore<ReviewHandledSummary>,
    "current" | "subscribe"
  >;
  handling(): ReviewHandling | undefined;
  current(): ReviewPage;
  set(page: ReviewPage): void;
  /** Back to the start page; a full review under way is given up. */
  clear(): void;
  /**
   * A full review showing `step`: the one under way moves to it, its steps
   * opened kept; otherwise a new one starts there. Another view jumping here
   * uses it (#133).
   */
  openFullReviewStep(step: FullReviewStepId): void;
  /** Calls `listener` on every change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

export function createReviewPageStore(): ReviewPageStore {
  const store = createMemoryStore(start);
  const emptySummary = summarizeHandledInReview(emptyHandledInReview);
  const handled = createMemoryStore(emptySummary);
  let handling: ReviewHandling | undefined;

  const set = (page: ReviewPage) => {
    if (page.kind !== "full") {
      handling = undefined;
      handled.set(emptySummary);
    } else if (handling === undefined) {
      let record = emptyHandledInReview;
      const update = (next: typeof record) => {
        if (handling !== session || next === record) return;
        record = next;
        handled.set(summarizeHandledInReview(record));
      };
      const session: ReviewHandling = {
        recordTask: (step, task) =>
          update(recordHandledTask(record, step, task)),
        recordProject: (project) =>
          update(recordHandledProject(record, project)),
      };
      handling = session;
    }
    store.set(page);
  };

  return {
    ...store,
    set,
    handled,
    handling: () => handling,
    clear: () => set(start),
    openFullReviewStep(step) {
      const page = store.current();
      const opened = page.kind === "full" ? page.opened : [];
      set({
        kind: "full",
        step,
        opened: opened.includes(step) ? opened : [...opened, step],
      });
    },
  };
}
