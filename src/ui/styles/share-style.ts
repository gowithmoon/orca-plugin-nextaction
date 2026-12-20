export const shareCss = `
.nextaction-share-body {
  display: flex;
  flex-direction: column;
  gap: var(--orca-spacing-md);
  min-height: 0;
  overflow-y: auto;
  padding: var(--orca-spacing-lg);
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
