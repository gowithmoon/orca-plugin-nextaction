import { afterEach, describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { createWriteShareToJournal } from "../usecases/write-share-to-journal";
import { applyShareEdits } from "./share-edits";
import type { TaskShareSnapshot } from "./share-snapshot";
import { formatShareText } from "./share-text";

const now = new Date(2026, 9, 19, 3);
const snapshot: TaskShareSnapshot = {
  kind: "task",
  taskId: 2,
  defaultTitle: "发布新版",
  date: { year: 2026, month: 10, day: 18 },
  generatedAt: now,
  status: "done",
  sections: [],
};

describe("task share outputs", () => {
  afterEach(() => setupL10N("en", {}));

  it("copies the edited title, trimmed share note and localized status in order", () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const share = applyShareEdits(snapshot, {
      title: "  顺利上线  ",
      shareNote: "  终于做完了  ",
      hiddenTaskIds: new Set(),
    });

    expect(formatShareText(share, t)).toBe(
      "顺利上线\n终于做完了\n状态：已完成",
    );
  });

  it("writes the share note first, followed by the status and one reference to the task", async () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const repository = createInMemoryTaskRepository();
    const write = createWriteShareToJournal({
      repository,
      clock: createFixedClock(now),
      formatDate: ({ month, day }) => `${month}/${day}`,
    });
    const share = applyShareEdits(snapshot, {
      title: "  ",
      shareNote: "  终于做完了  ",
      hiddenTaskIds: new Set(),
    });

    await write(share);
    expect(repository.journalShares()).toEqual([
      {
        day: { year: 2026, month: 10, day: 19 },
        title: "NextAction 发布新版（10/18）",
        parts: [
          { kind: "paragraph", text: "终于做完了" },
          { kind: "paragraph", text: "状态：已完成" },
          {
            kind: "task-section",
            items: [{ taskId: 2, prefix: "", suffix: "" }],
          },
        ],
      },
    ]);
  });

  it("omits a blank share note and keeps the task's own status", () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const share = applyShareEdits(
      { ...snapshot, status: "waiting" },
      {
        title: "",
        shareNote: "  ",
        hiddenTaskIds: new Set(),
      },
    );

    expect(formatShareText(share, t)).toBe("发布新版\n状态：等待中");
  });
});
