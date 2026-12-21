import { createReadTaskShare } from "../application/usecases/read-task-share";
import type { TaskGraphReading } from "../application/usecases/todays-task-graph";
import { createWriteShareImageToJournal } from "../application/usecases/write-share-image-to-journal";
import { createWriteShareToJournal } from "../application/usecases/write-share-to-journal";
import type { CalendarDate } from "../domain/task/task";
import { createShareWatermarkStore } from "../infra/orca/share-watermark-store";
import { formatDate } from "../ui/components/format";
import { createMemoryStore } from "../ui/components/memory-store";
import type { Notify } from "../ui/notify";
import type { ShareCardTheme } from "../ui/share/share-card";
import { shareCardCss } from "../ui/share/share-card-style";
import type { ShareDeps } from "../ui/share/share-deps";
import { createOpenTaskShare } from "../ui/share/share-task-window";
import { shareCss } from "../ui/styles/share-style";
import type { FeatureModule } from "./bootstrap";

export function createShareFeature(
  deps: TaskGraphReading & { notify: Notify },
) {
  let renderShareWindow: (node: React.ReactNode) => void = () => {};
  const shareCardTheme = createMemoryStore<ShareCardTheme>(
    orca.state.themeMode,
  );
  const shareWatermark = createMemoryStore(true);
  const shareJournalDeps = {
    repository: deps.repository,
    clock: deps.clock,
    formatDate: (day: CalendarDate) => formatDate(day, day),
  };
  const shareJournal = {
    writeShareToJournal: createWriteShareToJournal(shareJournalDeps),
    writeShareImageToJournal: createWriteShareImageToJournal(shareJournalDeps),
  };
  const share: ShareDeps = {
    shareCardTheme,
    shareWatermark,
    shareJournal,
    notify: deps.notify,
    openShareWindow: (node) => renderShareWindow(node),
  };
  const openTaskShare = createOpenTaskShare({
    readTaskShare: createReadTaskShare(deps),
    share,
  });
  const feature: FeatureModule = (context) => {
    const { pluginName, registry } = context;
    const watermarkData = createShareWatermarkStore(pluginName);
    shareWatermark.set(true);
    let watermarkReleased = false;
    let watermarkChanged = false;
    let restoringWatermark = false;
    const unsubscribeWatermark = shareWatermark.subscribe(() => {
      if (watermarkReleased || context.releasing() || restoringWatermark)
        return;
      watermarkChanged = true;
      void watermarkData.write(shareWatermark.current()).catch((error) => {
        console.warn(
          `[${pluginName}] could not save the share watermark`,
          error,
        );
      });
    });
    registry.add(`${pluginName}.shareWatermark`, async () => {
      watermarkReleased = true;
      unsubscribeWatermark();
      await watermarkData.settled();
    });
    registry.css("shareStyle", shareCss);
    registry.css("shareCardStyle", shareCardCss);
    const shareWindowRoot = registry.reactRoot("shareWindow", null);
    shareCardTheme.set(orca.state.themeMode);
    registry.subscribe(orca.state, () =>
      shareCardTheme.set(orca.state.themeMode),
    );
    renderShareWindow = shareWindowRoot.render;
    registry.add(`${pluginName}.shareWindowClose`, () => {
      renderShareWindow = () => {};
    });
    void watermarkData
      .read()
      .then((enabled) => {
        if (watermarkReleased || context.releasing() || watermarkChanged)
          return;
        restoringWatermark = true;
        try {
          shareWatermark.set(enabled);
        } finally {
          restoringWatermark = false;
        }
      })
      .catch((error) => {
        console.warn(
          `[${pluginName}] could not restore the share watermark`,
          error,
        );
      });
  };
  return { feature, share, openTaskShare };
}
