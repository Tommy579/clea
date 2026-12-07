import { useEffect, useRef, useState } from "react";
import type { CleaExpression, DialogueChoice, DialogueScript } from "./types";

/**
 * Fenetre de dialogue avec Cléa.
 *
 * Affiche le portrait expressif (SVG anime), la replique et les choix.
 * Chaque choix applique ses deltas de jauges et son expression.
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

/** Portrait SVG expressif de Cléa (2D, pour le dialogue). */
function CleaPortrait({ expression }: { expression: CleaExpression }) {
  const eyeRy = {
    neutre: 5,
    sourire: 4.2,
    rire: 1.6,
    reveuse: 3.4,
    amoureuse: 2.8,
    boudeuse: 3,
    surprise: 6.6,
  }[expression];

  const mouthPath = {
    neutre: "M 46 74 Q 60 78 74 74",
    sourire: "M 44 72 Q 60 84 76 72",
    rire: "M 42 70 Q 60 92 78 70",
    reveuse: "M 48 74 Q 60 79 72 74",
    amoureuse: "M 44 72 Q 60 86 76 72",
    boudeuse: "M 46 78 Q 60 70 74 78",
    surprise: "M 54 74 Q 60 84 66 74 Q 60 70 54 74",
  }[expression];

  const browY = {
    neutre: 44,
    sourire: 43,
    rire: 41,
    reveuse: 42,
    amoureuse: 42,
    boudeuse: 46,
    surprise: 39,
  }[expression];

  const blushOpacity = {
    neutre: 0.1,
    sourire: 0.25,
    rire: 0.4,
    reveuse: 0.3,
    amoureuse: 0.75,
    boudeuse: 0.3,
    surprise: 0.15,
  }[expression];

  return (
    <svg viewBox="0 0 120 120" className="dn-portrait" aria-label={`Cléa, ${EXPRESSION_LABEL[expression]}`}>
      <defs>
        <radialGradient id="dn-face" cx="50%" cy="42%">
          <stop offset="0%" stopColor="#f8d4b8" />
          <stop offset="100%" stopColor="#e8b898" />
        </radialGradient>
        <linearGradient id="dn-hair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5a3a28" />
          <stop offset="100%" stopColor="#3a2418" />
        </linearGradient>
      </defs>

      {/* Cheveux arriere */}
      <ellipse cx="60" cy="62" rx="42" ry="46" fill="url(#dn-hair)" />
      {/* Visage */}
      <ellipse cx="60" cy="60" rx="32" ry="36" fill="url(#dn-face)" />
      {/* Frange */}
      <path d="M 28 44 Q 60 18 92 44 Q 88 30 60 26 Q 32 30 28 44 Z" fill="url(#dn-hair)" />
      {/* Mechons */}
      <path d="M 28 44 Q 24 70 30 92 Q 34 70 34 48 Z" fill="url(#dn-hair)" />
      <path d="M 92 44 Q 96 70 90 92 Q 86 70 86 48 Z" fill="url(#dn-hair)" />

      {/* Sourcils */}
      <path
        d={`M 42 ${browY} Q 48 ${browY - 3} 54 ${browY}`}
        stroke="#4a2f22"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d={`M 66 ${browY} Q 72 ${browY - 3} 78 ${browY}`}
        stroke="#4a2f22"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />

      {/* Yeux */}
      <ellipse cx="48" cy="56" rx="6" ry={eyeRy} fill="#fbfbf8" />
      <ellipse cx="72" cy="56" rx="6" ry={eyeRy} fill="#fbfbf8" />
      <circle cx="48" cy="56" r={expression === "amoureuse" ? 3.4 : 2.8} fill="#2a1f18" />
      <circle cx="72" cy="56" r={expression === "amoureuse" ? 3.4 : 2.8} fill="#2a1f18" />
      <circle cx="49.2" cy="54.8" r="1" fill="#ffffff" />
      <circle cx="73.2" cy="54.8" r="1" fill="#ffffff" />

      {/* Joues */}
      <ellipse cx="38" cy="68" rx="7" ry="4.5" fill="#e88a8a" opacity={blushOpacity} />
      <ellipse cx="82" cy="68" rx="7" ry="4.5" fill="#e88a8a" opacity={blushOpacity} />

      {/* Nez */}
      <path d="M 60 60 Q 62 66 59 67" stroke="#d8a888" strokeWidth="1.5" fill="none" strokeLinecap="round" />

      {/* Bouche */}
      <path d={mouthPath} stroke="#b04a52" strokeWidth="2.4" fill="none" strokeLinecap="round" />

      {/* Fleur de jasmin */}
      <g transform="translate(88, 40)">
        {[0, 72, 144, 216, 288].map((a) => (
          <ellipse
            key={a}
            cx="0"
            cy="-4"
            rx="2.6"
            ry="4"
            fill="#fbf6e8"
            transform={`rotate(${a})`}
          />
        ))}
        <circle r="2" fill="#e8c84a" />
      </g>
    </svg>
  );
}

