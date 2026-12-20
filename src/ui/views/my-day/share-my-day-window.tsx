import type { ReadMyDayShare } from "../../../application/usecases/read-my-day-share";
import type { WriteShareToJournal } from "../../../application/usecases/write-share-to-journal";
import { t } from "../../../shared/l10n/l10n";
import type { MemoryStore } from "../../components/memory-store";
import { useReadMyDayShare } from "../../hooks/use-read-my-day-share";
import { useWriteShareToJournal } from "../../hooks/use-write-share-to-journal";
import type { Notify } from "../../notify";
import type { ShareCardTheme } from "../../share/share-card";
import { ShareWindow } from "../../share/share-window";
import { MyDayShareCard } from "./my-day-share-card";

export function ShareMyDayWindow(props: {
  readMyDayShare: ReadMyDayShare;
  shareCardTheme: MemoryStore<ShareCardTheme>;
  writeShareToJournal: WriteShareToJournal;
  notify: Notify;
  onClose: () => void;
}) {
  const readMyDayShare = useReadMyDayShare(props);
  const writeShareToJournal = useWriteShareToJournal(props);
  return (
    <ShareWindow
      windowTitle={t("Share My Day")}
      readShare={readMyDayShare}
      shareCardTheme={props.shareCardTheme}
      renderCard={(cardProps) => <MyDayShareCard {...cardProps} />}
      writeShareToJournal={writeShareToJournal}
      notify={props.notify}
      onClose={props.onClose}
    />
  );
}
