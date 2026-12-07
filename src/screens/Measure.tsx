import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { widthLabel } from "../lib/lookup";
import {
  CARD_MM,
  REFERENCES,
  distance,
  estimateWidth,
  loadRuler,
  pxPerMmFromCard,
  referenceMm,
  saveRuler,
  type Estimate,
  type Point,
  type ReferenceId,
} from "../lib/measure";

interface Props {
  onLookup: () => void;
  onHome: () => void;
}

const STEP_TEXT = [
  "Tap one end of the coin or card.",
  "Tap the other end of the coin or card.",
  "Tap one edge of the print, at its widest part.",
  "Tap the other edge of the print.",
] as const;

export function Measure({ onLookup, onHome }: Props) {
  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="measure-heading">
        <p className="eyebrow">Measure a print</p>
        <h2 id="measure-heading">How wide is it, really?</h2>
        <p>
          Width is one of the four field clues, but a photo has no scale on its own. Put a coin or a
          bank card next to the print, take the photo from straight above, and line it up here. The
          app gives a range, not one exact number, and it will not guess without a scale.
        </p>
        <p className="muted">Your photo stays on this device. It is not uploaded and not saved.</p>
      </section>
      <PhotoMeasure onLookup={onLookup} />
      <ManualMeasure />
      <ScreenRuler />
      <div className="row">
        <button type="button" className="btn" onClick={onLookup}>
          Use the width in the lookup
        </button>
        <button type="button" className="btn" onClick={onHome}>
          Back to start
        </button>
      </div>
    </div>
  );
}

function ReferencePicker({
  value,
  onChange,
  id,
}: {
  value: ReferenceId;
  onChange: (next: ReferenceId) => void;
  id: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>Object for scale</label>
      <select
        id={id}
        className="theme-select"
        value={value}
        onChange={(e) => onChange(e.target.value as ReferenceId)}
      >
        {REFERENCES.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function EstimateText({ estimate }: { estimate: Estimate }) {
  if (estimate.kind !== "estimate") {
    return (
      <p className="measure-result muted" role="status" data-testid="measure-result">
        {estimate.message}
      </p>
    );
  }
  return (
    <div className="measure-result" role="status" data-testid="measure-result">
      <p>
        <strong>
          About {estimate.cm} cm wide, likely {estimate.lowCm}–{estimate.highCm} cm.
        </strong>
      </p>
      <p>
        In the lookup that is: {estimate.buckets.map((b) => widthLabel(b)).join(" or ")}. Treat it
        as a guide: wet mud spreads a print and claws may or may not be included.
      </p>
    </div>
  );
}

function PhotoMeasure({ onLookup }: { onLookup: () => void }) {
  const ids = useId();
  const [url, setUrl] = useState<string | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [reference, setReference] = useState<ReferenceId>("coin-2e");
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  function pick(file: File | undefined): void {
    if (!file) return;
    setUrl(URL.createObjectURL(file));
    setPoints([]);
    setSize(null);
  }

  function tap(event: MouseEvent<HTMLImageElement>): void {
    const img = imgRef.current;
    if (!img || points.length >= 4) return;
    const rect = img.getBoundingClientRect();
    const scale = rect.width > 0 ? (img.naturalWidth || rect.width) / rect.width : 1;
    const p = { x: (event.clientX - rect.left) * scale, y: (event.clientY - rect.top) * scale };
    setPoints((prev) => [...prev, p]);
  }

  const [a, b, c, d] = points;
  // Tap error: about 1 % of the image width, at least 2 px. A rough but honest allowance.
  const tapError = Math.max(2, (size?.w ?? 0) / 100);
  const estimate = estimateWidth({
    referenceLength: a && b ? distance(a, b) : null,
    referenceMm: referenceMm(reference),
    printLength: c && d ? distance(c, d) : null,
    pointError: tapError,
  });

  return (
    <section className="panel card-3d" aria-labelledby={`${ids}-photo`}>
      <h3 id={`${ids}-photo`}>From your photo</h3>
      <div className="measure-controls">
        <div className="field">
          <label htmlFor={`${ids}-file`}>Photo with a coin or card next to the print</label>
          <input
            id={`${ids}-file`}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => pick(e.target.files?.[0])}
          />
        </div>
        <ReferencePicker id={`${ids}-ref`} value={reference} onChange={setReference} />
      </div>
      {url ? (
        <>
          <p className="measure-step" aria-live="polite">
            {points.length < 4
              ? `Step ${points.length + 1} of 4: ${STEP_TEXT[points.length]}`
              : "Done."}
          </p>
          <div className="measure-photo">
            <img
              ref={imgRef}
              src={url}
              alt="Your photo of the print. Tap points on it to measure."
              onClick={tap}
              onLoad={(e) =>
                setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
              }
            />
            {size ? (
              <svg
                className="measure-overlay"
                viewBox={`0 0 ${size.w} ${size.h}`}
                aria-hidden="true"
                preserveAspectRatio="none"
              >
                {a && b ? <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="ref-line" /> : null}
                {c && d ? (
                  <line x1={c.x} y1={c.y} x2={d.x} y2={d.y} className="print-line" />
                ) : null}
                {points.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={Math.max(4, size.w / 120)} />
                ))}
              </svg>
            ) : null}
          </div>
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => setPoints((prev) => prev.slice(0, -1))}
              disabled={points.length === 0}
            >
              Undo last point
            </button>
            <button type="button" className="btn" onClick={() => setPoints([])}>
              Start again
            </button>
          </div>
          <EstimateText estimate={estimate} />
          {estimate.kind === "estimate" ? (
            <button type="button" className="btn primary" onClick={onLookup}>
              Narrow the list with this width
            </button>
          ) : null}
        </>
      ) : (
        <p className="muted">No photo yet. Without one, there is nothing to measure.</p>
      )}
    </section>
  );
}

