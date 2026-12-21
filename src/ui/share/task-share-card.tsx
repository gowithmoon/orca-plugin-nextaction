import type * as React from "react";
import type { EditedShareSnapshot } from "../../application/share/share-edits";
import type { TaskStatus } from "../../domain/task/task";
import { statusLabel } from "../components/status-label";
import { ShareCard, type ShareCardTheme } from "./share-card";

function StatusRing({ dashed = false }: { dashed?: boolean }) {
  return (
    <circle
      cx="8"
      cy="8"
      r="6.25"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeDasharray={dashed ? "2.4 2.2" : undefined}
    />
  );
}

function StatusGlyph({ status }: { status: TaskStatus }) {
  switch (status) {
    case "inbox":
      return (
        <g fill="none" stroke="currentColor" strokeWidth="1.4">
          <rect x="2.5" y="3" width="11" height="10" rx="2.5" />
          <path d="M2.5 9h3l1 1.6h3l1-1.6h3" strokeLinejoin="round" />
        </g>
      );
    case "todo":
      return <StatusRing />;
    case "doing":
      return (
        <>
          <StatusRing />
          <path d="M8 3.5a4.5 4.5 0 0 1 0 9Z" fill="currentColor" />
        </>
      );
    case "waiting":
      return (
        <>
          <StatusRing />
          <path
            d="M8 5v3.3l2.1 1.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case "someday":
      return <StatusRing dashed />;
    case "done":
      return (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path
            className="nextaction-share-card-check-path"
            d="M4.9 8.3l2.1 2.1 4.1-4.4"
            fill="none"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
  }
}

export function TaskShareCard({
  snapshot,
  theme,
  watermark,
  cardRef,
}: {
  snapshot: EditedShareSnapshot<"task">;
  theme: ShareCardTheme;
  watermark: boolean;
  cardRef: React.Ref<HTMLElement>;
}) {
  const { status } = snapshot;
  const color = `var(--card-status-${status})`;
  return (
    <ShareCard
      date={snapshot.date}
      dateRowEnd={
        <span className="nextaction-share-card-task-status" style={{ color }}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <StatusGlyph status={status} />
          </svg>
          {statusLabel(status)}
        </span>
      }
      title={snapshot.title}
      titleAccentColor={color}
      shareNote={snapshot.shareNote}
      generatedAt={snapshot.generatedAt}
      theme={theme}
      watermark={watermark}
      cardRef={cardRef}
    />
  );
}
