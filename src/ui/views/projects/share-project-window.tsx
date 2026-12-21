import type * as React from "react";
import type { ReadProjectShare } from "../../../application/usecases/read-project-share";
import type { ProjectId } from "../../../domain/project/project";
import { t } from "../../../shared/l10n/l10n";
import type { MemoryStore } from "../../components/memory-store";
import { useReadProjectShare } from "../../hooks/use-read-project-share";
import type { ShareJournalActions } from "../../hooks/use-write-share-to-journal";
import type { Notify } from "../../notify";
import type { ShareCardTheme } from "../../share/share-card";
import { ShareWindow } from "../../share/share-window";
import { ProjectShareCard } from "./project-share-card";

interface ProjectShareWindowDeps {
  readProjectShare: ReadProjectShare;
  shareCardTheme: MemoryStore<ShareCardTheme>;
  shareWatermark: MemoryStore<boolean>;
  shareJournal: ShareJournalActions;
  notify: Notify;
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
      shareCardTheme={props.shareCardTheme}
      shareWatermark={props.shareWatermark}
      renderCard={(cardProps) => <ProjectShareCard {...cardProps} />}
      shareJournal={props.shareJournal}
      notify={props.notify}
      onClose={props.onClose}
    />
  );
}

export function createOpenProjectShare(
  deps: ProjectShareWindowDeps & {
    render: (node: React.ReactNode) => void;
  },
): (id: ProjectId) => void {
  let opening = 0;
  return (projectId) => {
    const key = ++opening;
    deps.render(
      <ShareProjectWindow
        key={key}
        projectId={projectId}
        readProjectShare={deps.readProjectShare}
        shareCardTheme={deps.shareCardTheme}
        shareWatermark={deps.shareWatermark}
        shareJournal={deps.shareJournal}
        notify={deps.notify}
        onClose={() => {
          if (key === opening) deps.render(null);
        }}
      />,
    );
  };
}
