import type { EditedShareSnapshot } from "../../application/share/share-edits";
import type { WriteShareImageToJournal } from "../../application/usecases/write-share-image-to-journal";
import type { WriteShareToJournal } from "../../application/usecases/write-share-to-journal";

export interface ShareJournalActions {
  writeShareToJournal: WriteShareToJournal;
  writeShareImageToJournal: WriteShareImageToJournal;
}

export function useWriteShareToJournal(deps: ShareJournalActions) {
  return (share: EditedShareSnapshot, readPng?: () => Promise<ArrayBuffer>) =>
    readPng
      ? deps.writeShareImageToJournal(share, readPng)
      : deps.writeShareToJournal(share);
}
