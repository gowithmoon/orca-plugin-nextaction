// Marking a project reviewed from a row of the review's projects step
// (GLOSSARY: 标记已回顾, #276). A failure is told to the user; success says
// nothing, the row's new look is the answer. Verified by hand in Orca
// (docs/ARCHITECTURE.md §5).
import * as React from "react";
import type { MarkProjectReviewed } from "../../application/usecases/mark-project-reviewed";
import type { ProjectId } from "../../domain/project/project";
import { type Notify, notifyMarkProjectReviewedFailure } from "../notify";

/** Marks a project reviewed and reports a failure. Never throws. */
export function useMarkProjectReviewed(
  markProjectReviewed: MarkProjectReviewed,
  notify: Notify,
): (id: ProjectId) => void {
  return React.useCallback(
    (id) => {
      void (async () => {
        try {
          await markProjectReviewed(id);
        } catch (error) {
          notifyMarkProjectReviewedFailure(notify, error);
        }
      })();
    },
    [markProjectReviewed, notify],
  );
}
