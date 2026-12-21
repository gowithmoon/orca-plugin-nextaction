import { t } from "../../shared/l10n/l10n";

export type ShareFormat = "image" | "text";

export function ShareFormatSwitch(props: {
  format: ShareFormat;
  onChange: (format: ShareFormat) => void;
}) {
  return (
    <fieldset
      className="nextaction-share-format"
      aria-label={t("Share format")}
    >
      <button
        type="button"
        aria-pressed={props.format === "image"}
        onClick={() => props.onChange("image")}
      >
        {t("Image")}
      </button>
      <button
        type="button"
        aria-pressed={props.format === "text"}
        onClick={() => props.onChange("text")}
      >
        {t("Text")}
      </button>
    </fieldset>
  );
}
