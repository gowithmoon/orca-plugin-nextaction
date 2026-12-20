import { isOverdue } from "../../domain/task/overdue";
import type { Rating } from "../../domain/task/task";
import type { ValuesChoice } from "../../domain/task/task-filter";
import { t } from "../../shared/l10n/l10n";
import { interpolate } from "../share/next-actions-share-text";
import type { NextActionsShareSnapshot } from "../share/share-snapshot";
import type { NextActionFilter, ReadNextActions } from "./read-next-actions";

export type ReadNextActionsShare = (
  filter?: NextActionFilter,
) => Promise<NextActionsShareSnapshot>;

function chosenValues(choice: ValuesChoice | undefined, none: string) {
  if (!choice) return [];
  return choice.none ? [...choice.values, none] : choice.values;
}

function ratingName(level: Rating) {
  switch (level) {
    case 1:
      return t("Lowest");
    case 2:
      return t("Very low");
    case 3:
      return t("Low");
    case 4:
      return t("Medium");
    case 5:
      return t("High");
    case 6:
      return t("Very high");
    case 7:
      return t("Highest");
  }
}

function describeFilter(filter: NextActionFilter): string {
  const dimensions = [
    [t("Context"), chosenValues(filter.contexts, t("No context"))],
    [t("Tag"), chosenValues(filter.tags, t("No tag"))],
    [t("Importance"), filter.importance?.map(ratingName) ?? []],
    [t("Urgency"), filter.urgency?.map(ratingName) ?? []],
  ] as const;
  return dimensions
    .filter(([, values]) => values.length > 0)
    .map(([label, values]) =>
      interpolate(t("${label} ${values}"), {
        label,
        values: values.join(t(", ")),
      }),
    )
    .join(t("; "));
}

export function createReadNextActionsShare(
  readNextActions: ReadNextActions,
): ReadNextActionsShare {
  return async (filter = {}) => {
    // The view may keep a selected task that left the list. Share only the
    // actual next actions matching the filter, in the query's score order.
    const { items, today, readAt } = await readNextActions({ filter });
    return {
      kind: "next-actions",
      defaultTitle: t("Next actions"),
      date: today,
      generatedAt: readAt,
      filterDescription: describeFilter(filter),
      total: items.length,
      sections: [
        {
          items: items.map(({ task, project }) => ({
            taskId: task.id,
            name: task.text,
            mark: task.status === "doing" ? "doing" : "todo",
            projectName: project
              ? project.text.trim()
                ? project.text
                : t("(No text)")
              : null,
            due: task.due
              ? { date: task.due, overdue: isOverdue(task, today) }
              : null,
          })),
        },
      ],
    };
  };
}
