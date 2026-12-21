export const shareCardWidth = 540;

export const shareCardCss = `
.nextaction-share-card {
  --card-bg: #fbfcfe;
  --card-text: #192033;
  --card-muted: #596479;
  --card-line: #e7eaf1;
  --card-accent: #3557e8;
  --card-accent-soft: #e8edfd;
  --card-overdue: #b62b2b;
  --card-status-inbox: #687488;
  --card-status-todo: #596479;
  --card-status-doing: #3557e8;
  --card-status-waiting: #986013;
  --card-status-someday: #754fc7;
  --card-status-done: #2443c7;
  box-sizing: border-box;
  width: ${shareCardWidth}px;
  margin: 0;
  padding: 28px 28px 18px;
  border-radius: 18px;
  background: var(--card-bg);
  color: var(--card-text);
  display: flex;
  flex-direction: column;
  gap: 18px;
  font: 15px/1.6 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.nextaction-share-card[data-theme="dark"] {
  --card-bg: #181b22;
  --card-text: #e8ebf2;
  --card-muted: #a0a7b6;
  --card-line: #2a2f3a;
  --card-accent: #8297ff;
  --card-accent-soft: #262d4a;
  --card-overdue: #ff9b9b;
  --card-status-inbox: #8a93a6;
  --card-status-todo: #a0a7b6;
  --card-status-doing: #8297ff;
  --card-status-waiting: #f0b35a;
  --card-status-someday: #b39cff;
  --card-status-done: #9cb7ff;
}

.nextaction-share-card .nextaction-share-card-date {
  color: var(--card-muted);
  font-size: 13px;
  letter-spacing: 0.02em;
}

.nextaction-share-card .nextaction-share-card-date-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.nextaction-share-card .nextaction-share-card-task-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.nextaction-share-card .nextaction-share-card-task-status svg {
  width: 16px;
  height: 16px;
  flex: none;
}

.nextaction-share-card .nextaction-share-card-task-details {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 14px;
}

.nextaction-share-card .nextaction-share-card-task-details > div {
  display: flex;
  align-items: center;
  gap: 8px;
}

.nextaction-share-card .nextaction-share-card-task-details svg {
  width: 15px;
  height: 15px;
  flex: none;
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-task-recurrence {
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-task-recurrence b {
  color: var(--card-text);
  font-weight: 600;
}

.nextaction-share-card .nextaction-share-card-task-details [data-overdue],
.nextaction-share-card .nextaction-share-card-task-details [data-overdue] svg {
  color: var(--card-overdue);
}

.nextaction-share-card .nextaction-share-card-task-ratings {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  color: var(--card-muted);
  font-size: 12px;
}

.nextaction-share-card .nextaction-share-card-task-level {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.nextaction-share-card .nextaction-share-card-task-level b {
  color: var(--card-text);
  font-size: 14px;
  white-space: nowrap;
}

.nextaction-share-card .nextaction-share-card-task-meter {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  flex: 0 1 81px;
  gap: 3px;
  height: 6px;
}

.nextaction-share-card .nextaction-share-card-task-meter > span {
  border-radius: 3px;
  background: var(--card-line);
}

.nextaction-share-card .nextaction-share-card-task-meter > [data-filled] {
  background: var(--card-accent);
}

.nextaction-share-card .nextaction-share-card-task-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.nextaction-share-card .nextaction-share-card-task-chips > span {
  box-sizing: border-box;
  max-width: 100%;
  padding: 1px 10px;
  border-radius: 999px;
  box-shadow: inset 0 0 0 1px var(--card-line);
  font-size: 12px;
  line-height: 1.7;
}

.nextaction-share-card .nextaction-share-card-task-chips > [data-tag] {
  box-shadow: none;
  background: var(--card-accent-soft);
  color: var(--card-accent);
}

.nextaction-share-card .nextaction-share-card-task-note {
  margin: 0;
  padding: 2px 0 2px 16px;
  border-left: 3px solid;
  font-family: "Songti SC", "Noto Serif CJK SC", "Source Han Serif SC", SimSun, Georgia, serif;
  white-space: pre-wrap;
}

.nextaction-share-card .nextaction-share-card-task-note > span {
  display: block;
  margin-bottom: 2px;
  color: var(--card-muted);
  font: 600 11px/1.6 system-ui, "PingFang SC", "Microsoft YaHei", sans-serif;
  letter-spacing: 0.04em;
}

.nextaction-share-card .nextaction-share-card-task-custom-properties {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
  gap: 4px 16px;
  margin: 0;
  overflow-wrap: anywhere;
}

.nextaction-share-card .nextaction-share-card-task-custom-properties > dt {
  max-width: 150px;
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-task-custom-properties > dd {
  margin: 0;
  white-space: pre-wrap;
}

.nextaction-share-card .nextaction-share-card-task-subtasks-heading {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 6px;
  color: var(--card-muted);
  font-size: 12px;
  font-weight: 600;
}

.nextaction-share-card .nextaction-share-card-task-subtasks-track {
  height: 6px;
  margin: 0 0 6px;
  border-radius: 6px;
  background: var(--card-accent-soft);
}

.nextaction-share-card .nextaction-share-card-task-subtasks-track > div {
  height: 100%;
  border-radius: inherit;
  background: var(--card-accent);
}

.nextaction-share-card .nextaction-share-card-title {
  margin: 2px 0 0;
  font-size: 26px;
  line-height: 1.3;
  font-weight: 700;
}

.nextaction-share-card .nextaction-share-card-title[data-accented] {
  margin-top: 12px;
  font-size: 30px;
  line-height: 1.25;
  letter-spacing: -0.01em;
}

.nextaction-share-card .nextaction-share-card-title-accent {
  width: 44px;
  height: 4px;
  margin-top: 14px;
  border-radius: 2px;
}

.nextaction-share-card .nextaction-share-card-title-accent + .nextaction-share-card-share-note {
  margin-top: 12px;
}

.nextaction-share-card .nextaction-share-card-share-note {
  margin: 4px 0 0;
  color: var(--card-muted);
  font-size: 14px;
  white-space: pre-wrap;
}

.nextaction-share-card .nextaction-share-card-heading {
  margin: 0 0 2px;
  font-size: 12px;
  font-weight: 600;
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.nextaction-share-card .nextaction-share-card-row {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  column-gap: 10px;
  align-items: start;
  position: relative;
}

.nextaction-share-card .nextaction-share-review-text-row {
  display: block;
}

.nextaction-share-card .nextaction-share-card-row,
.nextaction-share-card .nextaction-share-review-text-row {
  margin: 0;
  padding: 7px 0;
  border-top: 1px solid var(--card-line);
}

.nextaction-share-card .nextaction-share-card-row[data-scheduled] {
  grid-template-columns: 88px 16px minmax(0, 1fr);
}

.nextaction-share-card .nextaction-share-card-row:first-child,
.nextaction-share-card .nextaction-share-review-text-row:first-child {
  border-top: 0;
}

.nextaction-share-card .nextaction-share-card-time {
  color: var(--card-muted);
  font-size: 13px;
  padding-top: 1px;
  white-space: nowrap;
}

.nextaction-share-card .nextaction-share-card-icon {
  width: 16px;
  height: 16px;
  margin-top: 4px;
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-check {
  fill: var(--card-accent);
}

.nextaction-share-card .nextaction-share-card-check-path {
  stroke: var(--card-bg);
}

.nextaction-share-card .nextaction-share-card-name {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.nextaction-share-card .nextaction-share-card-row[data-mark="done"] .nextaction-share-card-name {
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-next-summary {
  margin: 0 0 6px;
  color: var(--card-muted);
  font-size: 14px;
}

.nextaction-share-card .nextaction-share-card-next-details {
  color: var(--card-muted);
  font-size: 12px;
}

.nextaction-share-card .nextaction-share-card-next-details [data-overdue] {
  color: var(--card-overdue);
}

.nextaction-share-card .nextaction-share-card-tag {
  margin-left: 8px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--card-line);
  color: var(--card-muted);
  font-size: 11px;
  white-space: nowrap;
}

.nextaction-share-card .nextaction-share-card-hide {
  position: absolute;
  top: 5px;
  right: -25px;
  width: 24px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--card-muted);
  font: inherit;
  cursor: pointer;
}

.nextaction-share-card .nextaction-share-card-hide:is(:hover, :focus-visible) {
  color: var(--card-accent);
  background: var(--card-accent-soft);
}

.nextaction-share-card .nextaction-share-card-empty {
  margin: 0;
  padding: 22px 0 12px;
  color: var(--card-muted);
}

.nextaction-share-card .nextaction-share-card-more {
  color: var(--card-muted);
  font-size: 13px;
  padding-top: 9px;
  border-top: 1px dashed var(--card-line);
}

.nextaction-share-card .nextaction-share-card-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--card-line);
  color: var(--card-muted);
  font-size: 11px;
}

.nextaction-share-card .nextaction-share-card-brand {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.nextaction-share-card .nextaction-share-card-brand svg {
  width: 14px;
  height: 14px;
  flex: none;
}

.nextaction-share-card .nextaction-share-card-orca {
  padding-left: 10px;
  border-left: 1px solid var(--card-line);
}

.nextaction-share-card .nextaction-share-card-generated {
  margin-left: auto;
}

.nextaction-share-card .nextaction-share-stats-totals {
  display: flex;
  align-items: baseline;
  gap: 18px;
  color: var(--card-muted);
  font-size: 13px;
}

.nextaction-share-card .nextaction-share-card-title-badge {
  vertical-align: middle;
  font-size: 13px;
}

.nextaction-share-card .nextaction-share-card-goal {
  margin: 0 0 8px;
  color: var(--card-muted);
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  overflow: hidden;
  white-space: pre-wrap;
}

.nextaction-share-card .nextaction-share-card-meter,
.nextaction-share-card .nextaction-share-card-done-count {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--card-muted);
  font-size: 13px;
}

.nextaction-share-card .nextaction-share-stats-totals strong {
  color: var(--card-accent);
  font-size: 40px;
  line-height: 1;
}

.nextaction-share-card .nextaction-share-review-totals {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
  color: var(--card-muted);
  font-size: 13px;
}

.nextaction-share-card .nextaction-share-review-totals strong {
  display: block;
  margin-bottom: 4px;
  color: var(--card-accent);
  font-size: 40px;
  line-height: 1;
}

.nextaction-share-card .nextaction-share-review-ai-summary {
  margin: 0;
  white-space: pre-wrap;
}

.nextaction-share-card .nextaction-share-stats-chart {
  margin: 0;
}

.nextaction-share-card .nextaction-share-stats-columns {
  display: flex;
  gap: 3px;
  margin: 0;
  padding: 0 0 5px;
  list-style: none;
  text-align: center;
  color: var(--card-muted);
  font-size: 11px;
}

.nextaction-share-card .nextaction-share-stats-columns li {
  flex: 1 1 0;
  min-width: 0;
  margin: 0;
}

.nextaction-share-card .nextaction-share-stats-bar-space {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  height: 86px;
  border-bottom: 1px solid var(--card-line);
}

.nextaction-share-card .nextaction-share-stats-bar-space span {
  width: 64%;
  border-radius: 4px 4px 0 0;
  background: var(--card-accent);
}

.nextaction-share-card .nextaction-share-stats-now {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
  padding: 7px 10px;
  border-radius: 8px;
  background: var(--card-accent-soft);
  font-size: 12px;
}

.nextaction-share-card .nextaction-share-stats-now span {
  white-space: nowrap;
}

.nextaction-share-card .nextaction-share-stats-distributions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.nextaction-share-card .nextaction-share-stats-distributions li {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr) auto;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 12px;
}

.nextaction-share-card .nextaction-share-stats-bucket {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nextaction-share-card .nextaction-share-stats-track {
  height: 5px;
  border-radius: 4px;
  background: var(--card-accent-soft);
}

.nextaction-share-card .nextaction-share-stats-track span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--card-accent);
}
.nextaction-share-card .nextaction-share-card-track {
  flex: 1;
  height: 7px;
  border-radius: 7px;
  overflow: hidden;
  background: var(--card-accent-soft);
}

.nextaction-share-card .nextaction-share-card-fill {
  height: 100%;
  background: var(--card-accent);
}

.nextaction-share-card .nextaction-share-card-project-row {
  grid-template-columns: minmax(0, 1fr) auto;
}

.nextaction-share-card .nextaction-share-card-state {
  color: var(--card-muted);
  font-size: 13px;
  white-space: nowrap;
}

`;
