import { LEVELS, LEVEL_LABELS } from "../lib/prefs";
import type { LevelId } from "../lib/prefs";

interface Props {
  value: LevelId;
  onChange: (level: LevelId) => void;
  labels?: Readonly<Partial<Record<LevelId, string>>>;
}

export function LevelSwitch({ value, onChange, labels = LEVEL_LABELS }: Props) {
  return (
    <div role="group" aria-label="Level" className="segmented level-switch">
      {LEVELS.map((id) => (
        <button
          key={id}
          type="button"
          className="segment"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {labels[id] ?? LEVEL_LABELS[id]}
        </button>
      ))}
    </div>
  );
}
