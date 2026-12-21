import type { TaskId } from "../../domain/task/task";
import { formatContext } from "../../shared/l10n/format-context";
import type { t as translate } from "../../shared/l10n/l10n";
import { effortName, ratingName } from "../../shared/l10n/rating-name";
import { taskStatusLabel } from "../../shared/l10n/task-status-label";
import type { JournalShareItem } from "../ports/task-repository";
import { nextActionsShareTextContent } from "./next-actions-share-text";
import {
  projectShareHeading,
  projectShareTextContent,
} from "./project-share-text";
import { reviewShareTextContent } from "./review-share-text";
import type { EditedShareSnapshot } from "./share-edits";
import { shareClock, shareDate, shareName } from "./share-format";
import type { MyDayShareItem } from "./share-snapshot";
import { statsShareTextContent } from "./stats-share-text";
import {
  taskShareDetails,
  taskSharePropertyText,
  taskShareSubtaskProgress,
} from "./task-share-details";

type Translate = typeof translate;

export interface ShareTextLine {
  readonly text: string;
  readonly kind?: "paragraph" | "item";
  readonly taskId?: TaskId;
}

interface ShareTextContent {
  readonly shareNote: string;
  readonly paragraphs?: readonly string[];
  readonly sections: readonly {
    readonly heading?: string;
    readonly items: readonly { name: string; reference: JournalShareItem }[];
  }[];
  readonly emptyMessage?: string;
  readonly closingParagraphs?: readonly string[];
}

const marks = { done: "✅", unfinished: "⬜", skipped: "⏭️" };

function shareTextItem(item: MyDayShareItem, t: Translate) {
  const times = item.schedule
    ? `${t("${start}–${end}", {
        start: shareClock(item.schedule.start),
        end: shareClock(item.schedule.end),
      })} `
    : "";
  return {
    name: shareName(item.name, t),
    reference: {
      taskId: item.taskId,
      prefix: `${marks[item.mark]} ${times}`,
      suffix: item.mark === "skipped" ? t(" (Skipped)") : "",
    },
  };
}

export function shareTextContent(
  snapshot: EditedShareSnapshot<
    "my-day" | "project" | "next-actions" | "task" | "review"
  >,
  t: Translate,
): ShareTextContent {
  if (snapshot.kind === "next-actions")
    return nextActionsShareTextContent(snapshot, t);
  if (snapshot.kind === "project") {
    return projectShareTextContent(snapshot, t);
  }
  if (snapshot.kind === "review") {
    return reviewShareTextContent(snapshot, t);
  }
  if (snapshot.kind === "task") {
    const { date, rule, completionSummary } = taskShareDetails(snapshot, t);
    const status = taskStatusLabel(snapshot.status, t);
    const paragraphs = [
      t("Status: ${status}", { status: date ? `${status} · ${date}` : status }),
    ];
    if (snapshot.projectName) {
      paragraphs.push(t("Project: ${name}", { name: snapshot.projectName }));
    }
    if (snapshot.parentTaskName) {
      paragraphs.push(
        t("Parent task: ${name}", { name: snapshot.parentTaskName }),
      );
    }
    if (rule) {
      paragraphs.push(
        t("Repeat: ${rule}", {
          rule: completionSummary ? `${rule} · ${completionSummary}` : rule,
        }),
      );
    }
    const { importance, urgency, effort, contexts, tags, note } = snapshot;
    paragraphs.push(
      [
        t("Importance: ${level}", { level: ratingName(importance, t) }),
        t("Urgency: ${level}", { level: ratingName(urgency, t) }),
        t("Effort: ${level}", { level: effortName(effort, t) }),
      ].join(" · "),
    );
    if (contexts.length) {
      paragraphs.push(
        t("Context: ${contexts}", {
          contexts: contexts.map(formatContext).join(t(", ")),
        }),
      );
    }
    if (tags.length) {
      paragraphs.push(
        t("Tags: ${tags}", { tags: tags.map((tag) => `#${tag}`).join(" ") }),
      );
    }
    if (note?.trim()) paragraphs.push(t("Note: ${note}", { note }));
    for (const property of snapshot.customProperties) {
      paragraphs.push(
        t("${name}: ${value}", {
          name: property.name,
          value: taskSharePropertyText(property, t),
        }),
      );
    }
    const sections = snapshot.sections.map(({ items }) => ({
      heading: t("Subtasks ${progress}", {
        progress: taskShareSubtaskProgress(snapshot.subtaskCounts, t),
      }),
      items: items.map(({ taskId, name, mark }) => ({
        name: shareName(name, t),
        reference: {
          taskId,
          prefix: mark === "done" ? "[x] " : "[ ] ",
          suffix:
            mark === "done" || mark === "todo"
              ? ""
              : t(" (${status})", { status: taskStatusLabel(mark, t) }),
        },
      })),
    }));
    return { shareNote: snapshot.shareNote, paragraphs, sections };
  }
  const sections = snapshot.sections
    .filter((section) => section.items.length > 0)
    .map(({ heading, items }) => ({
      heading,
      items: items.map((item) => shareTextItem(item, t)),
    }));
  return {
    shareNote: snapshot.shareNote,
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
      {
        text: `${snapshot.title} · ${t("${first} – ${last}", {
          first: shareDate(snapshot.period.first, t),
          last: shareDate(snapshot.period.last, t),
        })}`,
        kind: "paragraph",
      },
    ];
    if (snapshot.shareNote)
      lines.push({ text: snapshot.shareNote, kind: "paragraph" });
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
  const lines: ShareTextLine[] = [
    {
      text:
        snapshot.kind === "project"
          ? projectShareHeading(snapshot, t)
          : snapshot.kind === "task" || snapshot.kind === "review"
            ? snapshot.title
            : `${snapshot.title} · ${shareDate(snapshot.date, t)}`,
      kind: "paragraph",
    },
  ];
  const { shareNote, paragraphs, sections, emptyMessage, closingParagraphs } =
    shareTextContent(snapshot, t);
  if (shareNote) lines.push({ text: shareNote, kind: "paragraph" });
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
  if (closingParagraphs?.length) {
    lines.push({ text: "" });
    for (const text of closingParagraphs)
      lines.push({ text, kind: "paragraph" });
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
