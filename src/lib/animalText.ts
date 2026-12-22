import type { Lang } from "../i18n/lang";
import type { Animal } from "./schema";

export function formatAnimalText(animal: Animal, lang: Lang): string {
  const isDe = lang === "de";
  const header =
    animal.germanName !== animal.commonName
      ? `${animal.commonName} (${animal.germanName}) — ${animal.scientificName}`
      : `${animal.commonName} — ${animal.scientificName}`;

  const lines: string[] = [
    header,
    `${isDe ? "Größe (Breite)" : "Track width"}: ${animal.widthCm.min}–${animal.widthCm.max} cm (${animal.widthCm.typical})`,
    `${isDe ? "Zehen" : "Toes"}: ${animal.toes.front} / ${animal.toes.hind} — ${animal.toes.note}`,
    `${isDe ? "Krallen" : "Claws"}: ${animal.claws.visible} — ${animal.claws.note}`,
    `${isDe ? "Gangart" : "Gait"}: ${animal.gait.typical} — ${animal.gait.note}`,
  ];

  if (animal.fieldClues.length > 0) {
    lines.push(`${isDe ? "Merkmale" : "Field clues"}:`);
    for (const clue of animal.fieldClues) {
      lines.push(`- ${clue}`);
    }
  }

  return lines.join("\n");
}
