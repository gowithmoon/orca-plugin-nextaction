import { afterEach, describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { createWriteShareToJournal } from "../usecases/write-share-to-journal";
import { applyShareEdits } from "./share-edits";
import { shareJournalParts } from "./share-journal-parts";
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
  projectName: null,
  parentTaskName: null,
  timing: null,
  recurrence: null,
  importance: 4,
  urgency: 4,
  effort: 4,
  contexts: [],
  tags: [],
  note: null,
  subtaskCounts: { done: 0, total: 0 },
  sections: [],
};

const withDetails: TaskShareSnapshot = {
  ...snapshot,
  projectName: "网站改版",
  parentTaskName: "上线准备",
  timing: { kind: "completed", day: { year: 2026, month: 10, day: 17 } },
  recurrence: {
    rule: { period: { unit: "week", interval: 1 }, basis: "schedule" },
    completions: { count: 3, latestDay: { year: 2026, month: 10, day: 17 } },
  },
  importance: 6,
  urgency: 2,
  effort: 3,
  contexts: ["公司", "家里"],
  tags: ["上线", "清单"],
  note: "先检查首页\n再检查表单",
};

const longShare: TaskShareSnapshot = {
  ...snapshot,
  subtaskCounts: { done: 1, total: 16 },
  sections: [
    {
      items: Array.from({ length: 16 }, (_, index) => ({
        taskId: 10 + index,
        name: `子任务 ${index + 1}`,
        mark: index === 0 ? "done" : "todo",
      })),
    },
  ],
};

