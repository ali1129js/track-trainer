export type View =
  | { name: "home" }
  | { name: "quiz" }
  | { name: "lookup" }
  | { name: "list" }
  | { name: "card"; id: string };

export function parseHash(hash: string): View {
  const raw = hash.replace(/^#/, "").replace(/^\//, "");
  if (raw === "quiz") return { name: "quiz" };
  if (raw === "lookup") return { name: "lookup" };
  if (raw === "animals") return { name: "list" };
  const card = /^animals\/([a-z]+(?:-[a-z]+)*)$/.exec(raw);
  if (card?.[1]) return { name: "card", id: card[1] };
  return { name: "home" };
}

export function hashFor(view: View): string {
  if (view.name === "quiz") return "#/quiz";
  if (view.name === "lookup") return "#/lookup";
  if (view.name === "list") return "#/animals";
  if (view.name === "card") return `#/animals/${view.id}`;
  return "#/";
}
