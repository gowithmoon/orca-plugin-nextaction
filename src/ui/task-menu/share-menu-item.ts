import type { TaskId } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { taskMenuGroups } from "./builtin-items";
import type { TaskMenuItems } from "./menu-items";

export function registerShareMenuItem(
  items: TaskMenuItems,
  openTaskShare: (taskId: TaskId) => void,
): void {
  items.register({
    id: "share",
    group: taskMenuGroups.share,
    order: 0,
    label: () => t("Share"),
    icon: "ti ti-share",
    async run(task) {
      openTaskShare(task.id);
    },
  });
}
