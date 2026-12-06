import { formatClock } from "./data";
import { menuCards } from "./storyboard";
import type { GameState } from "./types";

/**
 * Album souvenir : polaroids pris pendant la journée + cartes de menus
 * collectionnées selon les repas choisis.
 */

export function AlbumPanel({
  state,
  onClose,
}: {
  state: GameState;
  onClose: () => void;
}) {
  const cards = menuCards(state);

  return (
    <div className="dn-modal" role="dialog" aria-label="Album souvenir">
      <div className="dn-modal__panel dn-album">
        <header className="dn-album__head">
          <div>
            <h2>Album souvenir</h2>
            <p className="dn-modal__sub">
              {state.photos.length} photo{state.photos.length > 1 ? "s" : ""} ·{" "}
              {cards.length} carte{cards.length > 1 ? "s" : ""} de menu
            </p>
          </div>
          <button type="button" className="dn-btn dn-btn--close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <section className="dn-album__section">
          <h3>Polaroids</h3>
          {state.photos.length === 0 ? (
            <p className="dn-album__empty">
              Aucune photo pour l'instant. Les moments clés de la journée en laissent
              automatiquement.
            </p>
          ) : (
            <div className="dn-album__grid">
              {state.photos.map((p) => (
                <figure
                  key={p.id}
                  className="dn-polaroid"
                  style={{ ["--dn-hue" as string]: `${p.hue}` }}
                >
                  <div className="dn-polaroid__frame">
                    <div className="dn-polaroid__image" aria-hidden="true">
                      <span className="dn-polaroid__sun" />
                      <span className="dn-polaroid__sea" />
                    </div>
                    <figcaption>
                      <strong>{p.title}</strong>
                      <span className="dn-polaroid__clock">{formatClock(p.clock)}</span>
                      <span className="dn-polaroid__caption">{p.caption}</span>
                    </figcaption>
                  </div>
                </figure>
              ))}
            </div>
          )}
        </section>

        <section className="dn-album__section">
          <h3>Cartes de menus</h3>
          {cards.length === 0 ? (
            <p className="dn-album__empty">
              Les cartes s'ajoutent au fil des repas : déjeuner, glacier, dîner.
            </p>
          ) : (
            <div className="dn-album__cards">
              {cards.map((c) => (
                <article key={c.id} className="dn-menucard">
                  <header>
                    <strong>{c.title}</strong>
                    <span>{c.place}</span>
                  </header>
                  <ul>
                    {c.lines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
