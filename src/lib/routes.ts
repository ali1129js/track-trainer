export type View =
  | { name: "home" }
  | { name: "quiz" }
  | { name: "lookup" }
  | { name: "list" }
  | { name: "measure" }
  | { name: "card"; id: string };

const ANIMAL_ID_RE = /^[a-z]+(?:-[a-z]+)*$/;

export function parseHash(hash: string): View {
  const raw = hash.replace(/^#/, "").replace(/^\//, "");
  if (raw === "quiz") return { name: "quiz" };
  if (raw === "lookup") return { name: "lookup" };
  if (raw === "animals") return { name: "list" };
  if (raw === "measure") return { name: "measure" };
  const card = /^animals\/([a-z]+(?:-[a-z]+)*)$/.exec(raw);
  if (card?.[1]) return { name: "card", id: card[1] };
  return { name: "home" };
}

export function hashFor(view: View): string {
  if (view.name === "quiz") return "#/quiz";
  if (view.name === "lookup") return "#/lookup";
  if (view.name === "list") return "#/animals";
  if (view.name === "measure") return "#/measure";
  if (view.name === "card") return `#/animals/${view.id}`;
  return "#/";
}

/** Parses ?view=... and optional ?animal=<id> query parameters; returns null if absent or unknown. */
export function parseSearch(search: string): View | null {
  const params = new URLSearchParams(search);
  const rawView = params.get("view");
  const rawAnimal = params.get("animal");

  if (rawView === "card" || (!rawView && rawAnimal)) {
    if (rawAnimal && ANIMAL_ID_RE.test(rawAnimal)) {
      return { name: "card", id: rawAnimal };
    }
    return null;
  }
  if (rawView === "home") return { name: "home" };
  if (rawView === "quiz") return { name: "quiz" };
  if (rawView === "lookup") return { name: "lookup" };
  if (rawView === "animals" || rawView === "list") return { name: "list" };
  if (rawView === "measure") return { name: "measure" };
  return null;
}

/** Resolves initial view: valid ?view= / ?animal= wins, then valid #hash, else home. */
export function resolveInitialView(search: string, hash: string): View {
  return parseSearch(search) ?? parseHash(hash);
}

/** Builds a relative URL with ?view= (and ?animal= for cards) synced while preserving other params. */
export function buildViewUrl(pathname: string, search: string, view: View): string {
  const params = new URLSearchParams(search);
  if (view.name === "card") {
    params.set("view", "card");
    params.set("animal", view.id);
  } else {
    params.set("view", view.name === "list" ? "animals" : view.name);
    params.delete("animal");
  }
  // ?q= belongs to the animal list only.
  if (view.name !== "list") params.delete("q");
  const query = params.toString();
  return `${pathname}?${query}${hashFor(view)}`;
}

/** Longest search text kept from ?q=, so a pasted URL cannot flood the input. */
export const MAX_LIST_QUERY_LENGTH = 100;

/** Reads the animal list search text from ?q=. Missing means an empty search. */
export function readListQuery(search: string): string {
  const raw = new URLSearchParams(search).get("q") ?? "";
  return raw.slice(0, MAX_LIST_QUERY_LENGTH);
}

/** Builds a relative URL for the animal list with ?q= set, or removed when the search is blank. */
export function buildListQueryUrl(
  pathname: string,
  search: string,
  hash: string,
  q: string,
): string {
  const params = new URLSearchParams(search);
  if (q.trim()) params.set("q", q);
  else params.delete("q");
  const query = params.toString();
  return `${pathname}${query ? `?${query}` : ""}${hash}`;
}
