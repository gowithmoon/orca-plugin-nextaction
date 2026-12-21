import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createFixedClock } from "../../../tests/fixed-clock";
import { createFixedDayBoundary } from "../../../tests/fixed-day-boundary";
import { createFixedStartPreviewDays } from "../../../tests/fixed-start-preview-days";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { setupL10N, t } from "../../shared/l10n/l10n";
import zhCN from "../../shared/l10n/zh-cn";
import { applyShareEdits } from "../share/share-edits";
import type { NextActionsShareSnapshot } from "../share/share-snapshot";
import { formatShareText } from "../share/share-text";
import { createReadNextActions } from "./read-next-actions";
import { createReadNextActionsShare } from "./read-next-actions-share";
import { createWriteShareToJournal } from "./write-share-to-journal";

const logicalToday = { year: 2026, month: 10, day: 18 };
const overdueDay = { ...logicalToday, day: 17 };
const generatedAt = new Date(2026, 9, 19, 3);

function setup() {
  const repository = createInMemoryTaskRepository();
  const clock = createFixedClock(generatedAt);
  const readNextActions = createReadNextActions({
    repository,
    clock,
    dayBoundary: createFixedDayBoundary(),
    startPreviewDays: createFixedStartPreviewDays(),
  });
  return {
    repository,
    clock,
    read: createReadNextActionsShare(readNextActions),
  };
}

function edit(snapshot: NextActionsShareSnapshot, hidden: number[] = []) {
  return applyShareEdits(snapshot, {
    hiddenTaskIds: new Set(hidden),
    title: "",
    shareNote: "",
    includeCustomProperties: false,
  });
}

function localize(locale: string) {
  setupL10N(locale, { "zh-CN": zhCN });
}

