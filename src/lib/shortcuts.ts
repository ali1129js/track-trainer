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
  { keys: "←", labelKey: "shortcuts.cardPrevious" },
  { keys: "→", labelKey: "shortcuts.cardNext" },
];

/**
 * TT-29: on the animal card, ArrowLeft / ArrowRight move to the previous / next animal.
 * Returns null while typing in a field, while the shortcuts dialog is open, or when
 * Ctrl, Cmd or Alt is held.
 */
export function cardArrowDirection(
  event: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "target">,
  shortcutsOpen: boolean,
): "previous" | "next" | null {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (shortcutsOpen || isTypingTarget(event.target)) return null;
  return event.key === "ArrowLeft" ? "previous" : "next";
}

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