function ManualMeasure() {
  const ids = useId();
  const [reference, setReference] = useState<ReferenceId>("coin-2e");
  const [refText, setRefText] = useState("");
  const [printText, setPrintText] = useState("");
  const toNumber = (text: string): number | null => {
    const n = Number(text.replace(",", "."));
    return text.trim() === "" || !Number.isFinite(n) ? null : n;
  };
  const estimate = estimateWidth({
    referenceLength: toNumber(refText),
    referenceMm: referenceMm(reference),
    printLength: toNumber(printText),
    // A ruler held on a screen or a printed photo reads to about half a millimetre.
    pointError: 0.5,
  });

  return (
    <section className="panel card-3d" aria-labelledby={`${ids}-manual`}>
      <h3 id={`${ids}-manual`}>With a ruler on the photo</h3>
      <p>
        No tapping needed: hold a ruler against the photo on any screen (or a printout) and type the
        two lengths in the same unit, for example millimetres on the screen.
      </p>
      <div className="measure-controls">
        <ReferencePicker id={`${ids}-ref`} value={reference} onChange={setReference} />
        <div className="field">
          <label htmlFor={`${ids}-reflen`}>Length of the coin or card on the photo</label>
          <input
            id={`${ids}-reflen`}
            inputMode="decimal"
            value={refText}
            onChange={(e) => setRefText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-printlen`}>Width of the print on the photo</label>
          <input
            id={`${ids}-printlen`}
            inputMode="decimal"
            value={printText}
            onChange={(e) => setPrintText(e.target.value)}
          />
        </div>
      </div>
      <EstimateText estimate={estimate} />
    </section>
  );
}

function ScreenRuler() {
  const ids = useId();
  const saved = loadRuler();
  const [cardPx, setCardPx] = useState(() => Math.round((saved?.pxPerMm ?? 3.78) * CARD_MM));
  const [status, setStatus] = useState<string | null>(
    saved ? "Using your saved calibration." : null,
  );
  const pxPerMm = pxPerMmFromCard(cardPx);
  const cm = Math.max(1, Math.floor(Math.min(cardPx * 1.6, 680) / (pxPerMm * 10)));
  const width = cm * 10 * pxPerMm;

  return (
    <section className="panel card-3d" aria-labelledby={`${ids}-ruler`}>
      <h3 id={`${ids}-ruler`}>On-screen ruler</h3>
      <p>
        Screens differ, so a centimetre on screen is not a real centimetre until you calibrate. Lay
        a bank card flat on the screen and move the slider until the box is exactly as wide as the
        card. Then hold the screen next to a print on the ground and compare.
      </p>
      <div className="field">
        <label htmlFor={`${ids}-slider`}>Box width (match a bank card)</label>
        <input
          id={`${ids}-slider`}
          type="range"
          min={120}
          max={680}
          step={1}
          value={cardPx}
          onChange={(e) => {
            setCardPx(Number(e.target.value));
            setStatus(null);
          }}
        />
      </div>
      <div
        className="ruler-wrap"
        tabIndex={0}
        role="group"
        aria-label="Calibration box and ruler. Scroll sideways if it is wider than the screen."
      >
        <div
          className="card-outline"
          style={{ width: `${cardPx}px`, height: `${(cardPx * 53.98) / CARD_MM}px` }}
          data-testid="card-outline"
        >
          <span>Bank card</span>
        </div>
        <svg
          className="ruler"
          width={width + 2}
          height={44}
          viewBox={`0 0 ${width + 2} 44`}
          role="img"
          aria-label={`Ruler, ${cm} centimetres long`}
        >
          <line x1={1} y1={1} x2={width + 1} y2={1} />
          {Array.from({ length: cm * 10 + 1 }, (_, mm) => (
            <line
              key={mm}
              x1={1 + mm * pxPerMm}
              x2={1 + mm * pxPerMm}
              y1={1}
              y2={mm % 10 === 0 ? 22 : mm % 5 === 0 ? 15 : 9}
            />
          ))}
          {Array.from({ length: cm + 1 }, (_, i) => (
            <text key={i} x={1 + i * 10 * pxPerMm} y={38} textAnchor="middle">
              {i}
            </text>
          ))}
        </svg>
      </div>
      <div className="row">
        <button
          type="button"
          className="btn primary"
          onClick={() =>
            setStatus(
              saveRuler(pxPerMm)
                ? "Saved on this device."
                : "Could not save. The ruler still works until you leave the page.",
            )
          }
        >
          Save calibration
        </button>
      </div>
      {status ? (
        <p className="muted" role="status">
          {status}
        </p>
      ) : null}
    </section>
  );
}