describe("share next actions", () => {
  beforeEach(() => localize("en"));
  afterEach(() => setupL10N("en", {}));

  it("uses the filtered score order and only shares the allowed fields", async () => {
    localize("zh-CN");
    const { repository, read } = setup();
    repository.addProject({ id: 10, text: "改版", status: "active" });
    repository.addTask({
      id: 1,
      text: "当天到期",
      status: "todo",
      due: logicalToday,
      contexts: ["公司"],
    });
    repository.addTask({
      id: 2,
      text: "家里",
      status: "todo",
      contexts: ["家里"],
    });
    repository.addTask(
      {
        id: 3,
        text: "已经逾期",
        status: "doing",
        due: overdueDay,
        contexts: ["公司"],
        note: "private",
      },
      { parentId: 10 },
    );
    repository.addTask({
      id: 4,
      text: "还在等",
      status: "waiting",
      contexts: ["公司"],
    });

    const snapshot = await read({
      contexts: { values: ["公司"], none: false },
    });

    expect(snapshot).toEqual({
      kind: "next-actions",
      defaultTitle: "下一步行动",
      date: logicalToday,
      generatedAt,
      filterDescription: "上下文 公司",
      total: 2,
      sections: [
        {
          items: [
            {
              taskId: 3,
              name: "已经逾期",
              mark: "doing",
              projectName: "改版",
              due: { date: overdueDay, overdue: true },
            },
            {
              taskId: 1,
              name: "当天到期",
              mark: "todo",
              projectName: null,
              due: { date: logicalToday, overdue: false },
            },
          ],
        },
      ],
    });
    expect(formatShareText(edit(snapshot), t).split("\n")[1]).toBe(
      "筛选：上下文 公司 · 共 2 项",
    );
  });

  it("describes every chosen dimension, including multiple choices and no value", async () => {
    localize("zh-CN");
    const { repository, read } = setup();
    repository.addTask({
      id: 1,
      status: "todo",
      contexts: ["电话"],
      tags: ["客户"],
      importance: 5,
      urgency: 7,
    });
    repository.addTask({ id: 2, status: "todo", importance: 4, urgency: 7 });
    repository.addTask({
      id: 3,
      status: "todo",
      tags: ["客户"],
      importance: 5,
      urgency: 3,
    });
    const snapshot = await read({
      contexts: { values: ["公司", "电话"], none: true },
      tags: { values: ["客户"], none: true },
      importance: [4, 5],
      urgency: [7],
    });

    expect(snapshot.filterDescription).toBe(
      "上下文 公司、电话、无上下文；标签 客户、无标签；重要性 一般、较高；紧急度 极高",
    );
    expect(snapshot.total).toBe(2);
    expect(formatShareText(edit(snapshot), t).split("\n")[1]).toBe(
      "筛选：上下文 公司、电话、无上下文；标签 客户、无标签；重要性 一般、较高；紧急度 极高 · 共 2 项",
    );
    expect(
      snapshot.sections.flatMap(({ items }) =>
        items.map(({ taskId }) => taskId),
      ),
    ).toEqual([1, 2]);
  });

  it("keeps filter values and project names literally as written", async () => {
    const { repository, read } = setup();
    const context = "R&D $& ${count}";
    repository.addProject({ id: 10, text: "Budget $&", status: "active" });
    repository.addTask(
      { id: 1, text: "Review", status: "todo", contexts: [context] },
      { parentId: 10 },
    );
    const snapshot = await read({
      contexts: { values: [context], none: false },
    });

    expect(formatShareText(edit(snapshot), t)).toBe(
      "Next actions · 2026/10/18\nFilter: Context R&D $& ${count} · 1 item\n\n- Review (Budget $&)",
    );
  });

  it("treats empty choices as no filter and can share an empty result", async () => {
    const { repository, read } = setup();
    repository.addTask({ id: 1, text: "One", status: "todo" });
    const unfiltered = await read({
      contexts: { values: [], none: false },
      tags: { values: [], none: false },
      importance: [],
      urgency: [],
    });
    expect(unfiltered.filterDescription).toBe("");
    expect(unfiltered.total).toBe(1);
    expect(formatShareText(edit(unfiltered), t)).toBe(
      "Next actions · 2026/10/18\n1 item\n\n- One",
    );
    expect(await read()).toEqual(unfiltered);

    const empty = await read({ tags: { values: ["missing"], none: false } });
    expect(empty.total).toBe(0);
    expect(edit(empty).card).toEqual({ sections: [], remaining: 0 });
    expect(formatShareText(edit(empty), t)).toBe(
      "Next actions · 2026/10/18\nFilter: Tag missing · 0 items\nNo next actions to share.",
    );
  });

  it("fills the card from the remaining ranked tasks after a hide, while text lists all visible tasks", async () => {
    const { repository, read } = setup();
    const order = Array.from({ length: 14 }, (_, index) => 14 - index);
    for (const day of order.toReversed()) {
      repository.addTask({
        id: day,
        text: `Task ${day}`,
        status: "todo",
        due: { ...logicalToday, day: 18 - day },
      });
    }
    const snapshot = await read();
    const cardIds = (edited: ReturnType<typeof edit>) =>
      edited.card.sections.flatMap(({ items }) =>
        items.map(({ taskId }) => taskId),
      );
    const original = edit(snapshot);
    expect(cardIds(original)).toEqual(order.slice(0, 12));
    expect(original.card.remaining).toBe(2);
    const hidden = edit(snapshot, [14]);
    expect(cardIds(hidden)).toEqual(order.slice(1, 13));
    expect(hidden.card.remaining).toBe(1);
    expect(hidden.total).toBe(13);
    expect(edit(snapshot, [14, 13]).card.remaining).toBe(0);
    const lines = formatShareText(hidden, t).split("\n");
    expect(lines[1]).toBe("13 items");
    expect(lines.filter((line) => line.startsWith("- "))).toHaveLength(13);
    expect(lines.at(-1)).toMatch(/^- Task 1 \(/);
  });

  it("formats all optional item details in order and with localized punctuation and dates", async () => {
    const { repository, read } = setup();
    repository.addProject({ id: 10, text: "Website", status: "active" });
    repository.addTask(
      { id: 1, text: "Draft", status: "doing", due: overdueDay },
      { parentId: 10 },
    );
    repository.addTask({
      id: 2,
      text: "Review",
      status: "todo",
      due: logicalToday,
    });
    repository.addTask(
      { id: 3, text: "Plan", status: "todo" },
      { parentId: 10 },
    );
    repository.addTask({ id: 4, text: "Write", status: "doing" });
    repository.addTask({ id: 5, text: " ", status: "todo", importance: 1 });
    expect(formatShareText(edit(await read()), t)).toBe(
      "Next actions · 2026/10/18\n5 items\n\n- Draft (In progress, Website, Overdue 2026/10/17)\n- Review (Due 2026/10/18)\n- Plan (Website)\n- Write (In progress)\n- (No text)",
    );
    localize("zh-CN");
    expect(formatShareText(edit(await read()), t)).toBe(
      "下一步行动 · 2026年10月18日\n共 5 项\n\n- Draft（进行中、Website、逾期 2026年10月17日）\n- Review（截止 2026年10月18日）\n- Plan（Website）\n- Write（进行中）\n- （无文字）",
    );
  });

  it("writes the edited preview with the share note first, task references, and plain text details", async () => {
    localize("zh-CN");
    const { repository, clock, read } = setup();
    repository.addProject({ id: 10, text: "改版", status: "active" });
    repository.addTask({ id: 1, text: "隐藏", status: "todo", tags: ["客户"] });
    repository.addTask(
      { id: 2, text: "草稿", status: "doing", due: overdueDay, tags: ["客户"] },
      { parentId: 10 },
    );
    const snapshot = await read({ tags: { values: ["客户"], none: false } });
    const write = createWriteShareToJournal({
      repository,
      clock,
      formatDate: ({ day }) => `10月${day}日`,
    });
    const edits = {
      hiddenTaskIds: new Set([1]),
      title: " 站会 ",
      shareNote: " 给团队。 ",
      includeCustomProperties: false,
    };
    const edited = applyShareEdits(snapshot, edits);

    expect(formatShareText(edited, t)).toBe(
      "站会 · 2026年10月18日\n给团队。\n筛选：标签 客户 · 共 1 项\n\n- 草稿（进行中、改版、逾期 2026年10月17日）",
    );
    await write(edited);
    await write(
      applyShareEdits(snapshot, { ...edits, hiddenTaskIds: new Set([1, 2]) }),
    );

    expect(repository.journalShares()).toEqual([
      {
        day: { ...logicalToday, day: 19 },
        title: "NextAction 站会（10月18日）",
        parts: [
          { kind: "paragraph", text: "给团队。" },
          { kind: "paragraph", text: "筛选：标签 客户 · 共 1 项" },
          {
            kind: "task-section",
            items: [
              {
                taskId: 2,
                prefix: "",
                suffix: "（进行中、改版、逾期 2026年10月17日）",
              },
            ],
          },
        ],
      },
      {
        day: { ...logicalToday, day: 19 },
        title: "NextAction 站会（10月18日）",
        parts: [
          { kind: "paragraph", text: "给团队。" },
          { kind: "paragraph", text: "筛选：标签 客户 · 共 0 项" },
          { kind: "paragraph", text: "没有可分享的下一步行动。" },
        ],
      },
    ]);
  });
});
