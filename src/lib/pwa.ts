/** Register the offline service worker and tell the page when it can work offline or when a new version is ready. */

export type PwaNotice = "offline-ready" | "update-ready";

export interface SwContainer {
  register(url: string, options?: { scope?: string }): Promise<unknown>;
  readonly controller?: unknown | null;
  addEventListener?(type: "controllerchange", listener: () => void): void;
  removeEventListener?(type: "controllerchange", listener: () => void): void;
  ready?: Promise<unknown>;
}

export function registerServiceWorker(
  container: SwContainer | undefined = typeof navigator === "undefined"
    ? undefined
    : navigator.serviceWorker,
  base: string = import.meta.env.BASE_URL,
): Promise<boolean> {
  if (!container) return Promise.resolve(false);
  return container
    .register(`${base}sw.js`, { scope: base })
    .then(() => true)
    .catch(() => false);
}

/**
 * Register the worker and watch for control changes.
 * A first-time take-over is "offline-ready". A later take-over, when a worker
 * was already in charge, is "update-ready" (the page still has the old scripts).
 * Returns a stop function. Does nothing where service workers are missing.
 */
export function startPwa(
  container: SwContainer | undefined,
  onNotice: (notice: PwaNotice) => void,
  base: string = import.meta.env.BASE_URL,
): () => void {
  if (!container) return () => undefined;

  let hadController = container.controller != null;
  if (hadController) onNotice("offline-ready");

  const onChange = () => {
    if (hadController) {
      onNotice("update-ready");
      return;
    }
    hadController = true;
    onNotice("offline-ready");
  };

  container.addEventListener?.("controllerchange", onChange);

  void registerServiceWorker(container, base).then(async (ok) => {
    if (!ok) return;
    try {
      if (container.ready) await container.ready;
    } catch {
      return;
    }
    if (container.controller != null && !hadController) {
      hadController = true;
      onNotice("offline-ready");
    }
  });

  return () => container.removeEventListener?.("controllerchange", onChange);
}
