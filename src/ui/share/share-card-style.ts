export const shareCardWidth = 540;

export const shareCardCss = `
.nextaction-share-card {
  --card-bg: #fbfcfe;
  --card-text: #192033;
  --card-muted: #596479;
  --card-line: #e7eaf1;
  --card-accent: #3557e8;
  --card-accent-soft: #e8edfd;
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
}

.nextaction-share-card .nextaction-share-card-date {
  color: var(--card-muted);
  font-size: 13px;
  letter-spacing: 0.02em;
}

.nextaction-share-card .nextaction-share-card-title {
  margin: 2px 0 0;
  font-size: 26px;
  line-height: 1.3;
  font-weight: 700;
}

.nextaction-share-card .nextaction-share-card-note {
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
  margin: 0;
  padding: 7px 0;
  border-top: 1px solid var(--card-line);
}

.nextaction-share-card .nextaction-share-card-row[data-scheduled] {
  grid-template-columns: 88px 16px minmax(0, 1fr);
}

.nextaction-share-card .nextaction-share-card-row:first-child {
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
