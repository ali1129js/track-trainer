import type { Animal } from "../lib/schema";

interface Props {
  animal: Animal;
  title?: string;
  className?: string;
}

/** Simple original track diagrams. They are teaching shapes, not tracings of the photos. */
export function TrackDiagram({ animal, title, className }: Props) {
  const label = title ?? `${animal.commonName} track diagram`;
  return (
    <figure className={className ?? "diagram"}>
      <svg viewBox="0 0 120 150" role="img" aria-label={label} className="diagram-svg">
        <title>{label}</title>
        {shape(animal.id)}
      </svg>
      <figcaption>{caption(animal)} Original drawing, not to scale.</figcaption>
    </figure>
  );
}

function caption(animal: Animal): string {
  if (animal.id === "birds")
    return "Diagram of a typical perching-bird foot: three toes forward, one back.";
  if (animal.id === "european-hare")
    return "Diagram of a European hare hind print: long, with blurred furry toes.";
  if (animal.id === "red-squirrel")
    return "Diagram of a red squirrel hind print: five long toes with claws.";
  if (animal.id === "eurasian-otter")
    return "Diagram of a Eurasian otter print: five rounded toes with webbing.";
  const extra = animal.id === "wild-boar" ? ", including dewclaws" : "";
  return `Diagram of a typical ${animal.commonName.toLowerCase()} print${extra}.`;
}

function shape(id: string) {
  switch (id) {
    case "domestic-dog":
      return <DogPrint />;
    case "red-fox":
      return <FoxPrint />;
    case "grey-wolf":
      return <WolfPrint />;
    case "domestic-cat":
      return <CatPrint />;
    case "roe-deer":
      return <RoePrint />;
    case "wild-boar":
      return <BoarPrint />;
    case "european-badger":
      return <BadgerPrint />;
    case "european-hare":
      return <HarePrint />;
    case "red-squirrel":
      return <SquirrelPrint />;
    case "eurasian-otter":
      return <OtterPrint />;
    case "red-deer":
      return <RedDeerPrint />;
    case "birds":
      return <BirdPrint />;
    default:
      return (
        <text x="60" y="80" textAnchor="middle" fill="currentColor">
          No diagram
        </text>
      );
  }
}

/** Shared pad + toe language: fill currentColour at two opacities so the diagram follows the theme. */
const pad = { fill: "currentColor", fillOpacity: 0.82 };
const claw = {
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  fill: "none",
};

function DogPrint() {
  // Four slightly splayed toes, blunt claws, large triangular pad.
  return (
    <g>
      <ellipse cx="38" cy="48" rx="13" ry="16" {...pad} transform="rotate(-22 38 48)" />
      <ellipse cx="54" cy="34" rx="12" ry="16" {...pad} />
      <ellipse cx="72" cy="35" rx="12" ry="16" {...pad} />
      <ellipse cx="88" cy="50" rx="13" ry="16" {...pad} transform="rotate(22 88 50)" />
      <path d="M32 34 L26 22" {...claw} />
      <path d="M51 20 L48 9" {...claw} />
      <path d="M76 20 L80 9" {...claw} />
      <path d="M96 36 L104 24" {...claw} />
      <path d="M36 78 Q60 68 86 80 Q78 116 60 122 Q42 116 36 78 Z" {...pad} />
    </g>
  );
}

function FoxPrint() {
  // Slimmer oval, tighter toes, finer claws, clearer gap to a smaller pad.
  return (
    <g>
      <ellipse cx="42" cy="44" rx="10" ry="15" {...pad} transform="rotate(-16 42 44)" />
      <ellipse cx="55" cy="30" rx="10" ry="15" {...pad} />
      <ellipse cx="69" cy="30" rx="10" ry="15" {...pad} />
      <ellipse cx="82" cy="44" rx="10" ry="15" {...pad} transform="rotate(16 82 44)" />
      <path d="M36 30 L30 16" {...claw} strokeWidth={1.7} />
      <path d="M53 16 L50 4" {...claw} strokeWidth={1.7} />
      <path d="M72 16 L75 4" {...claw} strokeWidth={1.7} />
      <path d="M90 30 L96 16" {...claw} strokeWidth={1.7} />
      <path d="M44 86 Q60 78 78 86 Q74 118 60 124 Q46 118 44 86 Z" {...pad} />
    </g>
  );
}

