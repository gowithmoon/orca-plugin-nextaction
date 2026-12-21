import type { NextActionFilter } from "../../../application/usecases/read-next-actions";
import type { ReadNextActionsShare } from "../../../application/usecases/read-next-actions-share";
import { t } from "../../../shared/l10n/l10n";
import type { MemoryStore } from "../../components/memory-store";
import { useReadNextActionsShare } from "../../hooks/use-read-next-actions-share";
import type { ShareJournalActions } from "../../hooks/use-write-share-to-journal";
import type { Notify } from "../../notify";
import type { ShareCardTheme } from "../../share/share-card";
import { ShareWindow } from "../../share/share-window";
import { NextActionsShareCard } from "./next-actions-share-card";

export function ShareNextActionsWindow(props: {
  filter: NextActionFilter;
  readNextActionsShare: ReadNextActionsShare;
  shareCardTheme: MemoryStore<ShareCardTheme>;
  shareWatermark: MemoryStore<boolean>;
  shareJournal: ShareJournalActions;
  notify: Notify;
  onClose: () => void;
}) {
  const readNextActionsShare = useReadNextActionsShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share next actions")}
      readShare={() => readNextActionsShare(props.filter)}
      shareCardTheme={props.shareCardTheme}
      shareWatermark={props.shareWatermark}
      renderCard={(cardProps) => <NextActionsShareCard {...cardProps} />}
      shareJournal={props.shareJournal}
      notify={props.notify}
      onClose={props.onClose}
    />
  );
}
