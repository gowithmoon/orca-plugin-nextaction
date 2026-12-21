import { isOverdue } from "../../domain/task/overdue";
import type { ValuesChoice } from "../../domain/task/task-filter";
import { t } from "../../shared/l10n/l10n";
import { ratingName } from "../../shared/l10n/rating-name";
import { shareName } from "../share/share-format";
import type { NextActionsShareSnapshot } from "../share/share-snapshot";
import type { NextActionFilter, ReadNextActions } from "./read-next-actions";

export type ReadNextActionsShare = (
  filter?: NextActionFilter,
) => Promise<NextActionsShareSnapshot>;

function chosenValues(choice: ValuesChoice | undefined, none: string) {
  if (!choice) return [];
  return choice.none ? [...choice.values, none] : choice.values;
}

function describeFilter(filter: NextActionFilter): string {
  const dimensions = [
    [t("Context"), chosenValues(filter.contexts, t("No context"))],
    [t("Tag"), chosenValues(filter.tags, t("No tag"))],
    [
      t("Importance"),
      filter.importance?.map((level) => ratingName(level, t)) ?? [],
    ],
    [t("Urgency"), filter.urgency?.map((level) => ratingName(level, t)) ?? []],
  ] as const;
  return dimensions
    .filter(([, values]) => values.length > 0)
    .map(([label, values]) =>
      t("${label} ${values}", {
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
            projectName: project ? shareName(project.text) : null,
            due: task.due
              ? { date: task.due, overdue: isOverdue(task, today) }
              : null,
          })),
        },
      ],
    };
  };
}
