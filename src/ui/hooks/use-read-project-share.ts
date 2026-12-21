import type { ReadProjectShare } from "../../application/usecases/read-project-share";
import type { ProjectId } from "../../domain/project/project";

export function useReadProjectShare(deps: {
  projectId: ProjectId;
  readProjectShare: ReadProjectShare;
}) {
  return () => deps.readProjectShare(deps.projectId);
}