describe("task share outputs", () => {
  afterEach(() => setupL10N("en", {}));

  it("refills the 12 card slots after hiding tasks without changing progress", () => {
    const edits = { title: "", shareNote: "" };
    const original = applyShareEdits(longShare, {
      ...edits,
      hiddenTaskIds: new Set(),
    });
    const hidden = applyShareEdits(longShare, {
      ...edits,
      hiddenTaskIds: new Set([10, 24]),
    });

    expect(original.card.remaining).toBe(4);
    expect(hidden.subtaskCounts).toEqual({ done: 1, total: 16 });
    expect(hidden.card.remaining).toBe(2);
    expect(
      hidden.card.sections.flatMap(({ items }) =>
        items.map(({ taskId }) => taskId),
      ),
    ).toEqual([11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]);
  });

  it("copies every visible subtask with a completion mark, even beyond the card limit", () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const share = applyShareEdits(longShare, {
      title: "",
      shareNote: "",
      hiddenTaskIds: new Set([11]),
    });

    expect(formatShareText(share, t).split("\n").slice(3)).toEqual([
      "",
      "子任务 已完成 1 / 16",
      "- [x] 子任务 1",
      ...Array.from({ length: 14 }, (_, index) => `- [ ] 子任务 ${index + 3}`),
    ]);
  });

  it("labels statuses other than todo and done in the subtask list", () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const share = applyShareEdits(
      {
        ...snapshot,
        subtaskCounts: { done: 0, total: 4 },
        sections: [
          {
            items: [
              { taskId: 3, name: "收集", mark: "inbox" },
              { taskId: 4, name: "排版", mark: "doing" },
              { taskId: 5, name: "审阅", mark: "waiting" },
              { taskId: 6, name: "翻译", mark: "someday" },
            ],
          },
        ],
      },
      { title: "", shareNote: "", hiddenTaskIds: new Set() },
    );

    expect(formatShareText(share, t).split("\n").slice(-4)).toEqual([
      "- [ ] 收集（收集箱）",
      "- [ ] 排版（进行中）",
      "- [ ] 审阅（等待中）",
      "- [ ] 翻译（将来/也许）",
    ]);
  });

  it("copies the edited title, share note and all task details in order", () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const share = applyShareEdits(withDetails, {
      title: "  顺利上线  ",
      shareNote: "  终于做完了  ",
      hiddenTaskIds: new Set(),
    });

    expect(formatShareText(share, t)).toBe(
      [
        "顺利上线",
        "终于做完了",
        "状态：已完成 · 完成于 2026年10月17日",
        "位置：网站改版 › 上线准备",
        "重复：每周 · 按固定日程 · 已完成 3 次 · 最近一次 2026年10月17日",
        "重要性：很高 · 紧急度：很低 · 工作量：较小",
        "上下文：公司、家里",
        "标签：#上线 #清单",
        "备注：先检查首页\n再检查表单",
      ].join("\n"),
    );
  });

  it("writes the share note and details before the task reference and visible subtask references", async () => {
    setupL10N("zh-CN", { "zh-CN": zhCN });
    const repository = createInMemoryTaskRepository();
    const write = createWriteShareToJournal({
      repository,
      clock: createFixedClock(now),
      formatDate: ({ month, day }) => `${month}/${day}`,
    });
    const share = applyShareEdits(
      {
        ...withDetails,
        projectName: null,
        status: "doing",
        parentTaskName: "上线准备",
        timing: {
          kind: "due",
          day: { year: 2026, month: 10, day: 16 },
          overdue: true,
        },
        recurrence: {
          rule: { period: { unit: "day", interval: 1 }, basis: "completion" },
        },
        subtaskCounts: { done: 1, total: 3 },
        sections: [
          {
            items: [
              { taskId: 3, name: "排版", mark: "done" },
              { taskId: 4, name: "审阅", mark: "waiting" },
              { taskId: 5, name: "翻译", mark: "todo" },
            ],
          },
        ],
      },
      {
        title: "  ",
        shareNote: "  终于做完了  ",
        hiddenTaskIds: new Set([5]),
      },
    );

    await write(share);
    expect(repository.journalShares()).toEqual([
      {
        day: { year: 2026, month: 10, day: 19 },
        title: "NextAction 发布新版（10/18）",
        parts: [
          { kind: "paragraph", text: "终于做完了" },
          {
            kind: "paragraph",
            text: "状态：进行中 · 截止 2026年10月16日（已逾期）",
          },
          { kind: "paragraph", text: "位置：上线准备" },
          { kind: "paragraph", text: "重复：每天 · 按完成日期" },
          {
            kind: "paragraph",
            text: "重要性：很高 · 紧急度：很低 · 工作量：较小",
          },
          { kind: "paragraph", text: "上下文：公司、家里" },
          { kind: "paragraph", text: "标签：#上线 #清单" },
          { kind: "paragraph", text: "备注：先检查首页\n再检查表单" },
          {
            kind: "task-section",
            items: [{ taskId: 2, prefix: "", suffix: "" }],
          },
          {
            kind: "task-section",
            heading: "子任务 已完成 1 / 3",
            items: [
              { taskId: 3, prefix: "[x] ", suffix: "" },
              { taskId: 4, prefix: "[ ] ", suffix: "（等待中）" },
            ],
          },
        ],
      },
    ]);
  });

  it.each([null, "", " \n "])(
    "shares default ratings but omits empty optional details (note: %j)",
    (note) => {
      setupL10N("zh-CN", { "zh-CN": zhCN });
      const share = applyShareEdits(
        { ...snapshot, status: "waiting", note },
        {
          title: "",
          shareNote: "  ",
          hiddenTaskIds: new Set(),
        },
      );

      const ratings = "重要性：一般 · 紧急度：一般 · 工作量：一般";
      expect(formatShareText(share, t)).toBe(
        `发布新版\n状态：等待中\n${ratings}`,
      );
      expect(shareJournalParts(share, t)).toEqual([
        { kind: "paragraph", text: "状态：等待中" },
        { kind: "paragraph", text: ratings },
        {
          kind: "task-section",
          items: [{ taskId: 2, prefix: "", suffix: "" }],
        },
      ]);
    },
  );
});
