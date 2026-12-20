import type { ReadMyDayShare } from "../../application/usecases/read-my-day-share";

export interface ReadMyDayShareHook {
  readMyDayShare: ReadMyDayShare;
}

export function useReadMyDayShare(deps: ReadMyDayShareHook): ReadMyDayShare {
  return deps.readMyDayShare;
}
