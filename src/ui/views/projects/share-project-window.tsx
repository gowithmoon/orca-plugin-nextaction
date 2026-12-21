import type { ReadProjectShare } from "../../../application/usecases/read-project-share";
import type { ProjectId } from "../../../domain/project/project";
import { t } from "../../../shared/l10n/l10n";
import { useReadProjectShare } from "../../hooks/use-read-project-share";
import type { ShareDeps } from "../../share/share-deps";
import { ShareWindow } from "../../share/share-window";
import { ProjectShareCard } from "./project-share-card";

interface ProjectShareWindowDeps {
  readProjectShare: ReadProjectShare;
  share: ShareDeps;
}

function ShareProjectWindow(
  props: ProjectShareWindowDeps & {
    projectId: ProjectId;
    onClose: () => void;
  },
) {
  const readShare = useReadProjectShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share project progress")}
      readShare={readShare}
      share={props.share}
      renderCard={(cardProps) => <ProjectShareCard {...cardProps} />}
      onClose={props.onClose}
    />
  );
}

export function createOpenProjectShare(
  deps: ProjectShareWindowDeps,
): (id: ProjectId) => void {
  let opening = 0;
  return (projectId) => {
    const key = ++opening;
    deps.share.openShareWindow(
      <ShareProjectWindow
        key={key}
        projectId={projectId}
        readProjectShare={deps.readProjectShare}
        share={deps.share}
        onClose={() => {
          if (key === opening) deps.share.openShareWindow(null);
        }}
      />,
    );
  };
}
