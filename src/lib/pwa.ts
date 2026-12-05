/** Register the offline service worker. It does nothing where service workers are missing. */
export interface SwContainer {
  register(url: string, options?: { scope?: string }): Promise<unknown>;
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
