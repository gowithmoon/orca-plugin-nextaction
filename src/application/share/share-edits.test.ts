import { describe, expect, it } from "vitest";
import { applyShareEdits } from "./share-edits";
import type { ShareSnapshot } from "./share-snapshot";

describe("share edits", () => {
  it("hides and restores by ID without changing the original, and edits the title and share note", () => {
    const first = { taskId: 1, name: "Same", mark: "unfinished" } as const;
    const second = { taskId: 2, name: "Same", mark: "done" } as const;
    const snapshot: ShareSnapshot = {
      kind: "my-day",
      date: { year: 2026, month: 10, day: 8 },
      generatedAt: new Date("2026-10-08T07:00:00+08:00"),
      defaultTitle: "My Day",
      sections: [{ heading: "Unscheduled", items: [first, second] }],
    };
    const edited = applyShareEdits(snapshot, {
      hiddenTaskIds: new Set([1]),
      title: " Stand-up ",
      shareNote: " To the team. ",
      includeCustomProperties: true,
    });
    expect(edited).toEqual({
      ...snapshot,
      title: "Stand-up",
      shareNote: "To the team.",
      sections: [{ heading: "Unscheduled", items: [second] }],
      card: {
        sections: [{ heading: "Unscheduled", items: [second] }],
        remaining: 0,
      },
    });
    expect(
      applyShareEdits(snapshot, {
        hiddenTaskIds: new Set(),
        title: " ",
        shareNote: " ",
        includeCustomProperties: false,
      }),
    ).toEqual({
      ...snapshot,
      title: "My Day",
      shareNote: "",
      card: { sections: snapshot.sections, remaining: 0 },
    });
    expect(snapshot.sections[0]?.items).toEqual([first, second]);
  });
});
