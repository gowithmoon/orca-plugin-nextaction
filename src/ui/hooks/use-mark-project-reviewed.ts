// Marking a project reviewed (GLOSSARY: 标记已回顾): from a row of the
// review's projects step (#276) and from the project panel (#274). A failure
// is told to the user. Verified by hand in Orca (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type { MarkProjectReviewed } from "../../application/usecases/mark-project-reviewed";
import type { ProjectId } from "../../domain/project/project";
import { t } from "../../shared/l10n/l10n";
import { type Notify, notifyMarkProjectReviewedFailure } from "../notify";

/**
 * Marks a project reviewed from a row and reports a failure; success says
 * nothing, the row's new look is the answer. Never throws.
 */
export function useMarkProjectReviewed(
  markProjectReviewed: MarkProjectReviewed,
  notify: Notify,
): (id: ProjectId, onHandled?: () => void) => void {
  return React.useCallback(
    (id, onHandled) => {
      void (async () => {
        try {
          await markProjectReviewed(id);
          onHandled?.();
        } catch (error) {
          notifyMarkProjectReviewedFailure(notify, error);
        }
      })();
    },
    [markProjectReviewed, notify],
  );
}

/**
 * Marks project `id` reviewed from the project panel, as the task panel marks
 * a task: success is told, and after a failure (told too) `onFailed` is
 * called, for the panel to read the project again. Never throws.
 */
export function useMarkProjectReviewedInPanel(
  markProjectReviewed: MarkProjectReviewed,
  notify: Notify,
  id: ProjectId,
  onFailed: () => void,
): () => void {
  const failed = React.useRef(onFailed);
  failed.current = onFailed;
  return React.useCallback(() => {
    void (async () => {
      try {
        await markProjectReviewed(id);
        notify("success", t("Marked reviewed"));
      } catch (error) {
        notifyMarkProjectReviewedFailure(notify, error);
        failed.current();
      }
    })();
  }, [markProjectReviewed, notify, id]);
}
