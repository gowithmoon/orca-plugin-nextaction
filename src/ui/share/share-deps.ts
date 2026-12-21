import type * as React from "react";
import type { MemoryStore } from "../components/memory-store";
import type { ShareJournalActions } from "../hooks/use-write-share-to-journal";
import type { Notify } from "../notify";
import type { ShareCardTheme } from "./share-card";

export interface ShareDeps {
  shareCardTheme: MemoryStore<ShareCardTheme>;
  shareWatermark: MemoryStore<boolean>;
  shareCustomProperties: MemoryStore<boolean>;
  shareJournal: ShareJournalActions;
  notify: Notify;
  openShareWindow: (node: React.ReactNode) => void;
}
