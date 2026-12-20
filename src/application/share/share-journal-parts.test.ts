import { describe, expect, it } from "vitest";
import { t } from "../../shared/l10n/l10n";
import { applyShareEdits } from "./share-edits";
import { shareJournalParts } from "./share-journal-parts";
import type { ShareSnapshot } from "./share-snapshot";

describe("share journal parts", () => {
  it("puts the note first, then preserves section order and separates each task reference from its surrounding text", () => {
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
                start: new Date(2026, 9, 8, 10, 0),
                end: new Date(2026, 9, 8, 11, 0),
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
          note: " For the team. ",
        }),
        t,
      ),
    ).toEqual([
      { kind: "paragraph", text: "For the team." },
      {
        kind: "section",
        items: [{ taskId: 1, prefix: "⏭️ 10:00–11:00 ", suffix: " (Skipped)" }],
      },
      {
        kind: "section",
        heading: "Unscheduled",
        items: [{ taskId: 2, prefix: "⬜ ", suffix: "" }],
      },
    ]);
  });
});
