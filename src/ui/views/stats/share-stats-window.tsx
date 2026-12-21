import type { ReadStatsShare } from "../../../application/usecases/read-stats-share";
import { t } from "../../../shared/l10n/l10n";
import type { MemoryStore } from "../../components/memory-store";
import { useReadStatsShare } from "../../hooks/use-read-stats-share";
import type { ShareJournalActions } from "../../hooks/use-write-share-to-journal";
import type { Notify } from "../../notify";
import type { ShareCardTheme } from "../../share/share-card";
import { ShareWindow } from "../../share/share-window";
import { StatsShareCard } from "./stats-share-card";

export interface ShareStatsDeps {
  readStatsShare: ReadStatsShare;
  shareCardTheme: MemoryStore<ShareCardTheme>;
  shareWatermark: MemoryStore<boolean>;
  shareJournal: ShareJournalActions;
}

export function ShareStatsWindow(
  props: ShareStatsDeps & {
    period: Parameters<ReadStatsShare>[0];
    notify: Notify;
    onClose: () => void;
  },
) {
  const readStatsShare = useReadStatsShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share Stats")}
      readShare={() => readStatsShare(props.period)}
      shareCardTheme={props.shareCardTheme}
      shareWatermark={props.shareWatermark}
      canHideTasks={false}
      renderCard={(cardProps) => <StatsShareCard {...cardProps} />}
      shareJournal={props.shareJournal}
      notify={props.notify}
      onClose={props.onClose}
    />
  );
}
