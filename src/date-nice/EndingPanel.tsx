import { formatClock } from "./data";
import { ENDING_BY_ID } from "./story";
import { menuCards } from "./storyboard";
import type { GameState } from "./types";

/**
 * Écran de dénouement : la fin obtenue, le récapitulatif de la journée
 * (repas, balade, photos) et les jauges finales.
 */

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
        </div>

        <div className="dn-ending__recap">
          <div>
            <h3>Le fil de la journée</h3>
            <ul>
              <li>
                <span>Petit-déjeuner</span>
                <strong>{state.morningSpot ?? "—"}</strong>
              </li>
              <li>
                <span>Balade matinale</span>
                <strong>{state.branch ? `Branche ${state.branch}` : "—"}</strong>
              </li>
              <li>
                <span>Déjeuner</span>
                <strong>{state.lunch ?? "—"}</strong>
              </li>
              <li>
                <span>Dîner</span>
                <strong>{state.dinner ?? "—"}</strong>
              </li>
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
