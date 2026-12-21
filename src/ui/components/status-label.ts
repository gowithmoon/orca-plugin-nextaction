import type { TaskStatus } from "../../domain/task/task";
import { t } from "../../shared/l10n/l10n";
import { taskStatusLabel } from "../../shared/l10n/task-status-label";

export function statusLabel(status: TaskStatus): string {
  return taskStatusLabel(status, t);
}
