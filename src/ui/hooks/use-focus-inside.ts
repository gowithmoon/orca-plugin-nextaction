// Focus handling of the plugin's windows (ui/components/plugin-window.tsx). Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";

export const pluginWindowOverlayClass = "nextaction-window-overlay";
const openDialogs: HTMLElement[] = [];

function overlayZIndex(dialog: HTMLElement): number {
  const overlay = dialog.closest(`.${pluginWindowOverlayClass}`);
  return overlay ? Number(getComputedStyle(overlay).zIndex) || 0 : 0;
}

/**
 * Moves the focus into the popup when it opens, and back where it was (e.g.
 * the note editor) when it closes, unless `restore` was turned off (the user
 * went to the block in the notes). Without it, keys keep going to the editor
 * behind the popup: typing edits the note and Esc never reaches the popup.
 * The stack is shared across roots so only the top dialog stays interactive.
 */
export function useFocusInside(
  dialog: React.RefObject<HTMLElement>,
  ref: React.RefObject<HTMLElement>,
  restore: React.RefObject<boolean>,
) {
  const [zIndex, setZIndex] = React.useState<number>();
  React.useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const before =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : undefined;
    const below = openDialogs.at(-1);
    openDialogs.push(element);
    if (below) below.inert = true;
    setZIndex(
      below && Math.max(overlayZIndex(element), overlayZIndex(below) + 1),
    );
    (ref.current ?? element).focus({ preventScroll: true });
    return () => {
      const wasTop = openDialogs.at(-1) === element;
      openDialogs.splice(openDialogs.indexOf(element), 1);
      if (!wasTop) return;
      const remaining = openDialogs.at(-1);
      if (remaining) remaining.inert = false;
      if (!restore.current) return;
      const target =
        before?.isConnected &&
        !element.contains(before) &&
        (!remaining || remaining.contains(before))
          ? before
          : remaining;
      target?.focus({ preventScroll: true });
    };
  }, [dialog, ref, restore]);
  return {
    zIndex,
    isTop: () => openDialogs.at(-1) === dialog.current,
  };
}
