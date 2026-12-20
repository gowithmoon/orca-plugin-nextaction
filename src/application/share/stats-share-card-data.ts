import type {
  DistributionDimension,
  DistributionItem,
} from "../../domain/stats/distributions";
import type { StatsShareSnapshot } from "./share-snapshot";

interface CardSelection<Item> {
  readonly items: readonly Item[];
  readonly remaining: number;
}

export interface StatsShareCardData {
  readonly chart: CardSelection<StatsShareSnapshot["cells"][number]>;
  readonly distributions: Readonly<
    Record<DistributionDimension, CardSelection<DistributionItem>>
  >;
}

function topDistribution(
  items: readonly DistributionItem[],
): CardSelection<DistributionItem> {
  return {
    items: items
      .toSorted((left, right) => right.completions - left.completions)
      .slice(0, 3),
    remaining: Math.max(0, items.length - 3),
  };
}

function completionChart(
  cells: StatsShareSnapshot["cells"],
): StatsShareCardData["chart"] {
  if (cells.length <= 12) return { items: cells, remaining: 0 };
  const items = cells
    .map((cell, index) => ({ cell, index }))
    .sort((left, right) => right.cell.completions - left.cell.completions)
    .slice(0, 12)
    .sort((left, right) => left.index - right.index)
    .map(({ cell }) => cell);
  return { items, remaining: cells.length - items.length };
}

export function statsShareCardData(
  snapshot: StatsShareSnapshot,
): StatsShareCardData {
  const { context, tag, importance } = snapshot.distributions;
  return {
    chart: completionChart(snapshot.cells),
    distributions: {
      context: topDistribution(context),
      tag: topDistribution(tag),
      importance: topDistribution(importance),
    },
  };
}
