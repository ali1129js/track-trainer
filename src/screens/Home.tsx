import type { Catalogue } from "../lib/schema";

interface Props {
  catalogue: Catalogue;
  onQuiz: () => void;
  onLookup: () => void;
  onBrowse: () => void;
}

export function Home({ catalogue, onQuiz, onLookup, onBrowse }: Props) {
  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="home-heading">
        <p className="eyebrow">A walk in the woods</p>
        <h2 id="home-heading">You stop. There is a print in the mud by your boot.</h2>
        <p>
          This trainer is for hikers in German and Brandenburg woods. It helps you look at a
          footprint the way you would on the path: count the toes, check for claw marks, estimate
          the width in centimetres, and notice whether the trail runs in a straight line, in
          staggered pairs, or in groups of four.
        </p>
        <p>
          The set is small on purpose: domestic dog, red fox, grey wolf, domestic cat, roe deer,
          wild boar and European badger. Dogs and house cats are here because you will meet them
          on real walks, and they are the usual confusion for fox and wolf.
        </p>
        <p className="muted">{catalogue.measurementNote}</p>
      </section>
      <ul className="action-grid">
        <li>
          <button type="button" className="action-card card-3d" onClick={onQuiz}>
            <h3>Quiz</h3>
            <p>A track photo, four names, then the field reasons why.</p>
          </button>
        </li>
        <li>
          <button type="button" className="action-card card-3d" onClick={onLookup}>
            <h3>What am I looking at?</h3>
            <p>Answer three or four clue questions and narrow the list.</p>
          </button>
        </li>
        <li>
          <button type="button" className="action-card card-3d" onClick={onBrowse}>
            <h3>Animal cards</h3>
            <p>Open a species and study the print, the trail and the lookalikes.</p>
          </button>
        </li>
      </ul>
    </div>
  );
}
