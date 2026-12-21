import { createReadTaskShare } from "../application/usecases/read-task-share";
import type { TaskGraphReading } from "../application/usecases/todays-task-graph";
import { createWriteShareImageToJournal } from "../application/usecases/write-share-image-to-journal";
import { createWriteShareToJournal } from "../application/usecases/write-share-to-journal";
import type { CalendarDate } from "../domain/task/task";
import { createShareCustomPropertiesStore } from "../infra/orca/share-custom-properties-store";
import { createShareWatermarkStore } from "../infra/orca/share-watermark-store";
import { formatDate } from "../ui/components/format";
import {
  createMemoryStore,
  type MemoryStore,
} from "../ui/components/memory-store";
import type { Notify } from "../ui/notify";
import type { ShareCardTheme } from "../ui/share/share-card";
import { shareCardCss } from "../ui/share/share-card-style";
import type { ShareDeps } from "../ui/share/share-deps";
import { createOpenTaskShare } from "../ui/share/share-task-window";
import { shareCss } from "../ui/styles/share-style";
import type { FeatureContext, FeatureModule } from "./bootstrap";

function persistShareChoice(
  context: FeatureContext,
  choice: MemoryStore<boolean>,
  data: ReturnType<typeof createShareWatermarkStore>,
  key: string,
  label: string,
  fallback: boolean,
) {
  const { pluginName, registry } = context;
  choice.set(fallback);
  let released = false;
  let changed = false;
  let restoring = false;
  const unsubscribe = choice.subscribe(() => {
    if (released || context.releasing() || restoring) return;
    changed = true;
    void data.write(choice.current()).catch((error) => {
      console.warn(`[${pluginName}] could not save ${label}`, error);
    });
  });
  registry.add(`${pluginName}.${key}`, async () => {
    released = true;
    unsubscribe();
    await data.settled();
  });
  void data
    .read()
    .then((enabled) => {
      if (released || context.releasing() || changed) return;
      restoring = true;
      try {
        choice.set(enabled);
      } finally {
        restoring = false;
      }
    })
    .catch((error) => {
      console.warn(`[${pluginName}] could not restore ${label}`, error);
    });
}

export function createShareFeature(
  deps: TaskGraphReading & { notify: Notify },
) {
  let renderShareWindow: (node: React.ReactNode) => void = () => {};
  const shareCardTheme = createMemoryStore<ShareCardTheme>(
    orca.state.themeMode,
  );
  const shareWatermark = createMemoryStore(true);
  const shareCustomProperties = createMemoryStore(false);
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
    shareCustomProperties,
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
    persistShareChoice(
      context,
      shareWatermark,
      createShareWatermarkStore(pluginName),
      "shareWatermark",
      "the share watermark",
      true,
    );
    persistShareChoice(
      context,
      shareCustomProperties,
      createShareCustomPropertiesStore(pluginName),
      "shareCustomProperties",
      "the share custom properties choice",
      false,
    );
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
  };
  return { feature, share, openTaskShare };
}
