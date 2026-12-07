import { formatClock } from "./data";
import {
  BRANCH_BY_ID,
  DINNER_BY_ID,
  ENDING_BY_ID,
  LUNCH_BY_ID,
  MORNING_BY_ID,
} from "./story";
import { menuCards, recapFallback } from "./storyboard";
import type { GameState } from "./types";

/**
 * Écran de dénouement : la fin obtenue, le récapitulatif de la journée
 * (repas, balade, photos) et les jauges finales.
 *
 * Les actes non joués ne s'affichent plus « — » : `recapFallback` fournit
 * une phrase qui raconte le moment manqué, et le drapeau `doneFlag` du beat
 * permet de distinguer « pas joué » de « joué mais sans donnée ».
 */

/** Ligne de récapitulatif : valeur réelle, ou repli narratif. */
function RecapLine({
  label,
  value,
  beatId,
  done,
}: {
  label: string;
  value: string | null;
  beatId: string;
  done: boolean;
}) {
  const missing = !value;
  return (
    <li data-missing={missing ? "true" : "false"}>
      <span>{label}</span>
      <strong>{missing ? recapFallback(beatId) : value}</strong>
      {missing && !done && <span className="dn-ending__skipped">non joué</span>}
    </li>
  );
}

export function EndingPanel({
  state,
  onRestart,
  onClose,
}: {
  state: GameState;
  onRestart: () => void;
  onClose: () => void;
}) {
  const ending = state.ending ? ENDING_BY_ID[state.ending] : null;
  const cards = menuCards(state);
  const morningName = state.morningSpot ? MORNING_BY_ID[state.morningSpot].name : null;
  const branchName = state.branch ? BRANCH_BY_ID[state.branch].name : null;
  const lunchName = state.lunch ? LUNCH_BY_ID[state.lunch].name : null;
  const dinnerName = state.dinner ? DINNER_BY_ID[state.dinner].name : null;

  return (
    <div className="dn-modal dn-ending" role="dialog" aria-label="Dénouement">
      <div className="dn-modal__panel dn-ending__panel">
        <header className="dn-ending__head">
          <span className="dn-ending__kicker">23:00 · Fin de la journée</span>
          <h2>{ending?.title ?? "La journée s'achève"}</h2>
          <p className="dn-ending__place">{ending?.place ?? "Nice"}</p>
        </header>

        <p className="dn-ending__text">
          {ending?.text ??
            "La ville éteint ses vitrines une à une. Cléa marche à côté de toi sans rien dire, et ce silence-là ressemble à quelque chose."}
        </p>

        <div className="dn-ending__stats">
          <span>♥ Affinité {Math.round(state.affinity)}</span>
          <span>✿ Romantisme {Math.round(state.romance)}</span>
          <span>✦ Complicité {Math.round(state.complicity)}</span>
          <span>📷 {state.photos.length} photos</span>
          <span>💶 {state.budget} € restants</span>
          {state.quizScore > 0 && <span>🧠 Quiz {state.quizScore}/3</span>}
        </div>

        <div className="dn-ending__recap">
          <div>
            <h3>Le fil de la journée</h3>
            <ul>
              <RecapLine
                label="Petit-déjeuner"
                value={morningName}
                beatId="beat-morning"
                done={Boolean(state.flags["beat-morning"])}
              />
              <RecapLine
                label="Balade matinale"
                value={branchName}
                beatId="beat-branch"
                done={Boolean(state.flags["beat-branch"])}
              />
              <RecapLine
                label="Déjeuner"
                value={lunchName}
                beatId="beat-lunch"
                done={Boolean(state.flags["beat-lunch"])}
              />
              <RecapLine
                label="Glace"
                value={state.flags["glacier-fenocchio"] ? "Fenocchio, Place Rossetti" : null}
                beatId="beat-glacier"
                done={Boolean(state.flags["beat-glacier"])}
              />
              <RecapLine
                label="Golden hour"
                value={
                  state.flags["coucher-rauba"]
                    ? "Rauba-Capèu, face au large"
                    : state.flags["coucher-chateau"]
                      ? "Belvédère du Château"
                      : state.flags["coucher-promenade"]
                        ? "Promenade des Anglais"
                        : null
                }
                beatId="beat-golden"
                done={Boolean(state.flags["beat-golden"])}
              />
              <RecapLine
                label="Dîner"
                value={dinnerName}
                beatId="beat-dinner"
                done={Boolean(state.flags["beat-dinner"])}
              />
              <li>
                <span>Heure de fin</span>
                <strong>{formatClock(state.clockMinutes)}</strong>
              </li>
            </ul>
          </div>
          <div>
            <h3>Ce qu'on rapporte</h3>
            {cards.length === 0 ? (
              <p className="dn-album__empty">Aucune carte de menu.</p>
            ) : (
              <ul>
                {cards.map((c) => (
                  <li key={c.id}>
                    <span>{c.place}</span>
                    <strong>{c.title}</strong>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <footer className="dn-ending__actions">
          <button type="button" className="dn-btn dn-btn--primary" onClick={onRestart}>
            Rejouer une autre journée
          </button>
          <button type="button" className="dn-btn" onClick={onClose}>
            Rester encore un peu
          </button>
        </footer>
      </div>
    </div>
  );
}
