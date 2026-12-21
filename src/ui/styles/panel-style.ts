// The plugin panel's style sheet, injected through the registry. Orca's CSS
// variables only; class names start with `nextaction-`.
import { panelTierWidths, sidePaneWidth } from "../panel/tiers";

export const panelCss = `
.nextaction-panel {
  /* The tier thresholds, for reference; the shell picks the tier in code. */
  --nextaction-tier-medium: ${panelTierWidths.medium}px;
  --nextaction-tier-wide: ${panelTierWidths.wide}px;
  --nextaction-side-min: ${sidePaneWidth.min}px;
  --nextaction-side-max: ${sidePaneWidth.max}px;
  --nextaction-side-ratio: ${sidePaneWidth.ratio * 100}%;
  display: flex;
  flex-direction: column;
  /* Orca's panel wrapper is a row flex box; without these the panel shrinks
     to its content's width and never leaves the narrow tier (plugin-panel-writes). */
  flex: 1 1 0;
  width: 100%;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  box-sizing: border-box;
  background-color: var(--orca-color-bg-1);
  color: var(--orca-color-text-1);
  font-family: var(--orca-fontfamily-ui);
  font-size: var(--orca-fontsize-sm);
  /* Orca panels do not let text be selected (editor-sidetool-panel). */
  user-select: text;
}

/* The editor that lets the panel write (ui/panel/hidden-editor.tsx). */
.nextaction-hidden-editor {
  display: none;
}

/*
 * The panel's popup layer (ui/components/popup-layer.tsx), under body: over
 * every panel (each .orca-hideable is z-index 10), under Orca's windows
 * (ModalOverlay, 400 and up). Measured in Orca (orca-popup-container,
 * round 2). Like the windows' layer, it lets the pointer through until
 * Orca's popup in it takes it while open.
 */
.nextaction-panel-popup-layer {
  position: fixed;
  inset: 0;
  z-index: 99;
}

:where(.nextaction-panel-popup-layer) {
  pointer-events: none;
}

.nextaction-panel *,
.nextaction-panel *::before,
.nextaction-panel *::after {
  box-sizing: border-box;
}

.nextaction-panel-header {
  display: flex;
  align-items: center;
  gap: var(--orca-spacing-sm);
  flex: 0 0 auto;
  min-height: var(--orca-height-headbar);
  padding: var(--orca-spacing-sm) var(--orca-spacing-md);
  border-bottom: var(--orca-border-separator);
  user-select: none;
}

.nextaction-panel-nav {
  /* Holds the measuring row (panel-navigation.tsx). */
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--orca-spacing-xs);
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
}

/* The items' widths, measured out of sight to pick how far the navigation
   folds (#225). */
.nextaction-panel-nav-measure {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  width: max-content;
  visibility: hidden;
  pointer-events: none;
}

.nextaction-panel-nav-measure > .nextaction-panel-nav-item {
  flex: 0 0 auto;
}

.nextaction-panel-nav-measure > [data-measure="named"] {
  font-weight: var(--orca-fontweight-lg);
}

/* Pills (#48): the current view filled and bold, the others plain text. */
.nextaction-panel-nav-item {
  display: inline-flex;
  align-items: center;
  gap: var(--orca-spacing-sm);
  flex: 0 1 auto;
  min-width: 0;
  height: var(--orca-height-segmented);
  padding: 0 var(--orca-spacing-md);
  border: none;
  border-radius: var(--orca-radius-md);
  background: transparent;
  color: var(--orca-color-text-2);
  font: inherit;
  cursor: pointer;
}

.nextaction-panel-nav-item:hover {
  color: var(--orca-color-text-1);
}

.nextaction-panel-nav-item[aria-selected="true"] {
  background-color: var(--orca-color-bg-2);
  color: var(--orca-color-text-1);
  font-weight: var(--orca-fontweight-lg);
}

.nextaction-panel-nav-item:focus-visible {
  outline: var(--orca-border-box);
  outline-offset: 2px;
}

.nextaction-panel-nav-item > .ti {
  flex: 0 0 auto;
  font-size: var(--orca-fontsize-md);
}

.nextaction-panel-nav-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* A small grey badge; tinted from the text colour, so it shows on the
   current item's fill as well as on the panel's background. */
.nextaction-panel-nav-count {
  flex: 0 0 auto;
  min-width: calc(var(--orca-fontsize-xs) * 1.6);
  padding: 0 var(--orca-spacing-xs);
  border-radius: calc(var(--orca-fontsize-xs) * var(--orca-lineheight-sm));
  background-color: color-mix(in srgb, var(--orca-color-text-2) 15%, transparent);
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-xs);
  font-weight: normal;
  line-height: var(--orca-lineheight-sm);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

/* Folded to its icon (#225): the name a tooltip, the count a small badge
   at the top right, inside the item so the navigation does not clip it.
   Opaque, so it reads over the icon's corner. */
.nextaction-panel-nav-item[data-icon-only] {
  position: relative;
}

.nextaction-panel-nav-item[data-icon-only] .nextaction-panel-nav-label {
  display: none;
}

.nextaction-panel-nav-item[data-icon-only] .nextaction-panel-nav-count {
  position: absolute;
  top: 0;
  right: 0;
  min-width: calc(var(--orca-fontsize-xs) * 1.3);
  padding: 0 2px;
  background-color: color-mix(
    in srgb,
    var(--orca-color-text-2) 20%,
    var(--orca-color-bg-1)
  );
  font-size: calc(var(--orca-fontsize-xs) * 0.85);
}

.nextaction-panel-actions {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
}

.nextaction-panel-body {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}

.nextaction-panel-view {
  flex: 1 1 auto;
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  padding: var(--orca-spacing-md) var(--orca-spacing-lg);
}

.nextaction-panel-side {
  /* The task panel fills it; its own body scrolls. */
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  width: clamp(
    var(--nextaction-side-min),
    var(--nextaction-side-ratio),
    var(--nextaction-side-max)
  );
  min-width: 0;
  overflow-x: hidden;
  overflow-y: auto;
  border-left: var(--orca-border-separator);
  background-color: var(--orca-color-bg-1);
}

.nextaction-view-header {
  /* The filter panel hangs from it (component-style.ts). */
  position: relative;
  display: flex;
  align-items: baseline;
  gap: var(--orca-spacing-sm);
  min-width: 0;
  margin-bottom: var(--orca-spacing-md);
}

/* The largest, heaviest text in the plugin panel (#48). */
.nextaction-view-title {
  margin: 0;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: var(--orca-fontsize-lg);
  font-weight: var(--orca-fontweight-xl);
  line-height: var(--orca-lineheight-sm);
}

/* Narrow tier only, unless filtered (view-header.tsx). */
.nextaction-view-count {
  flex: 0 0 auto;
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-md);
  font-variant-numeric: tabular-nums;
}

/* The review view (#98): the start page's status and entries, and the
   "Back" above a page's title. */
.nextaction-review-start {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--orca-spacing-md);
}

.nextaction-review-start-status {
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-md);
}

.nextaction-review-entries {
  display: flex;
  flex-wrap: wrap;
  gap: var(--orca-spacing-sm);
}

.nextaction-review-back {
  margin-bottom: var(--orca-spacing-sm);
  margin-left: calc(var(--orca-spacing-sm) * -1);
}

/* The full review (#99): a step's title with "Create task" beside it. */
.nextaction-review-title {
  display: flex;
  align-items: baseline;
  gap: var(--orca-spacing-sm);
}

.nextaction-review-title > .nextaction-view-header {
  flex: 0 1 auto;
}

.nextaction-review-capture {
  flex: 0 0 auto;
}

/* Full review navigation sticks to the top of the scrolling view. */
.nextaction-review-navigation {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: var(--orca-spacing-sm);
  margin: 0 calc(var(--orca-spacing-lg) * -1) var(--orca-spacing-md);
  padding: var(--orca-spacing-sm) var(--orca-spacing-lg);
  background-color: var(--orca-color-bg-1);
  border-bottom: var(--orca-border-separator);
}

.nextaction-review-navigation > :not(.nextaction-review-steps) {
  flex: 0 0 auto;
  white-space: nowrap;
}

.nextaction-review-steps {
  display: flex;
  align-items: center;
  gap: var(--orca-spacing-sm);
  flex: 1 1 auto;
  min-width: 0;
}

.nextaction-review-steps > ol {
  display: flex;
  gap: var(--orca-spacing-xs);
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}

.nextaction-review-steps > ol > li {
  flex: 1 1 0;
  min-width: 0;
}

.nextaction-review-steps > ol > li > span {
  display: block;
}

.nextaction-review-step {
  display: flex;
  align-items: center;
  width: 100%;
  height: max(24px, var(--orca-height-segmented));
  padding: 0;
  border: none;
  border-radius: var(--orca-radius-sm);
  background: transparent;
  cursor: pointer;
}

.nextaction-review-step::before {
  content: "";
  width: 100%;
  height: var(--orca-spacing-xs);
  border-radius: var(--orca-radius-sm);
  background-color: var(--orca-color-border);
}

.nextaction-review-step[data-opened]::before {
  background-color: var(--orca-color-text-green, var(--orca-color-primary-5));
}

.nextaction-review-step[aria-current="step"]::before {
  height: calc(var(--orca-spacing-xs) + 2px);
  background-color: var(--orca-color-primary-5);
}

.nextaction-review-step:hover:not(:disabled)::before {
  opacity: 0.75;
}

.nextaction-review-step:disabled {
  opacity: 0.45;
  cursor: default;
}

.nextaction-review-step:focus-visible {
  outline: var(--orca-border-box);
  outline-offset: 1px;
}

.nextaction-review-step-count {
  flex: 0 0 auto;
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* The summary (#309): handled work, look back, and what remains. */
.nextaction-review-summary {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--orca-spacing-md);
}

.nextaction-review-summary-counts {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-xs);
  margin: 0;
  padding: 0;
  list-style: none;
}

.nextaction-review-summary-total {
  margin-top: var(--orca-spacing-xs);
  font-weight: var(--orca-fontweight-lg);
}

.nextaction-review-summary-remaining {
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-sm);
}

.nextaction-review-summary-unopened {
  color: var(--orca-color-text-2);
}

.nextaction-review-summary-unopened > ul {
  display: flex;
  flex-wrap: wrap;
  gap: var(--orca-spacing-xs);
  margin: var(--orca-spacing-xs) 0 0;
  padding: 0;
  list-style: none;
}

/*
 * The AI summary (#205): its buttons, the text as it comes and to edit, the
 * question before replacing an edited text, and a failure in place.
 */
.nextaction-review-ai-summary {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-sm);
  align-self: stretch;
}

.nextaction-review-ai-summary-actions,
.nextaction-review-ai-summary-confirm,
.nextaction-review-ai-summary-failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--orca-spacing-sm);
}

.nextaction-review-ai-summary-confirm,
.nextaction-review-ai-summary-failed {
  padding: var(--orca-spacing-sm) var(--orca-spacing-md);
  border-radius: var(--orca-radius-md);
  background-color: var(--orca-color-bg-2);
}

.nextaction-review-ai-summary-status,
.nextaction-review-ai-summary-hint {
  display: inline-flex;
  align-items: center;
  gap: var(--orca-spacing-xs);
  color: var(--orca-color-text-2);
}

.nextaction-review-ai-summary-status .ti {
  animation: nextaction-review-ai-spin 1s linear infinite;
}

@keyframes nextaction-review-ai-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .nextaction-review-ai-summary-status .ti {
    animation: none;
  }
}

.nextaction-review-ai-summary-text {
  width: 100%;
  box-sizing: border-box;
  resize: vertical;
}

/*
 * Look back (#102): its two groups' titles, and the completions and skips as
 * one compact row each: which it was, the task's text cut to a line, when.
 */
.nextaction-review-look-back {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-sm);
  margin-bottom: var(--orca-spacing-md);
}

.nextaction-review-group-title {
  margin: 0 0 var(--orca-spacing-xs);
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-sm);
  font-weight: var(--orca-fontweight-lg);
  line-height: var(--orca-lineheight-sm);
}

.nextaction-review-look-back-empty {
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-sm);
}

.nextaction-review-look-back-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.nextaction-review-look-back-entry {
  display: flex;
  align-items: center;
  gap: var(--orca-spacing-sm);
  width: 100%;
  min-width: 0;
  padding: var(--orca-spacing-xs) var(--orca-spacing-sm);
  border: none;
  border-radius: var(--orca-radius-md);
  background: transparent;
  color: var(--orca-color-text-1);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.nextaction-review-look-back-entry:hover,
.nextaction-review-look-back-entry[aria-current] {
  background-color: var(--orca-color-bg-2);
}

.nextaction-review-look-back-entry:focus-visible {
  outline: var(--orca-border-box);
  outline-offset: 1px;
}

.nextaction-review-look-back-entry > .ti {
  flex: 0 0 auto;
  color: var(--orca-color-text-green, var(--orca-color-primary-5));
}

.nextaction-review-look-back-entry[data-kind="skip"] > .ti {
  color: var(--orca-color-text-2);
}

.nextaction-review-look-back-kind,
.nextaction-review-look-back-when {
  flex: 0 0 auto;
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-sm);
  font-variant-numeric: tabular-nums;
}

.nextaction-review-look-back-text {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* A card's "Drop" turns the dangerous colour on hover. */
.nextaction-task-card-extra[data-dangerous]:hover {
  color: var(--orca-color-dangerous-5);
}
`;
