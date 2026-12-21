export const shareCss = `
.nextaction-share-window {
  --nextaction-window-width: 640px;
}

.nextaction-share-toolbar {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--orca-spacing-sm);
  margin: var(--orca-spacing-md) var(--orca-spacing-lg) 0;
}

.nextaction-share-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--orca-spacing-md);
  margin-left: auto;
}

.nextaction-share-option {
  display: inline-flex;
  align-items: center;
  gap: var(--orca-spacing-sm);
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-sm);
}

.nextaction-share-format {
  display: flex;
  flex: none;
  align-self: flex-start;
  gap: var(--orca-spacing-xs);
  min-width: 0;
  margin: 0;
  padding: var(--orca-spacing-xs);
  border: 1px solid var(--orca-color-border);
  border-radius: var(--orca-radius-md);
  background: var(--orca-color-bg-2);
}

.nextaction-share-format button {
  padding: var(--orca-spacing-xs) var(--orca-spacing-md);
  border: 0;
  border-radius: var(--orca-radius-sm);
  background: transparent;
  color: var(--orca-color-text-2);
  cursor: pointer;
}

.nextaction-share-format button[aria-pressed="true"] {
  background: var(--orca-color-bg-1);
  color: var(--orca-color-text-1);
  box-shadow: inset 0 0 0 1px var(--orca-color-border);
}

.nextaction-share-body {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-md);
  min-height: 0;
  overflow-y: auto;
  padding: var(--orca-spacing-lg);
}

.nextaction-share-image-preview {
  flex: none;
  overflow: auto;
}

.nextaction-share-image-preview > .nextaction-share-card {
  margin-inline: auto;
}

.nextaction-share-preview {
  padding: var(--orca-spacing-lg);
  border: 1px solid var(--orca-color-border);
  border-radius: var(--orca-radius-md);
  background: var(--orca-color-bg-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-family: var(--orca-font-family-mono, monospace);
  font-size: var(--orca-fontsize-sm);
  line-height: var(--orca-lineheight-md);
}

.nextaction-share-item {
  display: flex;
  align-items: flex-start;
  gap: var(--orca-spacing-sm);
  list-style: none;
}

.nextaction-share-item > span {
  flex: 1;
  min-width: 0;
}

.nextaction-share-item button,
.nextaction-share-chip button {
  border: 0;
  background: transparent;
  color: var(--orca-color-text-2);
  cursor: pointer;
}

.nextaction-share-gap {
  height: var(--orca-spacing-sm);
}

.nextaction-share-controls {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-md);
}

.nextaction-share-controls label {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-xs);
}

.nextaction-share-controls input {
  width: 100%;
}

.nextaction-share-hidden {
  display: flex;
  flex-wrap: wrap;
  gap: var(--orca-spacing-sm);
  color: var(--orca-color-text-2);
  font-size: var(--orca-fontsize-sm);
}

.nextaction-share-chip {
  display: inline-flex;
  align-items: center;
  gap: var(--orca-spacing-xs);
  padding: 0 var(--orca-spacing-sm);
  border: 1px solid var(--orca-color-border);
  border-radius: var(--orca-radius-md);
}
`;
