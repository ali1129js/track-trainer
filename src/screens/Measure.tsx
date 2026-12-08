import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { useI18n } from "../i18n/useI18n";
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

export function Measure({ onLookup, onHome }: Props) {
  const { t } = useI18n();
  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="measure-heading">
        <p className="eyebrow">{t("measure.eyebrow")}</p>
        <h2 id="measure-heading">{t("measure.heading")}</h2>
        <p>{t("measure.intro")}</p>
        <p className="muted">{t("measure.privacy")}</p>
      </section>
      <PhotoMeasure onLookup={onLookup} />
      <ManualMeasure />
      <ScreenRuler />
      <div className="row">
        <button type="button" className="btn" onClick={onLookup}>
          {t("measure.useInLookup")}
        </button>
        <button type="button" className="btn" onClick={onHome}>
          {t("measure.backToStart")}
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
  const { t } = useI18n();
  return (
    <div className="field">
      <label htmlFor={id}>{t("measure.refLabel")}</label>
      <select
        id={id}
        className="theme-select"
        value={value}
        onChange={(e) => onChange(e.target.value as ReferenceId)}
      >
        {REFERENCES.map((r) => (
          <option key={r.id} value={r.id}>
            {t(`measure.ref.${r.id}`)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function EstimateText({ estimate }: { estimate: Estimate }) {
  const i18n = useI18n();
  const { t } = i18n;
  if (estimate.kind !== "estimate") {
    return (
      <p className="measure-result muted" role="status" data-testid="measure-result">
        {t(`measure.msg.${estimate.code}`)}
      </p>
    );
  }
  return (
    <div className="measure-result" role="status" data-testid="measure-result">
      <p>
        <strong>
          {t("measure.result", {
            cm: i18n.num(estimate.cm),
            low: i18n.num(estimate.lowCm),
            high: i18n.num(estimate.highCm),
          })}
        </strong>
      </p>
      <p>
        {t("measure.resultBuckets", {
          buckets: estimate.buckets.map((b) => widthLabel(b, i18n)).join(` ${t("common.or")} `),
        })}
      </p>
    </div>
  );
}

function PhotoMeasure({ onLookup }: { onLookup: () => void }) {
  const { t } = useI18n();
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
      <h3 id={`${ids}-photo`}>{t("measure.photo.heading")}</h3>
      <div className="measure-controls">
        <div className="field">
          <label htmlFor={`${ids}-file`}>{t("measure.photo.fileLabel")}</label>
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
              ? t("measure.photo.step", {
                  n: points.length + 1,
                  text: t(`measure.photo.step${points.length + 1}`),
                })
              : t("measure.photo.done")}
          </p>
          <div className="measure-photo">
            <img
              ref={imgRef}
              src={url}
              alt={t("measure.photo.alt")}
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
              {t("measure.photo.undo")}
            </button>
            <button type="button" className="btn" onClick={() => setPoints([])}>
              {t("measure.photo.again")}
            </button>
          </div>
          <EstimateText estimate={estimate} />
          {estimate.kind === "estimate" ? (
            <button type="button" className="btn primary" onClick={onLookup}>
              {t("measure.photo.narrow")}
            </button>
          ) : null}
        </>
      ) : (
        <p className="muted">{t("measure.photo.none")}</p>
      )}
    </section>
  );
}

function ManualMeasure() {
  const { t } = useI18n();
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
      <h3 id={`${ids}-manual`}>{t("measure.manual.heading")}</h3>
      <p>{t("measure.manual.body")}</p>
      <div className="measure-controls">
        <ReferencePicker id={`${ids}-ref`} value={reference} onChange={setReference} />
        <div className="field">
          <label htmlFor={`${ids}-reflen`}>{t("measure.manual.refLen")}</label>
          <input
            id={`${ids}-reflen`}
            inputMode="decimal"
            value={refText}
            onChange={(e) => setRefText(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-printlen`}>{t("measure.manual.printLen")}</label>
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
  const { t } = useI18n();
  const ids = useId();
  const saved = loadRuler();
  const [cardPx, setCardPx] = useState(() => Math.round((saved?.pxPerMm ?? 3.78) * CARD_MM));
  const [status, setStatus] = useState<string | null>(saved ? t("measure.ruler.usingSaved") : null);
  const pxPerMm = pxPerMmFromCard(cardPx);
  const cm = Math.max(1, Math.floor(Math.min(cardPx * 1.6, 680) / (pxPerMm * 10)));
  const width = cm * 10 * pxPerMm;

  return (
    <section className="panel card-3d" aria-labelledby={`${ids}-ruler`}>
      <h3 id={`${ids}-ruler`}>{t("measure.ruler.heading")}</h3>
      <p>{t("measure.ruler.body")}</p>
      <div className="field">
        <label htmlFor={`${ids}-slider`}>{t("measure.ruler.slider")}</label>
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
      <div className="ruler-wrap" tabIndex={0} role="group" aria-label={t("measure.ruler.group")}>
        <div
          className="card-outline"
          style={{ width: `${cardPx}px`, height: `${(cardPx * 53.98) / CARD_MM}px` }}
          data-testid="card-outline"
        >
          <span>{t("measure.ruler.card")}</span>
        </div>
        <svg
          className="ruler"
          width={width + 2}
          height={44}
          viewBox={`0 0 ${width + 2} 44`}
          role="img"
          aria-label={t("measure.ruler.svg", { cm })}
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
            setStatus(saveRuler(pxPerMm) ? t("measure.ruler.saved") : t("measure.ruler.saveFailed"))
          }
        >
          {t("measure.ruler.save")}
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
