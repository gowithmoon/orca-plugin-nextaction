import { describe, expect, it } from "vitest";
import { t } from "../../shared/l10n/l10n";
import { applyShareEdits } from "./share-edits";
import { shareJournalParts } from "./share-journal-parts";
import type { ShareSnapshot } from "./share-snapshot";

describe("share journal parts", () => {
  it("puts the share note first, then preserves section order and separates each task reference from its surrounding text", () => {
    const snapshot: ShareSnapshot = {
      kind: "my-day",
      defaultTitle: "My Day",
      date: { year: 2026, month: 10, day: 8 },
      generatedAt: new Date(2026, 9, 8, 13, 45),
      sections: [
        {
          items: [
            {
              taskId: 1,
              name: "Test #release",
              mark: "skipped",
              schedule: {
                start: new Date(2026, 9, 8, 8, 5),
                end: new Date(2026, 9, 8, 9, 30),
              },
            },
          ],
        },
        {
          heading: "Unscheduled",
          items: [{ taskId: 2, name: "Follow up", mark: "unfinished" }],
        },
      ],
    };

    expect(
      shareJournalParts(
        applyShareEdits(snapshot, {
          hiddenTaskIds: new Set(),
          title: "",
          shareNote: " For the team. ",
          includeCustomProperties: false,
        }),
        t,
      ),
    ).toEqual([
      { kind: "paragraph", text: "For the team." },
      {
        kind: "task-section",
        items: [{ taskId: 1, prefix: "⏭️ 08:05–09:30 ", suffix: " (Skipped)" }],
      },
      {
        kind: "task-section",
        heading: "Unscheduled",
        items: [{ taskId: 2, prefix: "⬜ ", suffix: "" }],
      },
    ]);
  });
});