export function DialoguePanel({
  script,
  expression,
  onChoice,
  onClose,
}: {
  script: DialogueScript;
  expression: CleaExpression;
  onChoice: (choice: DialogueChoice) => void;
  onClose: () => void;
}) {
  /**
   * Noeud courant. `choice.next` peut designer un autre noeud du meme script
   * (embranchement interne) : on avance alors dans `script.nodes` au lieu de
   * fermer le dialogue. Un `next` inconnu est resolu par le parent (beat ou
   * POI) ; s'il ne resout rien, le parent ferme le panneau.
   */
  const [nodeIndex, setNodeIndex] = useState(0);
  const node = script.nodes[nodeIndex] ?? script.nodes[0];

  const [typed, setTyped] = useState("");
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  // Retour au premier noeud quand on change de script.
  useEffect(() => {
    setNodeIndex(0);
  }, [script.poiId, script.title]);

  // Effet machine a ecrire.
  useEffect(() => {
    setTyped("");
    setDone(false);
    const text = node.clea;
    let i = 0;
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      i += 2;
      if (i >= text.length) {
        setTyped(text);
        setDone(true);
        if (timerRef.current !== null) window.clearInterval(timerRef.current);
        timerRef.current = null;
      } else {
        setTyped(text.slice(0, i));
      }
    }, 22);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, [node.clea, nodeIndex, script.poiId]);

  const skip = () => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setTyped(node.clea);
    setDone(true);
  };

  /**
   * Applique un choix : si `choice.next` pointe vers un noeud du script, on
   * enchaine dessus ; sinon on delegue au parent (qui gere les beats, les
   * activites et la fermeture).
   */
  const pick = (choice: DialogueChoice) => {
    if (choice.next) {
      const target = script.nodes.findIndex((n) => n.id === choice.next);
      if (target >= 0) {
        setNodeIndex(target);
        return;
      }
    }
    onChoice(choice);
  };

  // Raccourcis 1..9 pour les choix (les numeros sont affiches dans les boutons).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!done) return;
      const n = Number.parseInt(e.key, 10);
      if (!Number.isFinite(n) || n < 1 || n > node.choices.length) return;
      e.preventDefault();
      e.stopPropagation();
      pick(node.choices[n - 1]);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, node.choices, onChoice, nodeIndex]);

  return (
    <div className="dn-dialogue" role="dialog" aria-label={`Dialogue — ${script.title}`}>
      <div className="dn-dialogue__panel">
        <div className="dn-dialogue__portrait">
          <CleaPortrait expression={expression} />
          <span className="dn-dialogue__mood">{EXPRESSION_LABEL[expression]}</span>
        </div>

        <div className="dn-dialogue__content">
          <header className="dn-dialogue__head">
            <div>
              <strong>Cléa</strong>
              <span className="dn-dialogue__title">{script.title}</span>
            </div>
            <button type="button" className="dn-btn dn-btn--close" onClick={onClose} aria-label="Fermer">
              ✕
            </button>
          </header>

          <p className="dn-dialogue__line" onClick={skip}>
            {typed}
            {!done && <span className="dn-caret">▌</span>}
          </p>

          <div className="dn-dialogue__choices" data-ready={done ? "true" : "false"}>
            {node.choices.map((choice, i) => (
              <button
                key={`${node.id}-${i}`}
                type="button"
                className="dn-choice"
                data-branch={choice.next ? "true" : "false"}
                data-activity={choice.activity ? "true" : "false"}
                disabled={!done}
                onClick={() => pick(choice)}
              >
                <span className="dn-choice__index">{i + 1}</span>
                <span>{choice.label}</span>
                {choice.activity && (
                  <span className="dn-choice__badge" aria-hidden="true">
                    ✦
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
