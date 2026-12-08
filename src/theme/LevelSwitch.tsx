import { useI18n } from "../i18n/useI18n";
import { LEVELS } from "../lib/prefs";
import type { LevelId } from "../lib/prefs";

interface Props {
  value: LevelId;
  onChange: (level: LevelId) => void;
  labels?: Readonly<Partial<Record<LevelId, string>>>;
}

export function LevelSwitch({ value, onChange, labels = {} }: Props) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t("level.label")} className="segmented level-switch">
      {LEVELS.map((id) => (
        <button
          key={id}
          type="button"
          className="segment"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {labels[id] ?? t(`level.${id}`)}
        </button>
      ))}
    </div>
  );
}
