// Status names in the interface language; the note-facing names live in
// infra (docs/ARCHITECTURE.md §4 界面文字).
import type { t as translate } from "./l10n";

const labels = {
  inbox: (t) => t("Inbox"),
  todo: (t) => t("Todo"),
  doing: (t) => t("Doing"),
  waiting: (t) => t("Waiting"),
  someday: (t) => t("Someday"),
  done: (t) => t("Done"),
} satisfies Record<string, (t: typeof translate) => string>;

export function taskStatusLabel(
  status: keyof typeof labels,
  t: typeof translate,
): string {
  return labels[status](t);
}