function WolfPrint() {
  // Larger, compact, symmetrical oval, strong claws, middle toes clearly ahead.
  return (
    <g>
      <ellipse cx="36" cy="50" rx="13" ry="17" {...pad} transform="rotate(-14 36 50)" />
      <ellipse cx="52" cy="32" rx="13" ry="18" {...pad} />
      <ellipse cx="70" cy="32" rx="13" ry="18" {...pad} />
      <ellipse cx="86" cy="50" rx="13" ry="17" {...pad} transform="rotate(14 86 50)" />
      <path d="M30 36 L22 20" {...claw} strokeWidth={2.6} />
      <path d="M50 16 L46 2" {...claw} strokeWidth={2.6} />
      <path d="M74 16 L78 2" {...claw} strokeWidth={2.6} />
      <path d="M94 36 L102 20" {...claw} strokeWidth={2.6} />
      <path d="M34 84 Q60 72 88 84 Q82 126 60 132 Q38 126 34 84 Z" {...pad} />
    </g>
  );
}

function CatPrint() {
  // Round, no claws, leading right-of-centre toe, three-lobed heel pad.
  return (
    <g>
      <ellipse cx="38" cy="48" rx="13" ry="14" {...pad} />
      <ellipse cx="54" cy="34" rx="13" ry="15" {...pad} />
      <ellipse cx="74" cy="30" rx="13" ry="15" {...pad} />
      <ellipse cx="88" cy="48" rx="13" ry="14" {...pad} />
      <path
        d="M36 84 Q48 74 60 76 Q72 74 86 84 Q86 96 78 108 Q60 120 44 108 Q36 96 36 84 Z"
        {...pad}
      />
    </g>
  );
}

function RoePrint() {
  // Two pointed, close-set hooves: a small inverted heart.
  return (
    <g>
      <path d="M58 20 C50 20 36 40 36 62 C36 86 50 108 58 128 C54 96 54 70 58 48 Z" {...pad} />
      <path d="M62 20 C70 20 84 40 84 62 C84 86 70 108 62 128 C66 96 66 70 62 48 Z" {...pad} />
    </g>
  );
}

function BoarPrint() {
  // Two rounded, splayed hooves plus two dewclaws behind.
  return (
    <g>
      <path d="M28 18 Q44 10 52 34 L52 78 Q34 86 24 64 Q22 36 28 18 Z" {...pad} />
      <path d="M92 18 Q76 10 68 34 L68 78 Q86 86 96 64 Q98 36 92 18 Z" {...pad} />
      <ellipse cx="36" cy="118" rx="11" ry="14" {...pad} />
      <ellipse cx="84" cy="118" rx="11" ry="14" {...pad} />
    </g>
  );
}

function BadgerPrint() {
  // Five toes in an arc, long claws, broad kidney pad.
  return (
    <g>
      <ellipse cx="22" cy="58" rx="11" ry="13" {...pad} transform="rotate(-28 22 58)" />
      <ellipse cx="40" cy="40" rx="11" ry="13" {...pad} transform="rotate(-12 40 40)" />
      <ellipse cx="60" cy="32" rx="11" ry="13" {...pad} />
      <ellipse cx="80" cy="40" rx="11" ry="13" {...pad} transform="rotate(12 80 40)" />
      <ellipse cx="98" cy="58" rx="11" ry="13" {...pad} transform="rotate(28 98 58)" />
      <path d="M16 46 L8 30" {...claw} />
      <path d="M34 26 L26 10" {...claw} />
      <path d="M60 18 L60 2" {...claw} />
      <path d="M86 26 L94 10" {...claw} />
      <path d="M104 46 L112 30" {...claw} />
      <path d="M24 82 Q60 70 96 82 Q100 104 86 122 Q60 136 34 122 Q20 104 24 82 Z" {...pad} />
    </g>
  );
}

function HarePrint() {
  // Long hind foot, four toes with claw tips; the furry sole blurs the pads (lighter fill).
  const fur = { fill: "currentColor", fillOpacity: 0.45 };
  return (
    <g>
      <ellipse cx="44" cy="40" rx="9" ry="14" {...pad} transform="rotate(-10 44 40)" />
      <ellipse cx="56" cy="30" rx="9" ry="15" {...pad} />
      <ellipse cx="70" cy="31" rx="9" ry="15" {...pad} />
      <ellipse cx="81" cy="42" rx="9" ry="14" {...pad} transform="rotate(10 81 42)" />
      <path d="M41 26 L38 14" {...claw} strokeWidth={1.8} />
      <path d="M55 15 L54 4" {...claw} strokeWidth={1.8} />
      <path d="M71 16 L72 4" {...claw} strokeWidth={1.8} />
      <path d="M85 28 L89 16" {...claw} strokeWidth={1.8} />
      <path d="M42 58 Q62 50 84 58 Q86 100 74 140 Q62 148 50 140 Q38 100 42 58 Z" {...fur} />
    </g>
  );
}

