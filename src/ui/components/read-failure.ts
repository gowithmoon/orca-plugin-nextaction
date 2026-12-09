import { t } from "../../shared/l10n/l10n";

const warnedReasons = new Set<string>();

export function readFailureText(reason: string): string {
  if (!warnedReasons.has(reason)) {
    warnedReasons.add(reason);
    console.warn(`[nextaction] Unreadable data: ${reason}`);
  }

  const version = /^unknown version (\d+)$/.exec(reason)?.[1];
  return version === undefined
    ? t("Damaged data")
    : t("Newer version ${version}", { version });
}
