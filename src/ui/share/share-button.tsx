import { t } from "../../shared/l10n/l10n";

export function ShareButton(props: {
  onClick: () => void;
  disabled?: boolean;
}) {
  const { Button, Tooltip } = orca.components;
  return (
    <Tooltip text={t("Share")}>
      <Button
        variant="plain"
        aria-label={t("Share")}
        disabled={props.disabled}
        onClick={props.onClick}
      >
        <i className="ti ti-share" aria-hidden="true" />
      </Button>
    </Tooltip>
  );
}
