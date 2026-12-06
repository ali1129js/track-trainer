import { useEffect, useState } from "react";
import { startPwa } from "./pwa";
import type { PwaNotice, SwContainer } from "./pwa";

export interface PwaWatchOptions {
  /** Defaults to navigator.serviceWorker when present. */
  container?: SwContainer;
  /** Defaults to production builds only, so Vite dev is never registered. */
  enabled?: boolean;
}

export function usePwaNotice({
  container,
  enabled = import.meta.env.PROD,
}: PwaWatchOptions = {}): PwaNotice | null {
  const resolved =
    container ?? (typeof navigator === "undefined" ? undefined : navigator.serviceWorker);
  const [notice, setNotice] = useState<PwaNotice | null>(null);

  useEffect(() => {
    if (!enabled) return;
    return startPwa(resolved, (next) => {
      setNotice((prev) => (prev === "update-ready" ? prev : next));
    });
  }, [resolved, enabled]);

  return notice;
}
