import type { WriteShareToJournal } from "../../application/usecases/write-share-to-journal";

export function useWriteShareToJournal(deps: {
  writeShareToJournal: WriteShareToJournal;
}): WriteShareToJournal {
  return deps.writeShareToJournal;
}
