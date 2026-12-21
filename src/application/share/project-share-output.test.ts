import { afterEach, describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { createWriteShareToJournal } from "../usecases/write-share-to-journal";
import { applyShareEdits } from "./share-edits";
import type { ProjectShareItem, ProjectShareSnapshot } from "./share-snapshot";
import { formatShareText } from "./share-text";

const items: ProjectShareItem[] = [
  ...Array.from({ length: 14 }, (_, index) => ({
    taskId: index + 10,
    name: `Task ${index + 10}`,
    mark: "todo" as const,
  })),
  { taskId: 30, name: "Released", mark: "done" },
  { taskId: 31, name: "Private", mark: "done" },
];

const edit = {
  title: "",
  shareNote: "",
  hiddenTaskIds: new Set<number>(),
  includeCustomProperties: false,
};

function snapshot(
  tasks: readonly ProjectShareItem[],
  goal: string | null,
): ProjectShareSnapshot {
  return {
    kind: "project",
    defaultTitle: "Website",
    status: "active",
    goal,
    date: { year: 2026, month: 10, day: 18 },
    generatedAt: new Date(2026, 9, 18, 22),
    progress: tasks.length
      ? { kind: "measured", done: 4, total: 19 }
      : { kind: "noTasks" },
    taskCounts: {
      done: tasks.filter(({ mark }) => mark === "done").length,
      total: tasks.length,
    },
    sections: [{ items: tasks }],
  };
}

describe("project share outputs", () => {
  afterEach(() => setupL10N("en", {}));

  it("limits the card to twelve open tasks but keeps all visible tasks in text and the journal", async () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const original = snapshot(items, "发布新版");
    const share = applyShareEdits(original, {
      title: "  每周同步  ",
      shareNote: "  给团队  ",
      includeCustomProperties: false,
      hiddenTaskIds: new Set([10, 31]),
    });

    expect(
      share.card.sections.flatMap(({ items }) =>
        items.map(({ taskId }) => taskId),
      ),
    ).toEqual(Array.from({ length: 12 }, (_, index) => index + 11));
    expect(share.card.remaining).toBe(1);
    expect(share.progress).toEqual({ kind: "measured", done: 4, total: 19 });
    expect(share.taskCounts).toEqual({ done: 2, total: 16 });
    expect(formatShareText(share, t)).toBe(
      [
        "每周同步（进行中）· 2026年10月18日",
        "给团队",
        "目标：发布新版",
        "进度：已完成 2 / 16",
        "",
        "未完成",
        ...Array.from(
          { length: 13 },
          (_, index) => `- Task ${index + 11}（待开始）`,
        ),
        "",
        "已完成",
        "- Released",
      ].join("\n"),
    );

    const repository = createInMemoryTaskRepository();
    const write = createWriteShareToJournal({
      repository,
      clock: createFixedClock(new Date(2026, 9, 19, 3)),
      formatDate: (date) =>
        t("${month}/${day}", {
          month: String(date.month),
          day: String(date.day),
        }),
    });
    await write(share);
    expect(repository.journalShares()).toEqual([
      {
        day: { year: 2026, month: 10, day: 19 },
        title: "NextAction 每周同步（10月18日）",
        parts: [
          { kind: "paragraph", text: "给团队" },
          { kind: "paragraph", text: "目标：发布新版" },
          { kind: "paragraph", text: "进度：已完成 2 / 16" },
          {
            kind: "task-section",
            heading: "未完成",
            items: Array.from({ length: 13 }, (_, index) => ({
              taskId: index + 11,
              prefix: "",
              suffix: "（待开始）",
            })),
          },
          {
            kind: "task-section",
            heading: "已完成",
            items: [{ taskId: 30, prefix: "", suffix: "" }],
          },
        ],
      },
    ]);
    expect(repository.writeCount()).toBe(1);

    const restored = applyShareEdits(original, edit);
    expect(restored.title).toBe("Website");
    expect(restored.card.remaining).toBe(2);
    expect(restored.progress).toEqual(share.progress);
    expect(restored.taskCounts).toEqual(share.taskCounts);
  });

  it("writes an empty project with its default title and no task references", async () => {
    const repository = createInMemoryTaskRepository();
    const write = createWriteShareToJournal({
      repository,
      clock: createFixedClock(new Date(2026, 9, 18, 22)),
      formatDate: ({ month, day }) => `${month}/${day}`,
    });

    const empty = applyShareEdits(snapshot([], null), edit);
    expect(empty.progress).toEqual({ kind: "noTasks" });
    expect(empty.card).toEqual({ sections: [], remaining: 0 });
    await write(empty);

    expect(repository.journalShares()).toEqual([
      {
        day: { year: 2026, month: 10, day: 18 },
        title: "NextAction Website (10/18)",
        parts: [
          { kind: "paragraph", text: "Progress: Done 0 / 0" },
          { kind: "paragraph", text: "No tasks to share in this project." },
        ],
      },
    ]);
  });

  it("localizes the date and states, and omits sections with no visible tasks", () => {
    const empty = applyShareEdits(snapshot([], null), edit);
    expect(formatShareText(empty, t)).toBe(
      "Website (Active) · 2026/10/18\nProgress: Done 0 / 0\nNo tasks to share in this project.",
    );

    const original = snapshot(
      [
        { taskId: 2, mark: "inbox", name: "" },
        { taskId: 3, mark: "doing", name: "Test" },
        { taskId: 4, mark: "waiting", name: "Reply" },
        { taskId: 5, mark: "someday", name: "Later" },
        { taskId: 6, mark: "done", name: "Finished" },
      ],
      null,
    );
    expect(
      formatShareText(
        applyShareEdits(original, { ...edit, hiddenTaskIds: new Set([6]) }),
        t,
      ),
    ).toBe(
      "Website (Active) · 2026/10/18\nProgress: Done 1 / 5\n\nUnfinished\n- (No text) (Inbox)\n- Test (Doing)\n- Reply (Waiting)\n- Later (Someday)",
    );
    const allDone = applyShareEdits(original, {
      ...edit,
      hiddenTaskIds: new Set([2, 3, 4, 5]),
    });
    expect(formatShareText(allDone, t)).toBe(
      "Website (Active) · 2026/10/18\nProgress: Done 1 / 5\n\nDone\n- Finished",
    );
    expect(allDone.card).toEqual({ sections: [], remaining: 0 });
    expect(
      formatShareText(
        applyShareEdits(original, {
          ...edit,
          hiddenTaskIds: new Set([2, 3, 4, 5, 6]),
        }),
        t,
      ),
    ).toBe(
      "Website (Active) · 2026/10/18\nProgress: Done 1 / 5\nNo tasks to share in this project.",
    );
  });
});
