import type { ReadTaskShare } from "../../application/usecases/read-task-share";
import type { TaskId } from "../../domain/task/task";

export function useReadTaskShare(deps: {
  taskId: TaskId;
  readTaskShare: ReadTaskShare;
}) {
  return () => deps.readTaskShare(deps.taskId);
}
