import type { ReadStatsShare } from "../../application/usecases/read-stats-share";

export function useReadStatsShare(deps: {
  readStatsShare: ReadStatsShare;
}): ReadStatsShare {
  return deps.readStatsShare;
}
