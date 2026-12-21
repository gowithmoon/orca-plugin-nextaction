import type { ReadTaskShare } from "../../application/usecases/read-task-share";
import type { TaskId } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { useReadTaskShare } from "../hooks/use-read-task-share";
import type { ShareDeps } from "./share-deps";
import { ShareWindow } from "./share-window";
import { TaskShareCard } from "./task-share-card";

interface TaskShareWindowDeps {
  readTaskShare: ReadTaskShare;
  share: ShareDeps;
}

function ShareTaskWindow(
  props: TaskShareWindowDeps & { taskId: TaskId; onClose: () => void },
) {
  const readShare = useReadTaskShare(props);
  return (
    <ShareWindow
      windowTitle={t("Share task")}
      readShare={readShare}
      share={props.share}
      renderCard={(cardProps) => <TaskShareCard {...cardProps} />}
      onClose={props.onClose}
    />
  );
}

export function createOpenTaskShare(
  deps: TaskShareWindowDeps,
): (taskId: TaskId) => void {
  let opening = 0;
  return (taskId) => {
    const key = ++opening;
    deps.share.openShareWindow(
      <ShareTaskWindow
        key={key}
        taskId={taskId}
        readTaskShare={deps.readTaskShare}
        share={deps.share}
        onClose={() => {
          if (key === opening) deps.share.openShareWindow(null);
        }}
      />,
    );
  };
}
