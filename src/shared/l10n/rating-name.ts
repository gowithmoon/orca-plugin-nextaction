import type { t as translate } from "./l10n";

type RatingLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export function ratingName(level: RatingLevel, t: typeof translate): string {
  switch (level) {
    case 1:
      return t("Lowest");
    case 2:
      return t("Very low");
    case 3:
      return t("Low");
    case 4:
      return t("Medium");
    case 5:
      return t("High");
    case 6:
      return t("Very high");
    case 7:
      return t("Highest");
  }
}

/** The name of an effort level (GLOSSARY: 工作量). */
export function effortName(level: RatingLevel, t: typeof translate): string {
  switch (level) {
    case 1:
      return t("Tiny");
    case 2:
      return t("Very small");
    case 3:
      return t("Small");
    case 4:
      return t("Medium");
    case 5:
      return t("Large");
    case 6:
      return t("Very large");
    case 7:
      return t("Huge");
  }
}
