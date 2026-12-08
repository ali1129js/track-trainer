import type { Animal } from "../lib/schema";
import { useI18n } from "../i18n/useI18n";
import { gaitLabel } from "../lib/lookup";
import { clawLabel } from "../lib/quiz";

export function CluePills({ animal }: { animal: Animal }) {
  const i18n = useI18n();
  const { t } = i18n;
  const toes =
    animal.toes.lookup.length === 1
      ? t("pills.toes", { n: animal.toes.lookup[0] ?? "" })
      : t("pills.marks", { list: animal.toes.lookup.join(` ${t("common.or")} `) });
  const width = `${animal.widthCm.min}–${animal.widthCm.max} cm`;
  return (
    <ul className="pills" aria-label={t("pills.label")}>
      <li className="pill">{toes}</li>
      <li className="pill">{clawLabel(animal.claws.visible, i18n)}</li>
      <li className="pill">{width}</li>
      <li className="pill">{gaitLabel(animal.gait.typical, i18n)}</li>
    </ul>
  );
}
