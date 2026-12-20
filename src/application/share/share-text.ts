import type { TaskId } from "../../domain/task/task";
import type { t as translate } from "../../shared/l10n/l10n";
import type { JournalShareItem } from "../ports/task-repository";
import { nextActionsShareTextContent } from "./next-actions-share-text";
import {
  projectShareHeading,
  projectShareTextContent,
} from "./project-share-text";
import type { EditedShareSnapshot } from "./share-edits";
import type { MyDayShareItem } from "./share-snapshot";
import { statsShareTextContent } from "./stats-share-text";

type Translate = typeof translate;

export interface ShareTextLine {
  readonly text: string;
  readonly kind?: "paragraph" | "item";
  readonly taskId?: TaskId;
}

interface ShareTextContent {
  readonly note: string;
  readonly paragraphs?: readonly string[];
  readonly sections: readonly {
    readonly heading?: string;
    readonly items: readonly { name: string; reference: JournalShareItem }[];
  }[];
  readonly emptyMessage?: string;
}

const marks = { done: "✅", unfinished: "⬜", skipped: "⏭️" };

function clock(at: Date): string {
  return `${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}`;
}

function shareTextItem(item: MyDayShareItem, t: Translate) {
  const times = item.schedule
    ? `${t("${start}–${end}", {
        start: clock(item.schedule.start),
        end: clock(item.schedule.end),
      })} `
    : "";
  return {
    name: item.name.trim() ? item.name : t("(No text)"),
    reference: {
      taskId: item.taskId,
      prefix: `${marks[item.mark]} ${times}`,
      suffix: item.mark === "skipped" ? t(" (Skipped)") : "",
    },
  };
}

export function shareTextContent(
  snapshot: EditedShareSnapshot<"my-day" | "project" | "next-actions">,
  t: Translate,
): ShareTextContent {
  if (snapshot.kind === "next-actions")
    return nextActionsShareTextContent(snapshot, t);
  if (snapshot.kind === "project") {
    return projectShareTextContent(snapshot, t);
  }
  const sections = snapshot.sections
    .filter((section) => section.items.length > 0)
    .map(({ heading, items }) => ({
      heading,
      items: items.map((item) => shareTextItem(item, t)),
    }));
  return {
    note: snapshot.note,
    sections,
    emptyMessage: sections.length
      ? undefined
      : t("No tasks planned for today."),
  };
}

export function shareTextLines(
  snapshot: EditedShareSnapshot,
  t: Translate,
): readonly ShareTextLine[] {
  if (snapshot.kind === "stats") {
    const { summary, sections, emptyMessage } = statsShareTextContent(
      snapshot,
      t,
    );
    const lines: ShareTextLine[] = [
      { text: `${snapshot.title} · ${snapshot.periodLine}`, kind: "paragraph" },
    ];
    if (snapshot.note) lines.push({ text: snapshot.note, kind: "paragraph" });
    lines.push({ text: summary, kind: "paragraph" });
    for (const { heading, items } of sections) {
      lines.push({ text: "" }, { text: heading, kind: "paragraph" });
      lines.push(
        ...items.map(
          (item): ShareTextLine => ({ text: `- ${item}`, kind: "item" }),
        ),
      );
    }
    if (emptyMessage)
      lines.push({ text: "" }, { text: emptyMessage, kind: "paragraph" });
    return lines;
  }
  const date = t("${year}/${month}/${day}", {
    year: String(snapshot.date.year),
    month: String(snapshot.date.month),
    day: String(snapshot.date.day),
  });
  const lines: ShareTextLine[] = [
    {
      text:
        snapshot.kind === "project"
          ? projectShareHeading(snapshot, t)
          : `${snapshot.title} · ${date}`,
      kind: "paragraph",
    },
  ];
  const { note, paragraphs, sections, emptyMessage } = shareTextContent(
    snapshot,
    t,
  );
  if (note) lines.push({ text: note, kind: "paragraph" });
  for (const text of paragraphs ?? []) lines.push({ text, kind: "paragraph" });
  for (const { heading, items } of sections) {
    lines.push({ text: "" });
    if (heading) lines.push({ text: heading, kind: "paragraph" });
    for (const { name, reference } of items) {
      lines.push({
        taskId: reference.taskId,
        kind: "item",
        text: `- ${reference.prefix}${name}${reference.suffix}`,
      });
    }
  }
  if (emptyMessage) {
    lines.push({ text: emptyMessage, kind: "paragraph" });
  }
  return lines;
}

export function formatShareText(
  snapshot: EditedShareSnapshot,
  t: Translate,
): string {
  return shareTextLines(snapshot, t)
    .map((line) => line.text)
    .join("\n");
}
