import type { t as translate } from "../../shared/l10n/l10n";
import type { EditedShareSnapshot } from "./share-edits";
import type { NextActionsShareItem } from "./share-snapshot";

type Translate = typeof translate;

export function interpolate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\$\{([^}]+)\}/g, (placeholder, name: string) =>
    Object.hasOwn(values, name) ? (values[name] ?? placeholder) : placeholder,
  );
}

export function nextActionsShareSummary(
  { filterDescription, total }: EditedShareSnapshot<"next-actions">,
  t: Translate,
): string {
  const count =
    total === 1 ? t("1 item") : t("${count} items", { count: String(total) });
  return filterDescription
    ? interpolate(t("Filter: ${filter} · ${count}"), {
        filter: filterDescription,
        count,
      })
    : count;
}

export function nextActionsShareDue(
  due: NonNullable<NextActionsShareItem["due"]>,
  t: Translate,
  showYear = true,
): string {
  const { year, month, day } = due.date;
  const values = {
    year: String(year),
    month: String(month),
    day: String(day),
  };
  const date = showYear
    ? t("${year}/${month}/${day}", values)
    : t("${month}/${day}", values);
  return interpolate(due.overdue ? t("Overdue ${date}") : t("Due ${date}"), {
    date,
  });
}

function nextActionsShareTextItem(item: NextActionsShareItem, t: Translate) {
  const details = [
    item.mark === "doing" ? t("In progress") : "",
    item.projectName,
    item.due ? nextActionsShareDue(item.due, t) : "",
  ].filter(Boolean);
  return {
    name: item.name.trim() ? item.name : t("(No text)"),
    reference: {
      taskId: item.taskId,
      prefix: "",
      suffix: details.length
        ? interpolate(t(" (${details})"), {
            details: details.join(t(", ")),
          })
        : "",
    },
  };
}

export function nextActionsShareTextContent(
  snapshot: EditedShareSnapshot<"next-actions">,
  t: Translate,
) {
  const sections = snapshot.sections
    .filter((section) => section.items.length > 0)
    .map(({ heading, items }) => ({
      heading,
      items: items.map((item) => nextActionsShareTextItem(item, t)),
    }));
  return {
    note: snapshot.note,
    paragraphs: [nextActionsShareSummary(snapshot, t)],
    sections,
    emptyMessage: sections.length ? undefined : t("No next actions to share."),
  };
}
