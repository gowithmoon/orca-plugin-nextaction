// Use case: write the AI summary (GLOSSARY: AI 小结, #205): the AI writes a
// summary of what the user handled in this review, look back, and the
// review's current lists, streamed as it comes (ADR 0026).

import type {
  ReviewHandledStepId,
  ReviewHandledSummary,
} from "../../domain/review/handled-in-review";
import { logicalDay } from "../../domain/time/logical-day";
import type { ReadPromptContext } from "../ai/prompt-context";
import {
  pad,
  type SummaryMaterial,
  type SummaryPartNames,
  type SummaryTask,
  summaryMessages,
} from "../ai/prompts";
import type { AiChat } from "../ports/ai-chat";
import type { DayBoundarySetting } from "../ports/day-boundary-setting";
import { hasProjectProblem } from "./project-nodes";
import type { ReadReview, ReadReviewResult } from "./read-review";

/**
 * Streams the AI summary's text. Fails with `AiRequestFailedError` when the
 * AI gives no text at all, and with `AiCancelledError` once `signal` aborts.
 */
export type WriteAiSummary = (signal: AbortSignal) => AsyncIterable<string>;

/** A listed task as the summary gives it: its text and its project. */
function summaryTask(item: {
  readonly task: { readonly text: string };
  readonly project: { readonly text: string } | null;
}): SummaryTask {
  return { text: item.task.text, project: item.project?.text ?? null };
}

/** A moment as the user's local date and time, "YYYY-MM-DD HH:MM". */
function localMoment(at: Date): string {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}

/** The summary's material, from the read review and the current session. */
function summaryMaterial(
  read: ReadReviewResult,
  boundary: Parameters<typeof logicalDay>[1],
  handled: SummaryMaterial["handled"],
): SummaryMaterial {
  const { lookBack } = read.steps;
  const entries = [...lookBack.entries]
    // The earliest first, as a period reads.
    .reverse()
    .map((entry) => ({
      kind: entry.kind,
      ...summaryTask(entry),
      on: logicalDay(entry.at, boundary),
    }));
  const strip = ({ kind: _kind, ...task }: (typeof entries)[number]) => task;
  return {
    handled,
    since: localMoment(lookBack.since),
    done: entries.filter((entry) => entry.kind === "completion").map(strip),
    skipped: entries.filter((entry) => entry.kind === "skip").map(strip),
    // Read with nothing kept, so every one listed is still not done.
    plannedNotDone: lookBack.items.map(summaryTask),
    created: lookBack.created.map(summaryTask),
    overdue: read.steps.overdue.items.map((item) => ({
      ...summaryTask(item),
      due: item.dueOn,
    })),
    dueSoon: read.steps.dueSoon.items.map((item) => ({
      ...summaryTask(item),
      due: item.dueOn,
    })),
    waiting: read.steps.waiting.items.map(summaryTask),
    // The projects step's (#161): lacking a next action, without recent
    // progress, or overdue (#201 AI 小结), or due for review (#276).
    projects:
      read.projects.kind === "projects"
        ? read.projects.groups
            .flatMap((group) => group.projects)
            .filter(hasProjectProblem)
            .map((node) => ({
              text: node.project.text,
              noNextAction: node.noNextAction,
              noProgress: node.noProgressDays !== null,
              overdue: node.overdue,
              dueForReview: node.dueForReview,
            }))
        : [],
    dueForReview: read.steps.dueForReview.total,
  };
}

export function createWriteAiSummary(deps: {
  readReview: ReadReview;
  readHandled: () => ReviewHandledSummary;
  handledStepText: (step: ReviewHandledStepId, count: number) => string;
  chat: AiChat;
  /** For the logical days the completions and skips were on. */
  dayBoundary: DayBoundarySetting;
  /** Today, the interface language and the AI instructions, per request. */
  promptContext: ReadPromptContext;
  /** The two parts' names in the interface language: "这段时间", "值得留意". */
  partNames: SummaryPartNames;
}): WriteAiSummary {
  return async function* (signal) {
    const boundary = deps.dayBoundary.current();
    const handled = deps.readHandled().steps.map(({ step, count, names }) => ({
      countText: deps.handledStepText(step, count),
      names,
    }));
    const [read, context] = await Promise.all([
      deps.readReview(),
      deps.promptContext(),
    ]);
    yield* deps.chat.stream(
      summaryMessages(
        summaryMaterial(read, boundary, handled),
        context,
        deps.partNames,
      ),
      signal,
    );
  };
}
