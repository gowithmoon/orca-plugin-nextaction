import type { CalendarDate } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import type { StatsShareSnapshot } from "../share/share-snapshot";
import type {
  ReadStats,
  ReadStatsOptions,
  ReadStatsResult,
} from "./read-stats";

export type ReadStatsShare = (
  options: Pick<ReadStatsOptions, "scale" | "anchor">,
) => Promise<StatsShareSnapshot>;

function utcDate(day: CalendarDate): Date {
  return new Date(Date.UTC(day.year, day.month - 1, day.day));
}

function statsTitle(read: ReadStatsResult, locale: string): string {
  const { scale, first, last } = read.period;
  if (read.paging.current) {
    switch (scale) {
      case "week":
        return t("This week's stats");
      case "month":
        return t("This month's stats");
      case "year":
        return t("This year's stats");
    }
  }
  const date = utcDate(first);
  if (scale === "year") {
    return t("${year} stats", { year: String(first.year) });
  }
  if (scale === "month") {
    const month = new Intl.DateTimeFormat(locale, {
      timeZone: "UTC",
      month: locale === "zh-CN" ? "numeric" : "long",
    }).format(date);
    return t("${month} stats", { month });
  }
  const monthDay = new Intl.DateTimeFormat(locale, {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
  });
  const end = utcDate(last);
  const range =
    locale === "zh-CN"
      ? t("${start}–${end}", {
          start: monthDay.format(date),
          end:
            first.month === last.month
              ? new Intl.DateTimeFormat(locale, {
                  timeZone: "UTC",
                  day: "numeric",
                }).format(end)
              : monthDay.format(end),
        })
      : monthDay.formatRange(date, end);
  return t("${range} stats", { range });
}

export function createReadStatsShare(
  readStats: ReadStats,
  locale: () => string,
): ReadStatsShare {
  return async ({ scale, anchor }) => {
    const language = locale();
    const read = await readStats({ scale, anchor });
    const { period, totals, cells, distributions, generatedAt } = read;
    const date = new Intl.DateTimeFormat(language, {
      timeZone: "UTC",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
    return {
      kind: "stats",
      defaultTitle: statsTitle(read, language),
      periodLine: t("${first} – ${last}", {
        first: date.format(utcDate(period.first)),
        last: date.format(utcDate(period.last)),
      }),
      period,
      totals,
      cells,
      distributions,
      generatedAt,
      sections: [],
      ...(read.paging.current && { now: read.now }),
    };
  };
}
