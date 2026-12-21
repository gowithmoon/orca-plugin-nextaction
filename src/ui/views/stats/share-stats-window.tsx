import type { ReadStatsShare } from "../../../application/usecases/read-stats-share";
import { t } from "../../../shared/l10n/l10n";
import { useReadStatsShare } from "../../hooks/use-read-stats-share";
import type { ShareDeps } from "../../share/share-deps";
import { ShareWindow } from "../../share/share-window";
import { StatsShareCard } from "./stats-share-card";

export function ShareStatsWindow(props: {
  readStatsShare: ReadStatsShare;
  share: ShareDeps;
  period: Parameters<ReadStatsShare>[0];
  onClose: () => void;
}) {
  const readStatsShare = useReadStatsShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share Stats")}
      readShare={() => readStatsShare(props.period)}
      share={props.share}
      canHideTasks={false}
      renderCard={(cardProps) => <StatsShareCard {...cardProps} />}
      onClose={props.onClose}
    />
  );
}
