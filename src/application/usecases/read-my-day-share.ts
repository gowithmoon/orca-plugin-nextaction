import { t } from "../../shared/l10n/l10n";
import type { Clock } from "../ports/clock";
import type {
  MyDayShareItem,
  MyDayShareSnapshot,
} from "../share/share-snapshot";
import type { MyDayItem, ReadMyDay } from "./read-my-day";

export type ReadMyDayShare = () => Promise<MyDayShareSnapshot>;

function shareItem(item: MyDayItem): MyDayShareItem {
  return {
    taskId: item.task.id,
    name: item.task.text,
    mark: item.done ? "done" : item.skipped ? "skipped" : "unfinished",
  };
}

export function createReadMyDayShare(
  readMyDay: ReadMyDay,
  clock: Clock,
  defaultTitle: string,
): ReadMyDayShare {
  return async () => {
    const generatedAt = clock.now();
    const read = await readMyDay();
    return {
      kind: "my-day",
      defaultTitle,
      date: {
        year: read.range.start.getFullYear(),
        month: read.range.start.getMonth() + 1,
        day: read.range.start.getDate(),
      },
      generatedAt,
      sections: [
        {
          items: read.scheduled.map((item) => ({
            ...shareItem(item),
            schedule: { start: item.schedule.start, end: item.schedule.end },
          })),
        },
        { heading: t("Unscheduled"), items: read.unscheduled.map(shareItem) },
      ],
    };
  };
}
