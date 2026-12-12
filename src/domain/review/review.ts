// Reviewing single tasks and projects (GLOSSARY: 回顾周期, 指定回顾日, 需要回顾,
// 标记已回顾). One set of rules for both (#274): they depend only on the
// review plan and on whether the task or project is done. Pure: today's
// logical day is passed in; whole-day arithmetic comes from `domain/time`.
import type { ProjectStatus } from "../project/project";
import {
  dayOfMonthIn,
  nextInMonths,
  nextOccurrence,
  type WeekPlacement,
} from "../recurrence/recurrence";
import type { CalendarDate, TaskStatus } from "../task/task";
import {
  addDays,
  compareDays,
  dayOfWeek,
  daysInMonth,
  monthsAfter,
} from "../time/calendar-days";

/** The units a review interval counts in. */
export const reviewUnits = ["day", "week", "month"] as const;
export type ReviewUnit = (typeof reviewUnits)[number];

/**
 * The largest `every` a review interval can have (GLOSSARY: 回顾周期,
 * #264), as a recurrence rule's interval.
 */
export const maxReviewEvery = 999;

/**
 * How often a task is to be reviewed: every `every` units, on the review
 * placement chosen for the unit (GLOSSARY: 回顾周期, #105). Days have no
 * placement.
 */
export type ReviewInterval =
  | {
      /** A whole number from 1 to `maxReviewEvery`. */
      readonly every: number;
      readonly unit: "day";
    }
  | {
      readonly every: number;
      readonly unit: "week";
      readonly placement?: WeekPlacement;
    }
  | {
      readonly every: number;
      readonly unit: "month";
      readonly placement?: ReviewMonthPlacement;
    };

/**
 * Where in a month a monthly review interval falls (回顾落点): a day of the
 * month (1–31), the last day of the month, or the last weekday of the month
 * (GLOSSARY: 工作日; Monday to Friday, holidays not known).
 */
export type ReviewMonthPlacement =
  | { readonly kind: "dayOfMonth"; readonly day: number }
  | { readonly kind: "lastDayOfMonth" }
  | { readonly kind: "lastWeekdayOfMonth" };

/** The placement's day in a month, or none when the month does not have it. */
function reviewDayInMonth(
  year: number,
  month: number,
  placement: ReviewMonthPlacement,
): readonly CalendarDate[] {
  if (placement.kind === "dayOfMonth") {
    return dayOfMonthIn(year, month, placement.day);
  }
  if (placement.kind === "lastDayOfMonth") {
    return dayOfMonthIn(year, month, "last");
  }
  // The last day, moved back to Friday when it is a Saturday or Sunday.
  const last = { year, month, day: daysInMonth(year, month) };
  const weekday = dayOfWeek(last);
  return [weekday <= 5 ? last : addDays(last, 5 - weekday)];
}

/**
 * A task's or project's review plan: its review interval, the logical day it
 * was last marked reviewed, and its review-on day, each optional. A block
 * that is both a task and a project has one of each, apart (GLOSSARY: 回顾周
 * 期).
 */
export interface ReviewPlan {
  readonly interval: ReviewInterval | null;
  readonly lastReviewed: CalendarDate | null;
  readonly reviewOn: CalendarDate | null;
}

/**
 * What a task's or project's review plan reads as. `none`: nothing stored. `unreadable`:
 * something is stored that this plugin cannot read (an unknown version, a
 * value out of range); it is kept as it is and cannot be written.
 */
export type ReviewRead =
  | { readonly kind: "none" }
  | { readonly kind: "plan"; readonly plan: ReviewPlan }
  | { readonly kind: "unreadable"; readonly reason: string };

/** What a task reads as without a review plan. */
export const noReview: ReviewRead = { kind: "none" };

/** A review plan this plugin reads: none, or a plan. */
export type ReadableReview = Exclude<ReviewRead, { kind: "unreadable" }>;

/**
 * What the user sets in the task panel or the project panel: the review
 * interval and the review-on day. The last reviewed day is not theirs to set.
 */
export interface ReviewSetting {
  readonly interval: ReviewInterval | null;
  readonly reviewOn: CalendarDate | null;
}

/**
 * The review plan to write when the user sets `setting` over `current` on
 * the logical day `today`.
 */
export function planSetReview(
  current: ReadableReview,
  setting: ReviewSetting,
  today: CalendarDate,
): ReviewPlan {
  const before = current.kind === "plan" ? current.plan : null;
  const lastReviewed =
    setting.interval && !before?.interval
      ? today
      : (before?.lastReviewed ?? null);
  return {
    interval: setting.interval,
    lastReviewed,
    reviewOn: setting.reviewOn,
  };
}

