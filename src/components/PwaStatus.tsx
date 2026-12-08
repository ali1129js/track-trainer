import { useI18n } from "../i18n/useI18n";
export function OfflineReadyNote() {
  const { t } = useI18n();
  return (
    <p className="pwa-offline" role="status" data-testid="pwa-offline">
      {t("pwa.offline")}
    </p>
  );
}

export function UpdateReadyBanner({
  onReload = () => window.location.reload(),
}: {
  onReload?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="pwa-banner" role="status" data-testid="pwa-update">
      <p>{t("pwa.update")}</p>
      <button type="button" className="btn" onClick={onReload}>
        {t("pwa.reload")}
      </button>
    </div>
  );
}
