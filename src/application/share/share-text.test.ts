import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { applyShareEdits } from "./share-edits";
import type { ShareSnapshot } from "./share-snapshot";
import { formatShareText } from "./share-text";

const at = (time: string) => new Date(`2026-10-08T${time}:00+08:00`);

function snapshot(): ShareSnapshot {
  return {
    kind: "my-day",
    defaultTitle: t("My Day"),
    date: { year: 2026, month: 10, day: 8 },
    generatedAt: at("13:45"),
    sections: [
      {
        items: [
          {
            taskId: 1,
            name: "Finished",
            mark: "done",
            schedule: { start: at("08:05"), end: at("09:30") },
          },
          {
            taskId: 2,
            name: "Skipped",
            mark: "skipped",
            schedule: { start: at("10:00"), end: at("11:00") },
          },
        ],
      },
      {
        heading: t("Unscheduled"),
        items: [{ taskId: 3, name: "Still to do", mark: "unfinished" }],
      },
    ],
  };
}

function text(
  snapshot: ShareSnapshot,
  hiddenTaskIds = new Set<number>(),
  title = "",
  shareNote = "",
) {
  return formatShareText(
    applyShareEdits(snapshot, {
      hiddenTaskIds,
      title,
      shareNote,
      includeCustomProperties: false,
    }),
    t,
  );
}

describe("share text", () => {
  beforeEach(() => setupL10N("en", { "zh-CN": zhCN }));
  afterEach(() => setupL10N("en", {}));

  it("puts the title, date and share note before the scheduled and unscheduled lists, without a footer", () => {
    expect(text(snapshot(), new Set(), "Stand-up", "For the team.")).toBe(
      "Stand-up · 2026/10/8\nFor the team.\n\n- ✅ 08:05–09:30 Finished\n- ⏭️ 10:00–11:00 Skipped (Skipped)\n\nUnscheduled\n- ⬜ Still to do",
    );
  });

  it("omits an empty section without changing the order or wording of the other section", () => {
    expect(text(snapshot(), new Set([3]))).toBe(
      "My Day · 2026/10/8\n\n- ✅ 08:05–09:30 Finished\n- ⏭️ 10:00–11:00 Skipped (Skipped)",
    );
    expect(text(snapshot(), new Set([1, 2]))).toBe(
      "My Day · 2026/10/8\n\nUnscheduled\n- ⬜ Still to do",
    );
  });

  it("explains when there are no tasks or when the edits hide them all", () => {
    const empty = "My Day · 2026/10/8\nNo tasks planned for today.";
    expect(text({ ...snapshot(), sections: [] })).toBe(empty);
    expect(text(snapshot(), new Set([1, 2, 3]))).toBe(empty);
  });

  it("localizes the date, skipped suffix, heading, and empty message in Chinese", () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    expect(text(snapshot())).toBe(
      "我的一天 · 2026年10月8日\n\n- ✅ 08:05–09:30 Finished\n- ⏭️ 10:00–11:00 Skipped（已跳过）\n\n未排期\n- ⬜ Still to do",
    );
    expect(text(snapshot(), new Set([1, 2, 3]), "", "给团队。")).toBe(
      "我的一天 · 2026年10月8日\n给团队。\n今天还没有安排任务。",
    );
  });
});
