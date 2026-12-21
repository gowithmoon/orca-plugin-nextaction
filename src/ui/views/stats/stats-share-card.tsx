import type * as React from "react";
import type { EditedShareSnapshot } from "../../../application/share/share-edits";
import {
  statsShareDimensions,
  statsShareDistributionHeading,
  statsShareDistributionName,
  statsShareEmptyMessage,
  statsShareNow,
  statsShareSkips,
} from "../../../application/share/stats-share-text";
import { t } from "../../../shared/l10n/l10n";
import {
  ShareCard,
  ShareCardRemaining,
  type ShareCardTheme,
} from "../../share/share-card";
import { chartLabel } from "./stats-period-text";

type StatsShare = EditedShareSnapshot<"stats">;

function StatsShareChart({
  snapshot,
  number,
}: {
  snapshot: StatsShare;
  number: Intl.NumberFormat;
}) {
  const chart = snapshot.card.chart;
  const { scale } = snapshot.period;
  const formatter = new Intl.DateTimeFormat(orca.state.locale, {
    timeZone: "UTC",
    ...(scale === "year"
      ? { month: "short" }
      : scale === "week"
        ? { weekday: "short" }
        : { day: "numeric" }),
  });
  const most = Math.max(1, ...chart.map((cell) => cell.completions));
  return (
    <figure className="nextaction-share-stats-chart">
      <figcaption className="nextaction-share-card-heading">
        {chartLabel(scale)}
      </figcaption>
      <ul className="nextaction-share-stats-columns">
        {chart.map(({ first, completions }) => {
          const date = formatter.format(
            Date.UTC(first.year, first.month - 1, first.day),
          );
          return (
            <li key={`${first.month}-${first.day}`}>
              <div className="nextaction-share-stats-bar-space">
                {completions > 0 && number.format(completions)}
                <span style={{ height: `${(completions / most) * 64}px` }} />
              </div>
              <span>{date}</span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

function StatsShareDistributions({
  snapshot,
  number,
}: {
  snapshot: StatsShare;
  number: Intl.NumberFormat;
}) {
  return (
    <div className="nextaction-share-stats-distributions">
      {statsShareDimensions.map((dimension) => {
        const { items, remaining } = snapshot.card.distributions[dimension];
        const most = items[0]?.completions || 1;
        return (
          <section key={dimension}>
            <h3 className="nextaction-share-card-heading">
              {statsShareDistributionHeading(dimension, t)}
            </h3>
            <ul className="nextaction-share-card-list">
              {items.map((item) => (
                <li key={JSON.stringify(item.value)}>
                  <span className="nextaction-share-stats-bucket">
                    {statsShareDistributionName(item, t)}
                  </span>
                  <span
                    className="nextaction-share-stats-track"
                    aria-hidden="true"
                  >
                    <span
                      style={{ width: `${(item.completions / most) * 100}%` }}
                    />
                  </span>
                  <span>{number.format(item.completions)}</span>
                </li>
              ))}
            </ul>
            <ShareCardRemaining count={remaining} />
          </section>
        );
      })}
    </div>
  );
}

export function StatsShareCard({
  snapshot,
  theme,
  watermark,
  cardRef,
}: {
  snapshot: StatsShare;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
}) {
  const { totals, now } = snapshot;
  const number = new Intl.NumberFormat(orca.state.locale);
  const empty = statsShareEmptyMessage(totals, t);
  return (
    <ShareCard
      dateLabel={snapshot.periodLine}
      title={snapshot.title}
      shareNote={snapshot.shareNote}
      generatedAt={snapshot.generatedAt}
      theme={theme}
      watermark={watermark}
      cardRef={cardRef}
    >
      <div className="nextaction-share-stats-totals">
        <span>
          <strong>{number.format(totals.completions)}</strong>{" "}
          {t("Completions")}
        </span>
        <span>{statsShareSkips(totals.skips, t)}</span>
      </div>
      {!empty && <StatsShareChart snapshot={snapshot} number={number} />}
      {now && (
        <div className="nextaction-share-stats-now">
          <strong>{t("Now")}</strong>
          {statsShareNow(now, t).map((count) => (
            <span key={count}>{count}</span>
          ))}
        </div>
      )}
      {empty ? (
        <p className="nextaction-share-card-empty">{empty}</p>
      ) : (
        <StatsShareDistributions snapshot={snapshot} number={number} />
      )}
    </ShareCard>
  );
}
