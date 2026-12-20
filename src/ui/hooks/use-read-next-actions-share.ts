import type { ReadNextActionsShare } from "../../application/usecases/read-next-actions-share";

export function useReadNextActionsShare(deps: {
  readNextActionsShare: ReadNextActionsShare;
}): ReadNextActionsShare {
  return deps.readNextActionsShare;
}
