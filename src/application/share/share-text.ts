import type { TaskId } from "../../domain/task/task";
import type { t as translate } from "../../shared/l10n/l10n";
import type { EditedShareSnapshot } from "./share-edits";
import type { MyDayShareItem } from "./share-snapshot";

type Translate = typeof translate;

export interface ShareTextLine {
  readonly text: string;
  readonly kind?: "paragraph" | "item";
  readonly taskId?: TaskId;
}

const marks = { done: "✅", unfinished: "⬜", skipped: "⏭️" };

function clock(at: Date): string {
  return `${at.getHours()}:${String(at.getMinutes()).padStart(2, "0")}`;
}

function taskLine(item: MyDayShareItem, t: Translate): ShareTextLine {
  const times = item.schedule
    ? `${t("${start}–${end}", {
        start: clock(item.schedule.start),
        end: clock(item.schedule.end),
      })} `
    : "";
  const name = item.name.trim() ? item.name : t("(No text)");
  const skipped = item.mark === "skipped" ? t(" (Skipped)") : "";
  return {
    taskId: item.taskId,
    kind: "item",
    text: `- ${marks[item.mark]} ${times}${name}${skipped}`,
  };
}

export function shareTextLines(
  snapshot: EditedShareSnapshot,
  t: Translate,
): readonly ShareTextLine[] {
  const date = t("${year}/${month}/${day}", {
    year: String(snapshot.date.year),
    month: String(snapshot.date.month),
    day: String(snapshot.date.day),
  });
  const lines: ShareTextLine[] = [
    { text: `${snapshot.title} · ${date}`, kind: "paragraph" },
  ];
  if (snapshot.note) lines.push({ text: snapshot.note, kind: "paragraph" });
  const scheduled = snapshot.sections[0]?.items ?? [];
  const unscheduled = snapshot.sections[1];
  if (scheduled.length > 0) {
    lines.push({ text: "" });
    for (const item of scheduled) lines.push(taskLine(item, t));
  }
  if (unscheduled && unscheduled.items.length > 0) {
    lines.push({ text: "" });
    if (unscheduled.heading)
      lines.push({ text: unscheduled.heading, kind: "paragraph" });
    for (const item of unscheduled.items) lines.push(taskLine(item, t));
  }
  if (scheduled.length === 0 && (unscheduled?.items.length ?? 0) === 0) {
    lines.push({ text: t("No tasks planned for today."), kind: "paragraph" });
  }
  return lines;
}

export function shareText(snapshot: EditedShareSnapshot, t: Translate): string {
  return shareTextLines(snapshot, t)
    .map((line) => line.text)
    .join("\n");
}

export function formatShareText(
  snapshot: EditedShareSnapshot,
  t: Translate,
): string {
  return shareTextLines(snapshot, t)
    .map((line) => line.text)
    .join("\n");
}
