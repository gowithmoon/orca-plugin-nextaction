import { describe, expect, it } from "vitest";
import { t } from "../../shared/l10n/l10n";
import { applyShareEdits } from "./share-edits";
import { shareJournalParts } from "./share-journal-parts";
import type { ReviewShareSnapshot } from "./share-snapshot";
import { formatShareText } from "./share-text";

const snapshot: ReviewShareSnapshot = {
  kind: "review",
  defaultTitle: "Review · 2026/10/14",
  date: { year: 2026, month: 10, day: 14 },
  generatedAt: new Date("2026-10-14T09:00:00Z"),
  period: { first: { year: 2026, month: 10, day: 7 }, days: 7 },
  handledTasks: 2,
  completedTasks: 15,
  handledSteps: [{ step: "overdue", count: 2 }],
  aiSummary: "Edited summary.\nSecond line.",
  sections: [
    {
      items: Array.from({ length: 14 }, (_, index) => ({
        taskId: index + 1,
        name: `Task ${index + 1}`,
        mark: "done",
      })),
    },
  ],
};
const english: typeof t = (key, args) => t(key, args, "en");
const edits = {
  hiddenTaskIds: new Set([2]),
  title: "",
  shareNote: " A note. ",
  includeCustomProperties: false,
};

describe("review share output", () => {
  it("puts the note under the title, lists visible tasks beyond the card, and keeps both counts", () => {
    const edited = applyShareEdits(snapshot, edits);
    expect(edited.card.remaining).toBe(1);
    expect(edited.card.sections[0]?.items).toHaveLength(12);
    expect(formatShareText(edited, english)).toBe(
      [
        "Review · 2026/10/14",
        "A note.",
        "Since last full review: 7 days (2026/10/7 – 2026/10/14)",
        "Tasks handled in this review: 2",
        "Completions since last full review: 15",
        "This review",
        "Handled 2 overdue tasks",
        "",
        "Completed tasks",
        ...[1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(
          (id) => `- ✅ Task ${id}`,
        ),
        "",
        "AI summary",
        "Edited summary.\nSecond line.",
      ].join("\n"),
    );
  });

  it("writes visible tasks as references followed by the edited AI summary", () => {
    const edited = applyShareEdits(snapshot, {
      ...edits,
      hiddenTaskIds: new Set(
        Array.from({ length: 13 }, (_, index) => index + 2),
      ),
    });
    const parts = shareJournalParts(edited, english);
    expect(parts[0]).toEqual({ kind: "paragraph", text: "A note." });
    expect(parts.slice(-3)).toEqual([
      {
        kind: "task-section",
        heading: "Completed tasks",
        items: [{ taskId: 1, prefix: "✅ ", suffix: "" }],
      },
      { kind: "paragraph", text: "AI summary" },
      { kind: "paragraph", text: "Edited summary.\nSecond line." },
    ]);
  });

  it("omits the AI section when there is no text to share", () => {
    const edited = applyShareEdits(
      {
        ...snapshot,
        aiSummary: undefined,
        handledSteps: [],
        handledTasks: 0,
        completedTasks: 0,
        sections: [{ items: [] }],
      },
      { ...edits, title: "Weekly review", shareNote: "" },
    );
    const text = formatShareText(edited, english);
    expect(text).toContain("Weekly review\nSince last full review");
    expect(text).toContain("No tasks handled in this review");
    expect(text).not.toContain("AI summary");
  });
});
