export function OfflineReadyNote() {
  return (
    <p className="pwa-offline" role="status" data-testid="pwa-offline">
      Available offline
    </p>
  );
}

export function UpdateReadyBanner({
  onReload = () => window.location.reload(),
}: {
  onReload?: () => void;
}) {
  return (
    <div className="pwa-banner" role="status" data-testid="pwa-update">
      <p>New version ready, reload</p>
      <button type="button" className="btn" onClick={onReload}>
        Reload
      </button>
    </div>
  );
}
