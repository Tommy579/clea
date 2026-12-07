import { useEffect, useState } from "react";
import type { Beat, BeatOption } from "./storyboard";
import type { CleaExpression } from "./types";

/**
 * Panneau de décision d'acte.
 *
 * Affiche le beat en cours (petit-déjeuner, balade, déjeuner, glacier,
 * golden hour, dîner) et laisse le joueur trancher. Chaque option annonce
 * sa durée et ses conséquences avant validation.
 */

const EXPRESSION_LABEL: Record<CleaExpression, string> = {
  neutre: "attentive",
  sourire: "souriante",
  rire: "rieuse",
  reveuse: "rêveuse",
  amoureuse: "amoureuse",
  boudeuse: "boudeuse",
  surprise: "surprise",
};

function deltaChips(option: BeatOption): Array<{ label: string; tone: string }> {
  const d = option.deltas;
  const chips: Array<{ label: string; tone: string }> = [];
  const push = (v: number | undefined, label: string, tone: string) => {
    if (!v) return;
    chips.push({ label: `${v > 0 ? "+" : ""}${v} ${label}`, tone });
  };
  push(d.affinity, "affinité", "dn-chip--heart");
  push(d.romance, "romance", "dn-chip--rose");
  push(d.complicity, "complicité", "dn-chip--cyan");
  push(d.energy, "énergie", "dn-chip--green");
  push(d.hunger, "satiété", "dn-chip--amber");
  if (d.budget) chips.push({ label: `${d.budget} €`, tone: "dn-chip--gold" });
  return chips;
}

export function StoryPanel({
  beat,
  clockLabel,
  onChoose,
  onClose,
}: {
  beat: Beat;
  clockLabel: string;
  onChoose: (option: BeatOption) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const option = beat.options.find((o) => o.id === selected) ?? null;

  useEffect(() => {
    setSelected(null);
  }, [beat.id]);

  return (
    <div className="dn-modal" role="dialog" aria-label={beat.title}>
      <div className="dn-modal__panel dn-story">
        <header className="dn-story__head">
          <div>
            <span className="dn-story__clock">{clockLabel}</span>
            <h2>{beat.title}</h2>
          </div>
          <button type="button" className="dn-btn dn-btn--close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <p className="dn-story__prompt">{beat.prompt}</p>

        <div className="dn-story__options">
          {beat.options.map((o, i) => {
            const active = o.id === selected;
            return (
              <button
                key={o.id}
                type="button"
                className="dn-story__option"
                data-active={active ? "true" : "false"}
                onClick={() => setSelected(active ? null : o.id)}
              >
                <span className="dn-story__index">{i + 1}</span>
                <span className="dn-story__body">
                  <strong>{o.label}</strong>
                  <span className="dn-story__detail">{o.detail}</span>
                  <span className="dn-story__meta">
                    <span className="dn-chip dn-chip--time">⏱ {o.minutes} min</span>
                    {deltaChips(o).map((c) => (
                      <span key={c.label} className={`dn-chip ${c.tone}`}>
                        {c.label}
                      </span>
                    ))}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {option && (
          <div className="dn-story__preview">
            <span className="dn-story__mood">Cléa, {EXPRESSION_LABEL[option.expression]}</span>
            <p>« {option.reply} »</p>
          </div>
        )}

        <footer className="dn-story__actions">
          <button
            type="button"
            className="dn-btn dn-btn--primary"
            disabled={!option}
            onClick={() => option && onChoose(option)}
          >
            {option ? `Choisir — ${option.label}` : "Choisis une option"}
          </button>
        </footer>
      </div>
    </div>
  );
}
