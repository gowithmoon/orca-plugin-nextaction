import type { ProjectStatus } from "../../domain/project/project";
import type { TaskStatus } from "../../domain/task/task";
import type { t as translate } from "../../shared/l10n/l10n";
import type { EditedShareSnapshot } from "./share-edits";
import type { ProjectShareProgress } from "./share-snapshot";

type Translate = typeof translate;

export function projectShareStatus(
  status: ProjectStatus,
  t: Translate,
): string {
  switch (status) {
    case "planning":
      return t("Planning");
    case "active":
      return t("Active");
    case "paused":
      return t("Paused");
    case "someday":
      return t("Someday");
    case "done":
      return t("Done");
  }
}

export function projectShareTaskStatus(
  status: TaskStatus,
  t: Translate,
): string {
  switch (status) {
    case "inbox":
      return t("Inbox");
    case "todo":
      return t("Todo");
    case "doing":
      return t("Doing");
    case "waiting":
      return t("Waiting");
    case "someday":
      return t("Someday");
    case "done":
      return t("Done");
  }
}

export function projectShareGoal(goal: string, t: Translate): string {
  return t("Goal: ${goal}", { goal });
}

export function projectShareCount(
  { done, total }: ProjectShareProgress,
  t: Translate,
): string {
  return t("Done ${done} / ${total}", {
    done: String(done),
    total: String(total),
  });
}

export function projectShareEmpty(t: Translate): string {
  return t("No tasks to share in this project.");
}

export function projectShareHeading(
  snapshot: EditedShareSnapshot<"project">,
  t: Translate,
): string {
  const { year, month, day } = snapshot.date;
  return t("${title} (${status}) · ${date}", {
    title: snapshot.title,
    status: projectShareStatus(snapshot.status, t),
    date: t("${month}/${day}/${year}", {
      year: String(year),
      month: String(month),
      day: String(day),
    }),
  });
}

export function projectShareTextContent(
  snapshot: EditedShareSnapshot<"project">,
  t: Translate,
) {
  const items = snapshot.sections.flatMap((section) => section.items);
  const sections = ([false, true] as const).flatMap((done) => {
    const group = items.filter(({ mark }) => (mark === "done") === done);
    if (!group.length) return [];
    return [
      {
        heading: done ? t("Done") : t("Unfinished"),
        items: group.map(({ taskId, name, mark }) => ({
          name: name.trim() ? name : t("(No text)"),
          reference: {
            taskId,
            prefix: "",
            suffix: done
              ? ""
              : t(" (${status})", { status: projectShareTaskStatus(mark, t) }),
          },
        })),
      },
    ];
  });
  const paragraphs: string[] = [];
  if (snapshot.goal?.trim())
    paragraphs.push(projectShareGoal(snapshot.goal, t));
  paragraphs.push(
    t("Progress: ${progress}", {
      progress: projectShareCount(snapshot.progress, t),
    }),
  );
  return {
    note: snapshot.note,
    paragraphs,
    sections,
    emptyMessage: items.length ? undefined : projectShareEmpty(t),
  };
}
