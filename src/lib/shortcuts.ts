export interface Shortcut {
  keys: string;
  labelKey: string;
}

/** Quiz keyboard shortcuts, labels resolved through the EN/DE string tables. */
export const SHORTCUTS: readonly Shortcut[] = [
  { keys: "1–N", labelKey: "shortcuts.pick" },
  { keys: "Enter", labelKey: "shortcuts.next" },
  { keys: "?", labelKey: "shortcuts.help" },
  { keys: "Esc", labelKey: "shortcuts.close" },
];

/** True when the key event comes from a field where the user is typing. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== "string") return false;
  const el = target as HTMLElement;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable === true
  );
}

/** True when the event should toggle the shortcuts help. */
export function isHelpKey(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "target">,
): boolean {
  if (event.key !== "?" || event.ctrlKey || event.metaKey || event.altKey) return false;
  return !isTypingTarget(event.target);
}
