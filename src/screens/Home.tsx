import { formatProgressLine, loadProgress, progressForLevel } from "../lib/progress";
import type { Catalogue, LevelId } from "../lib/schema";

interface Props {
  catalogue: Catalogue;
  levelId: LevelId;
  onQuiz: () => void;
  onLookup: () => void;
  onBrowse: () => void;
  onMeasure?: () => void;
}

export function Home({ catalogue, levelId, onQuiz, onLookup, onBrowse, onMeasure }: Props) {
  const beginner = levelId === "beginner";

  return (
    <div className="stack">
      <section className="panel card-3d" aria-labelledby="home-heading">
        <p className="eyebrow">{beginner ? "Start here" : "A walk in the woods"}</p>
        <h2 id="home-heading">You stop. There is a print in the mud by your boot.</h2>
        {beginner ? (
          <p>
            This is the beginner set for walks in German and Brandenburg woods. Four animals you
            will often meet: dog, cat, roe deer and wild boar. Look at the shape, count the toes,
            and check for claws.
          </p>
        ) : (
          <>
            <p>
              This trainer is for hikers in German and Brandenburg woods. It helps you look at a
              footprint the way you would on the path: count the toes, check for claw marks,
              estimate the width in centimetres, and notice whether the trail runs in a straight
              line, in staggered pairs, or in groups of four.
            </p>
            <p>
              The set covers the prints you are most likely to meet: domestic dog, red fox, grey
              wolf, domestic cat, roe deer, wild boar, European badger, European hare, red squirrel,
              Eurasian otter, red deer, and a group card for birds. Dogs and house cats are here
              because you will meet them on real walks, and they are the usual confusion for fox and
              wolf.
            </p>
            <p className="muted">{catalogue.measurementNote}</p>
          </>
        )}
        <HomeProgress levelId={levelId} label={beginner ? "Beginner" : "Advanced"} />
      </section>
      <ul className="action-grid">
        <li>
          <button type="button" className="action-card card-3d" onClick={onQuiz}>
            <h3>Quiz</h3>
            <p>
              {beginner
                ? "A photo, two or three names, and a hint if you want one."
                : "A track photo, four names, then the field reasons why."}
            </p>
          </button>
        </li>
        <li>
          <button type="button" className="action-card card-3d" onClick={onLookup}>
            <h3>What am I looking at?</h3>
            <p>
              {beginner
                ? "Answer a few simple questions and see which animals still fit."
                : "Answer three or four clue questions and narrow the list."}
            </p>
          </button>
        </li>
        <li>
          <button type="button" className="action-card card-3d" onClick={onBrowse}>
            <h3>Animal cards</h3>
            <p>
              {beginner
                ? "Open a card and study the print, in plain words."
                : "Open a species and study the print, the trail and the lookalikes."}
            </p>
          </button>
        </li>
        {!beginner && onMeasure ? (
          <li>
            <button type="button" className="action-card card-3d" onClick={onMeasure}>
              <h3>Measure a print</h3>
              <p>Line up a coin or card in your photo and get a width range in centimetres.</p>
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}

function HomeProgress({ levelId, label }: { levelId: LevelId; label: string }) {
  const summary = progressForLevel(loadProgress(), levelId);
  if (!summary) return null;
  return (
    <p className="progress-line" data-testid="home-progress">
      {formatProgressLine(summary, label)}
    </p>
  );
}