/**
 * Why a task or project cannot be marked reviewed: it has neither a review
 * interval nor a review-on day, or it is done.
 */
export type NotMarkableReason = "no-plan" | "done";

/**
 * Marking `subject` (a task or a project) reviewed on the logical day
 * `today` (GLOSSARY: 标记已回顾): today becomes the last reviewed day and the
 * review-on day is cleared. One not yet due can be marked early. A review
 * plan this plugin cannot read is refused as no plan here; the caller
 * reports it as unreadable.
 */
export function planMarkReviewed(
  subject: Reviewed,
  today: CalendarDate,
):
  | { readonly kind: "markable"; readonly plan: ReviewPlan }
  | { readonly kind: "refused"; readonly reason: NotMarkableReason } {
  const reason = notMarkableReason(subject);
  if (reason !== null || subject.review.kind !== "plan") {
    return { kind: "refused", reason: reason ?? "no-plan" };
  }
  const { interval } = subject.review.plan;
  return {
    kind: "markable",
    plan: { interval, lastReviewed: today, reviewOn: null },
  };
}

/**
 * Why `subject` (a task or a project) cannot be marked reviewed, or `null`
 * when it can (`planMarkReviewed`). A review plan this plugin cannot read
 * counts as no plan.
 */
export function notMarkableReason(subject: Reviewed): NotMarkableReason | null {
  if (!hasReviewPlan(subject.review)) return "no-plan";
  if (subject.status === "done") return "done";
  return null;
}

/**
 * Whether `review` sets a review interval or a review-on day (GLOSSARY: 回顾
 * 周期, 指定回顾日). A review plan this plugin cannot read sets neither, and
 * so does one left with only its last reviewed day.
 */
export function hasReviewPlan(review: ReviewRead): boolean {
  return (
    review.kind === "plan" &&
    (review.plan.interval !== null || review.plan.reviewOn !== null)
  );
}

/**
 * What the review rules read of a task or a project: its review plan, and
 * its status, of which only whether it is done counts (a task's status or a
 * project's project status, both have `done`).
 */
export interface Reviewed {
  readonly status: TaskStatus | ProjectStatus;
  readonly review: ReviewRead;
}

/**
 * Whether the task or project is due for review on the logical day `today`
 * (GLOSSARY: 需要回顾).
 */
export function isDueForReview(
  subject: Reviewed,
  today: CalendarDate,
): boolean {
  // Done tasks and projects never are; every other status is, waiting and
  // someday included, paused projects too, and so are tasks in a parked
  // subtree (GLOSSARY: 搁置子树).
  if (subject.status === "done" || subject.review.kind !== "plan") return false;
  const day = reviewDueDay(subject.review.plan);
  return day !== null && compareDays(day, today) <= 0;
}

/**
 * The day the task comes due for review: its next review day or its review-on
 * day, whichever is earlier (neither puts the other off). None without
 * either.
 */
export function reviewDueDay(plan: ReviewPlan): CalendarDate | null {
  const next = nextReviewDay(plan);
  const on = plan.reviewOn;
  if (next === null) return on;
  if (on === null) return next;
  return compareDays(next, on) <= 0 ? next : on;
}

/**
 * The day the review interval comes round again: the last reviewed day plus
 * one interval. None without an interval or a last reviewed day.
 */
export function nextReviewDay(plan: ReviewPlan): CalendarDate | null {
  const { interval, lastReviewed } = plan;
  if (!interval || !lastReviewed) return null;
  switch (interval.unit) {
    case "day":
      return addDays(lastReviewed, interval.every);
    case "week":
      if (interval.placement) {
        return nextOccurrence(
          {
            interval: interval.every,
            unit: "week",
            placement: interval.placement,
          },
          lastReviewed,
        );
      }
      return addDays(lastReviewed, 7 * interval.every);
    case "month": {
      const { placement } = interval;
      if (placement) {
        // Months without that day are skipped, as for a recurrence rule.
        return nextInMonths(lastReviewed, interval.every, (year, month) =>
          reviewDayInMonth(year, month, placement),
        );
      }
      const { year, month } = monthsAfter(
        lastReviewed.year,
        lastReviewed.month,
        interval.every,
      );
      // A month without that day takes its last day (January 31 → February 28).
      return {
        year,
        month,
        day: Math.min(lastReviewed.day, daysInMonth(year, month)),
      };
    }
  }
}