function SquirrelPrint() {
  // Hind foot: five long, thin toes (three middle ones longer), sharp claws, small pads.
  return (
    <g>
      <ellipse cx="24" cy="74" rx="6" ry="13" {...pad} transform="rotate(-40 24 74)" />
      <ellipse cx="40" cy="44" rx="6" ry="17" {...pad} transform="rotate(-14 40 44)" />
      <ellipse cx="60" cy="36" rx="6" ry="18" {...pad} />
      <ellipse cx="80" cy="44" rx="6" ry="17" {...pad} transform="rotate(14 80 44)" />
      <ellipse cx="96" cy="74" rx="6" ry="13" {...pad} transform="rotate(40 96 74)" />
      <path d="M15 64 L8 56" {...claw} strokeWidth={1.6} />
      <path d="M35 27 L31 14" {...claw} strokeWidth={1.6} />
      <path d="M60 18 L60 4" {...claw} strokeWidth={1.6} />
      <path d="M85 27 L89 14" {...claw} strokeWidth={1.6} />
      <path d="M105 64 L112 56" {...claw} strokeWidth={1.6} />
      <ellipse cx="44" cy="92" rx="9" ry="8" {...pad} />
      <ellipse cx="60" cy="88" rx="9" ry="8" {...pad} />
      <ellipse cx="76" cy="92" rx="9" ry="8" {...pad} />
      <ellipse cx="60" cy="124" rx="12" ry="10" {...pad} fillOpacity={0.5} />
    </g>
  );
}

function OtterPrint() {
  // Five rounded toes, short claws, webbing between the toes, broad pad.
  const web = { fill: "currentColor", fillOpacity: 0.28 };
  return (
    <g>
      <path d="M22 62 Q30 40 42 36 Q60 26 78 36 Q90 40 98 62 Q60 74 22 62 Z" {...web} />
      <ellipse cx="22" cy="62" rx="10" ry="12" {...pad} />
      <ellipse cx="40" cy="38" rx="10" ry="12" {...pad} />
      <ellipse cx="60" cy="30" rx="10" ry="12" {...pad} />
      <ellipse cx="80" cy="38" rx="10" ry="12" {...pad} />
      <ellipse cx="98" cy="62" rx="10" ry="12" {...pad} />
      <path d="M16 51 L12 45" {...claw} strokeWidth={1.8} />
      <path d="M37 26 L35 19" {...claw} strokeWidth={1.8} />
      <path d="M60 18 L60 11" {...claw} strokeWidth={1.8} />
      <path d="M83 26 L85 19" {...claw} strokeWidth={1.8} />
      <path d="M104 51 L108 45" {...claw} strokeWidth={1.8} />
      <path d="M30 84 Q60 72 90 84 Q94 110 78 126 Q60 134 42 126 Q26 110 30 84 Z" {...pad} />
    </g>
  );
}

function RedDeerPrint() {
  // Two broad hoof halves with rounded tips: larger and blunter than a roe slot.
  return (
    <g>
      <path d="M56 14 C42 14 24 40 24 70 C24 100 40 126 56 136 C52 100 52 60 56 30 Z" {...pad} />
      <path d="M64 14 C78 14 96 40 96 70 C96 100 80 126 64 136 C68 100 68 60 64 30 Z" {...pad} />
    </g>
  );
}

function BirdPrint() {
  // Perching-bird foot: three thin toes forward (middle longest), one long toe back, no pads.
  const toe = {
    stroke: "currentColor",
    strokeWidth: 5,
    strokeLinecap: "round" as const,
    fill: "none",
  };
  return (
    <g>
      <path d="M60 88 L60 18" {...toe} />
      <path d="M60 88 L28 36" {...toe} />
      <path d="M60 88 L92 36" {...toe} />
      <path d="M60 88 L60 140" {...toe} />
      <path d="M60 18 L60 8" {...claw} />
      <path d="M28 36 L23 28" {...claw} />
      <path d="M92 36 L97 28" {...claw} />
      <path d="M60 140 L60 146" {...claw} />
    </g>
  );
}
