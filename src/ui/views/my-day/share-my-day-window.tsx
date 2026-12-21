import type { ReadMyDayShare } from "../../../application/usecases/read-my-day-share";
import { t } from "../../../shared/l10n/l10n";
import { useReadMyDayShare } from "../../hooks/use-read-my-day-share";
import type { ShareDeps } from "../../share/share-deps";
import { ShareWindow } from "../../share/share-window";
import { MyDayShareCard } from "./my-day-share-card";

export function ShareMyDayWindow(props: {
  readMyDayShare: ReadMyDayShare;
  share: ShareDeps;
  onClose: () => void;
}) {
  const readMyDayShare = useReadMyDayShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share My Day")}
      readShare={readMyDayShare}
      share={props.share}
      renderCard={(cardProps) => <MyDayShareCard {...cardProps} />}
      onClose={props.onClose}
    />
  );
}
