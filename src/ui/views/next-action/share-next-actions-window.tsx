import type { NextActionFilter } from "../../../application/usecases/read-next-actions";
import type { ReadNextActionsShare } from "../../../application/usecases/read-next-actions-share";
import { t } from "../../../shared/l10n/l10n";
import { useReadNextActionsShare } from "../../hooks/use-read-next-actions-share";
import type { ShareDeps } from "../../share/share-deps";
import { ShareWindow } from "../../share/share-window";
import { NextActionsShareCard } from "./next-actions-share-card";

export function ShareNextActionsWindow(props: {
  filter: NextActionFilter;
  readNextActionsShare: ReadNextActionsShare;
  share: ShareDeps;
  onClose: () => void;
}) {
  const readNextActionsShare = useReadNextActionsShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share next actions")}
      readShare={() => readNextActionsShare(props.filter)}
      share={props.share}
      renderCard={(cardProps) => <NextActionsShareCard {...cardProps} />}
      onClose={props.onClose}
    />
  );
}
