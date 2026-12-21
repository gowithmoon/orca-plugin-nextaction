import type { CalendarDate } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import type { Clock } from "../ports/clock";
import type { TaskRepository } from "../ports/task-repository";
import type { EditedShareSnapshot } from "../share/share-edits";
import { shareJournalTitle } from "../share/share-journal-title";

export type WriteShareImageToJournal = (
  share: EditedShareSnapshot,
  readPng: () => Promise<ArrayBuffer>,
) => Promise<void>;

/** Capture the calendar day at the click, before the UI finishes rendering the PNG. */
export function createWriteShareImageToJournal(deps: {
  repository: Pick<TaskRepository, "appendShareImageToJournal">;
  clock: Clock;
  formatDate: (day: CalendarDate) => string;
}): WriteShareImageToJournal {
  return async (share, readPng) => {
    const now = deps.clock.now();
    const title = shareJournalTitle(share, deps.formatDate, t);
    await deps.repository.appendShareImageToJournal(
      title,
      await readPng(),
      now,
    );
  };
}
