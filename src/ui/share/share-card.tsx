import type * as React from "react";
import type { CalendarDate } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";

export type ShareCardTheme = "light" | "dark";

export function ShareCard(
  props: (
    | { date: CalendarDate; dateLabel?: never }
    | { date?: never; dateLabel: string }
  ) & {
    dateRowEnd?: React.ReactNode;
    title: string;
    titleAccentColor?: string;
    titleBadge?: string;
    shareNote: string;
    generatedAt: Date;
    theme: ShareCardTheme;
    watermark: boolean;
    cardRef?: React.Ref<HTMLElement>;
    children?: React.ReactNode;
  },
) {
  const { date, generatedAt } = props;
  const locale = orca.state.locale;
  const day =
    date === undefined
      ? props.dateLabel
      : new Intl.DateTimeFormat(locale, {
          timeZone: "UTC",
          month: "long",
          day: "numeric",
          weekday: "short",
        }).format(Date.UTC(date.year, date.month - 1, date.day));
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(generatedAt);

  return (
    <article
      className="nextaction-share-card"
      data-theme={props.theme}
      ref={props.cardRef}
    >
      <header>
        {props.dateRowEnd == null ? (
          <div className="nextaction-share-card-date">{day}</div>
        ) : (
          <div className="nextaction-share-card-date-row">
            <div className="nextaction-share-card-date">{day}</div>
            {props.dateRowEnd}
          </div>
        )}
        <h2
          className="nextaction-share-card-title"
          data-accented={props.titleAccentColor ? "" : undefined}
        >
          {props.title}
          {props.titleBadge && (
            <span className="nextaction-share-card-tag nextaction-share-card-title-badge">
              {props.titleBadge}
            </span>
          )}
        </h2>
        {props.titleAccentColor && (
          <div
            className="nextaction-share-card-title-accent"
            style={{ backgroundColor: props.titleAccentColor }}
            aria-hidden="true"
          />
        )}
        {props.shareNote && (
          <p className="nextaction-share-card-share-note">{props.shareNote}</p>
        )}
      </header>
      {props.children}
      <footer className="nextaction-share-card-footer">
        {props.watermark && (
          <span className="nextaction-share-card-brand">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <rect
                className="nextaction-share-card-check"
                x="1.5"
                y="1.5"
                width="13"
                height="13"
                rx="4"
              />
              <ShareCardCheckPath />
            </svg>
            <span>{t("NextAction")}</span>
            <span className="nextaction-share-card-orca">{t("Orca Note")}</span>
          </span>
        )}
        <span className="nextaction-share-card-generated">
          {t("Generated ${dateTime}", { dateTime })}
        </span>
      </footer>
    </article>
  );
}

export function ShareCardCheckPath() {
  return (
    <path
      className="nextaction-share-card-check-path"
      d="M4.7 8.2l2.2 2.2 4.4-4.7"
      fill="none"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function ShareCardHideButton(props: {
  name: string;
  onHide: () => void;
}) {
  return (
    <button
      type="button"
      className="nextaction-share-card-hide"
      data-share-preview-only=""
      aria-label={t("Hide ${name}", { name: props.name })}
      onClick={props.onHide}
    >
      ×
    </button>
  );
}

export function ShareCardRemaining({ count }: { count: number }) {
  if (!count) return null;
  return (
    <div className="nextaction-share-card-more">
      {count === 1
        ? t("1 more item")
        : t("${count} more items", {
            count: count.toLocaleString(orca.state.locale),
          })}
    </div>
  );
}
