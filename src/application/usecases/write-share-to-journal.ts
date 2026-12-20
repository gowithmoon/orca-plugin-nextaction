import type { CalendarDate } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import type { Clock } from "../ports/clock";
import type { TaskRepository } from "../ports/task-repository";
import type { EditedShareSnapshot } from "../share/share-edits";
import { shareJournalParts } from "../share/share-journal-parts";

export type WriteShareToJournal = (share: EditedShareSnapshot) => Promise<void>;

/** The title names the snapshot's day or period; the journal is today's calendar day. */
export function createWriteShareToJournal(deps: {
  repository: Pick<TaskRepository, "appendShareToJournal">;
  clock: Clock;
  formatDate: (day: CalendarDate) => string;
}): WriteShareToJournal {
  return async (share) => {
    const now = deps.clock.now();
    await deps.repository.appendShareToJournal(
      t("NextAction ${title} (${day})", {
        title: share.title,
        day:
          share.kind === "stats"
            ? share.periodLine
            : deps.formatDate(share.date),
      }),
      shareJournalParts(share, t),
      now,
    );
  };
}
