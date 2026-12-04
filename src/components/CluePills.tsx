import type { Animal } from "../lib/schema";
import { CLAW_LABELS, GAIT_LABELS } from "../lib/quiz";

export function CluePills({ animal }: { animal: Animal }) {
  const toes =
    animal.toes.lookup.length === 1
      ? `${animal.toes.lookup[0]} toes`
      : `${animal.toes.lookup.join(" or ")} marks`;
  const width = `${animal.widthCm.min}–${animal.widthCm.max} cm`;
  return (
    <ul className="pills" aria-label="Field clues at a glance">
      <li className="pill">{toes}</li>
      <li className="pill">{CLAW_LABELS[animal.claws.visible]}</li>
      <li className="pill">{width}</li>
      <li className="pill">{GAIT_LABELS[animal.gait.typical]}</li>
    </ul>
  );
}
