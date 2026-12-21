import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { applyShareEdits } from "../share/share-edits";
import { createWriteShareToJournal } from "./write-share-to-journal";

function setup(hiddenTaskIds = new Set<number>()) {
  const repository = createInMemoryTaskRepository();
  const write = createWriteShareToJournal({
    repository,
    clock: { now: () => new Date(2026, 9, 19, 3) },
    formatDate: (date) =>
      t("${month}/${day}", {
        month: String(date.month),
        day: String(date.day),
      }),
  });
  const share = applyShareEdits(
    {
      kind: "my-day",
      defaultTitle: "My Day",
      date: { year: 2026, month: 10, day: 18 },
      generatedAt: new Date(2026, 9, 18, 23),
      sections: [
        { items: [{ taskId: 10, name: "Hidden", mark: "done" }] },
        {
          heading: t("Unscheduled"),
          items: [{ taskId: 20, name: "Review", mark: "skipped" }],
        },
      ],
    },
    {
      hiddenTaskIds,
      title: " Stand-up ",
      shareNote: " #For the team ",
      includeCustomProperties: false,
    },
  );
  return { repository, write, share };
}

describe("write share to journal", () => {
  beforeEach(() => setupL10N("en", { "zh-CN": zhCN }));
  afterEach(() => setupL10N("en", {}));

  it("writes the edited share with the snapshot date to the calendar day's journal before the day boundary", async () => {
    const { repository, write, share } = setup(new Set([10]));

    await write(share);

    expect(repository.journalShares()).toEqual([
      {
        day: { year: 2026, month: 10, day: 19 },
        title: "NextAction Stand-up (10/18)",
        parts: [
          { kind: "paragraph", text: "#For the team" },
          {
            kind: "task-section",
            heading: "Unscheduled",
            items: [{ taskId: 20, prefix: "⏭️ ", suffix: " (Skipped)" }],
          },
        ],
      },
    ]);
    expect(repository.writeCount()).toBe(1);
  });

  it("localizes the title and keeps the share note and empty message when all tasks are hidden", async () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const { repository, write, share } = setup(new Set([10, 20]));

    await write(share);

    expect(repository.journalShares()[0]).toMatchObject({
      title: "NextAction Stand-up（10月18日）",
      parts: [
        { kind: "paragraph", text: "#For the team" },
        { kind: "paragraph", text: "今天还没有安排任务。" },
      ],
    });
  });

  it("propagates a failed write without recording it", async () => {
    const { repository, write, share } = setup();
    repository.failWrites(new Error("no note panel"));

    await expect(write(share)).rejects.toThrow("no note panel");
    expect(repository.journalShares()).toEqual([]);
  });
});
