import type { Animal } from "../lib/schema";

interface Props {
  animal: Animal;
  title?: string;
  className?: string;
}

/** Simple track diagrams drawn for this preview. They are teaching shapes, not tracings of the photos. */
export function TrackDiagram({ animal, title, className }: Props) {
  const label = title ?? `${animal.commonName} track diagram`;
  return (
    <figure className={className ?? "diagram"}>
      <svg
        viewBox="0 0 120 150"
        role="img"
        aria-label={label}
        className="diagram-svg"
      >
        <title>{label}</title>
        {shape(animal.id)}
      </svg>
      <figcaption>
        Diagram of a typical {animal.commonName.toLowerCase()} print
        {animal.id === "wild-boar" ? ", including dewclaws" : ""}. Drawn for this preview, not to scale.
      </figcaption>
    </figure>
  );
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
const claw = { stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, fill: "none" };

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
      <path d="M36 84 Q48 74 60 76 Q72 74 86 84 Q86 96 78 108 Q60 120 44 108 Q36 96 36 84 Z" {...pad} />
    </g>
  );
}

function RoePrint() {
  // Two pointed, close-set hooves: a small inverted heart.
  return (
    <g>
      <path
        d="M58 20 C50 20 36 40 36 62 C36 86 50 108 58 128 C54 96 54 70 58 48 Z"
        {...pad}
      />
      <path
        d="M62 20 C70 20 84 40 84 62 C84 86 70 108 62 128 C66 96 66 70 62 48 Z"
        {...pad}
      />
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
