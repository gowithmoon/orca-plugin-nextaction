import type {
  DistributionDimension,
  DistributionItem,
} from "../../domain/stats/distributions";
import type { NowCounts } from "../../domain/stats/now-counts";
import type { t as translate } from "../../shared/l10n/l10n";
import type { EditedShareSnapshot } from "./share-edits";

type Translate = typeof translate;

export const statsShareDimensions = ["context", "tag", "importance"] as const;

export function statsShareDistributionHeading(
  dimension: DistributionDimension,
  t: Translate,
): string {
  switch (dimension) {
    case "context":
      return t("Context");
    case "tag":
      return t("Tag");
    case "importance":
      return t("Importance");
  }
}

export function statsShareDistributionName(
  item: DistributionItem,
  t: Translate,
): string {
  switch (item.dimension) {
    case "context":
      if (item.value === null) return t("No context");
      return item.value.startsWith("@") ? item.value : `@${item.value}`;
    case "tag":
      return item.value === null ? t("No tag") : `#${item.value}`;
    case "importance":
      switch (item.value) {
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
}

export function statsShareNow(now: NowCounts, t: Translate): readonly string[] {
  const countOf = (label: string, count: number) =>
    t("${label}: ${count}", { label, count: String(count) });
  return [
    countOf(t("Next actions"), now.nextActions),
    countOf(t("Doing"), now.doing),
    countOf(t("Waiting"), now.waiting),
    countOf(t("Overdue"), now.overdue),
  ];
}

export function statsShareSkips(count: number, t: Translate): string {
  return count === 1
    ? t("Skipped once")
    : t("Skipped ${n} times", { n: String(count) });
}

export function statsShareEmptyMessage(
  totals: EditedShareSnapshot<"stats">["totals"],
  t: Translate,
): string | undefined {
  if (totals.completions > 0) return undefined;
  return totals.skips > 0
    ? t("Nothing completed in this period")
    : t("Nothing completed or skipped in this period");
}

export function statsShareTextContent(
  snapshot: EditedShareSnapshot<"stats">,
  t: Translate,
) {
  const { totals, distributions, now } = snapshot;
  const sections: { heading: string; items: readonly string[] }[] = [];
  const completed =
    totals.completions === 1
      ? t("Completed once")
      : t("Completed ${n} times", { n: String(totals.completions) });
  if (now) sections.push({ heading: t("Now"), items: statsShareNow(now, t) });
  const emptyMessage = statsShareEmptyMessage(totals, t);
  if (!emptyMessage) {
    for (const dimension of statsShareDimensions) {
      sections.push({
        heading: statsShareDistributionHeading(dimension, t),
        items: distributions[dimension].map((item) =>
          t("${label}: ${count}", {
            label: statsShareDistributionName(item, t),
            count: String(item.completions),
          }),
        ),
      });
    }
  }
  return {
    summary: `${completed} · ${statsShareSkips(totals.skips, t)}`,
    sections,
    emptyMessage,
  };
}
