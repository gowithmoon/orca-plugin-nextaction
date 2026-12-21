import { expect, it, vi } from "vitest";
import { createInMemoryTaskRepository } from "../../../tests/in-memory-task-repository";
import { applyShareEdits } from "../share/share-edits";
import type {
  MyDayShareSnapshot,
  ShareSnapshot,
} from "../share/share-snapshot";
import { createWriteShareImageToJournal } from "./write-share-image-to-journal";
import { createWriteShareToJournal } from "./write-share-to-journal";

const myDay = {
  kind: "my-day",
  defaultTitle: "My Day",
  date: { year: 2026, month: 10, day: 18 },
  generatedAt: new Date(2026, 9, 18, 23),
  sections: [
    {
      items: [
        { taskId: 10, name: "Private", mark: "done" },
        { taskId: 20, name: "Review", mark: "unfinished" },
      ],
    },
  ],
} satisfies MyDayShareSnapshot;

const edits = {
  hiddenTaskIds: new Set([10]),
  title: " Stand-up ",
  shareNote: " For the team ",
  includeCustomProperties: false,
};

const png = new Uint8Array([137, 80, 78, 71]).buffer;
const formatDate = ({ month, day }: MyDayShareSnapshot["date"]) =>
  `${month}/${day}`;

it("writes the edited share image to the click's calendar day even before the day boundary and across midnight", async () => {
  const clickedAt = new Date(2026, 9, 19, 3);
  let now = clickedAt;
  const repository = createInMemoryTaskRepository();
  const append = vi.spyOn(repository, "appendShareImageToJournal");
  const write = createWriteShareImageToJournal({
    repository,
    clock: { now: () => now },
    formatDate,
  });
  const share = applyShareEdits(myDay, edits);

  await write(share, async () => {
    expect(share.shareNote).toBe("For the team");
    expect(
      share.card.sections.flatMap(({ items }) => items.map(({ name }) => name)),
    ).toEqual(["Review"]);
    now = new Date(2026, 9, 20, 0);
    return png;
  });

  expect(append).toHaveBeenCalledExactlyOnceWith(
    "NextAction Stand-up (10/18)",
    png,
    clickedAt,
  );
  expect(repository.journalShareImages()).toEqual([
    {
      day: { year: 2026, month: 10, day: 19 },
      title: "NextAction Stand-up (10/18)",
      png,
    },
  ]);
  expect(repository.journalShares()).toEqual([]);
});

const snapshots: { snapshot: ShareSnapshot; dateLabel: string }[] = [
  { snapshot: myDay, dateLabel: "10/18" },
  {
    snapshot: {
      ...myDay,
      kind: "stats",
      sections: [],
      period: {
        scale: "month",
        first: { year: 2026, month: 9, day: 1 },
        last: { year: 2026, month: 9, day: 30 },
      },
      periodLine: "9/1 – 9/30",
      totals: { completions: 0, skips: 0 },
      cells: [],
      distributions: { context: [], tag: [], importance: [] },
    },
    dateLabel: "9/1 – 9/30",
  },
  {
    snapshot: {
      ...myDay,
      kind: "next-actions",
      sections: [],
      filterDescription: "",
      total: 0,
    },
    dateLabel: "10/18",
  },
  {
    snapshot: {
      kind: "task",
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
      customProperties: [],
      taskId: 20,
      defaultTitle: "Review",
      date: myDay.date,
      generatedAt: myDay.generatedAt,
      subtaskCounts: { done: 0, total: 0 },
      sections: [],
      status: "done",
    },
    dateLabel: "10/18",
  },
  {
    snapshot: {
      ...myDay,
      kind: "project",
      sections: [],
      status: "active",
      goal: null,
      progress: { kind: "noTasks" },
      taskCounts: { done: 0, total: 0 },
    },
    dateLabel: "10/18",
  },
];

function setup() {
  const repository = createInMemoryTaskRepository();
  const deps = {
    repository,
    clock: { now: () => new Date(2026, 9, 19, 3) },
    formatDate,
  };
  return {
    repository,
    writeImage: createWriteShareImageToJournal(deps),
    writeText: createWriteShareToJournal(deps),
  };
}

it.each(snapshots)(
  "writes the same journal title for $snapshot.kind in both formats",
  async ({ snapshot, dateLabel }) => {
    const { repository, writeImage, writeText } = setup();
    const share = applyShareEdits(snapshot, edits);

    await writeImage(share, async () => png);
    await writeText(share);

    const title = `NextAction Stand-up (${dateLabel})`;
    expect(repository.journalShareImages()[0]).toMatchObject({ title });
    expect(repository.journalShares()[0]).toMatchObject({ title });
  },
);

it.each(["upload failed", "journal write failed"])(
  "propagates %s without recording a share",
  async (reason) => {
    const { repository, writeImage } = setup();
    const error = new Error(reason);
    repository.failWrites(error);

    await expect(
      writeImage(applyShareEdits(myDay, edits), async () => png),
    ).rejects.toBe(error);
    expect(repository.journalShareImages()).toEqual([]);
  },
);

it("does not write to the journal when the PNG cannot be created", async () => {
  const { repository, writeImage } = setup();
  const error = new Error("PNG render failed");

  await expect(
    writeImage(applyShareEdits(myDay, edits), async () => {
      throw error;
    }),
  ).rejects.toBe(error);
  expect(repository.writeCount()).toBe(0);
});
