import { useEffect, useMemo, useState } from "react";
import {
  ACTIVITIES,
  BINOCULAR_VIEWS,
  GIFT_OPTIONS,
  ICE_CREAM_FLAVORS,
  MENU_ITEMS,
  PHOTO_POSES,
  POINTU_OPTIONS,
  QUIZ_QUESTIONS,
  TOAST_LINES,
  type MenuItem,
} from "./story";
import type { ActivityId, ActivityOutcome, CleaExpression, GameState } from "./types";

/**
 * Panneau d'activité interactive (mini-jeu).
 *
 * Un seul composant, six moteurs : carte du restaurant, glacier, quiz de
 * complicité, cadeau, jumelles, trinquer, photo polaroid et tour en pointu.
 * Chaque mini-jeu produit un `ActivityOutcome` que `DateNicePage` applique
 * au store (jauges, drapeaux, photos, horloge).
 *
 * Les données viennent de `story.ts` (`MENU_ITEMS`, `QUIZ_QUESTIONS`,
 * `GIFT_OPTIONS`, `BINOCULAR_VIEWS`, `TOAST_LINES`, `ICE_CREAM_FLAVORS`) :
 * elles étaient jusqu'ici déclarées mais jamais lues.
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

/* ------------------------------------------------------------------ */
/*  Portrait compact (réutilise le style du dialogue)                  */
/* ------------------------------------------------------------------ */

function MiniPortrait({ expression }: { expression: CleaExpression }) {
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
    <svg viewBox="0 0 120 120" className="dn-activity__portrait" aria-label={`Cléa, ${EXPRESSION_LABEL[expression]}`}>
      <defs>
        <radialGradient id="dn-act-face" cx="50%" cy="42%">
          <stop offset="0%" stopColor="#f8d4b8" />
          <stop offset="100%" stopColor="#e8b898" />
        </radialGradient>
        <linearGradient id="dn-act-hair" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5a3a28" />
          <stop offset="100%" stopColor="#3a2418" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="62" rx="42" ry="46" fill="url(#dn-act-hair)" />
      <ellipse cx="60" cy="60" rx="32" ry="36" fill="url(#dn-act-face)" />
      <path d="M 28 44 Q 60 18 92 44 Q 88 30 60 26 Q 32 30 28 44 Z" fill="url(#dn-act-hair)" />
      <ellipse cx="48" cy="56" rx="6" ry={eyeRy} fill="#fbfbf8" />
      <ellipse cx="72" cy="56" rx="6" ry={eyeRy} fill="#fbfbf8" />
      <circle cx="48" cy="56" r="2.8" fill="#2a1f18" />
      <circle cx="72" cy="56" r="2.8" fill="#2a1f18" />
      <ellipse cx="38" cy="68" rx="7" ry="4.5" fill="#e88a8a" opacity={blushOpacity} />
      <ellipse cx="82" cy="68" rx="7" ry="4.5" fill="#e88a8a" opacity={blushOpacity} />
      <path d={mouthPath} stroke="#b04a52" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Barre de progression du mini-jeu                                   */
/* ------------------------------------------------------------------ */

function StepDots({ total, current }: { total: number; current: number }) {
  return (
    <div className="dn-activity__steps" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} data-state={i < current ? "done" : i === current ? "active" : "idle"} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Panneau                                                            */
/* ------------------------------------------------------------------ */

export function ActivityPanel({
  activity,
  state,
  onFinish,
  onClose,
}: {
  activity: ActivityId;
  state: GameState;
  onFinish: (outcome: ActivityOutcome) => void;
  onClose: () => void;
}) {
  const def = ACTIVITIES[activity];

  /* --- Etat commun ------------------------------------------------- */
  const [expression, setExpression] = useState<CleaExpression>("sourire");
  const [reaction, setReaction] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Remise a zero quand on change d'activite.
  useEffect(() => {
    setExpression("sourire");
    setReaction(null);
    setDone(false);
  }, [activity]);

  const finish = (outcome: ActivityOutcome) => {
    setReaction(outcome.reply);
    setExpression(outcome.expression ?? "sourire");
    setDone(true);
    onFinish(outcome);
  };

  return (
    <div className="dn-modal dn-activity" role="dialog" aria-label={def.title}>
      <div className="dn-modal__panel dn-activity__panel">
        <header className="dn-activity__head">
          <div className="dn-activity__who">
            <MiniPortrait expression={expression} />
            <div>
              <span className="dn-activity__kicker">{EXPRESSION_LABEL[expression]}</span>
              <h2>{def.title}</h2>
            </div>
          </div>
          <button type="button" className="dn-btn dn-btn--close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <p className="dn-activity__intro">{def.intro}</p>

        {reaction && (
          <div className="dn-activity__reaction" data-done={done ? "true" : "false"}>
            <span className="dn-activity__reaction-tag">Cléa</span>
            <p>{reaction}</p>
          </div>
        )}

        {!done && (
          <>
            {def.kind === "menu" && (
              <MenuGame budget={state.budget} onFinish={finish} />
            )}
            {def.kind === "quiz" && <QuizGame onFinish={finish} />}
            {def.kind === "toast" && <ToastGame onFinish={finish} />}
            {def.kind === "photo" && <PhotoGame onFinish={finish} />}
            {def.kind === "choice" && (
              <ChoiceGame activity={activity} onFinish={finish} />
            )}
          </>
        )}

        {done && (
          <footer className="dn-activity__actions">
            <button type="button" className="dn-btn dn-btn--primary" onClick={onClose}>
              Continuer la journée
            </button>
          </footer>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Carte du restaurant — MENU_ITEMS                                   */
/* ------------------------------------------------------------------ */

function MenuGame({
  budget,
  onFinish,
}: {
  budget: number;
  onFinish: (o: ActivityOutcome) => void;
}) {
  const [picked, setPicked] = useState<MenuItem[]>([]);
  const total = picked.reduce((sum, item) => sum + item.price, 0);
  const affordable = total <= budget;

  const toggle = (item: MenuItem) => {
    setPicked((prev) =>
      prev.includes(item) ? prev.filter((p) => p !== item) : [...prev, item]
    );
  };

  const validate = () => {
    if (picked.length === 0) return;
    const sum = (key: keyof MenuItem) =>
      picked.reduce((acc, item) => acc + (Number(item[key]) || 0), 0);

    const names = picked.map((p) => p.name).join(", ");
    const romance = sum("romance");
    const complicity = sum("complicity");
    const affinity = sum("affinity");

    const comment =
      picked.length >= 4
        ? "« Tu as commandé pour un régiment. J'aime bien les gens qui n'ont pas peur du trop. »"
        : picked.length === 1
          ? "« Un seul plat ? Tu es sûr ? » Elle hausse un sourcil, puis commande la même chose que toi."
          : "« Bon choix. Enfin… on verra. » Elle referme la carte en souriant.";

    onFinish({
      reply: `Vous avez commandé : ${names}. ${comment}`,
      expression: romance >= 6 ? "amoureuse" : complicity >= 6 ? "rire" : "sourire",
      affinity: affinity + picked.length,
      romance,
      complicity,
      hunger: sum("hunger"),
      energy: sum("energy"),
      budget: -total,
      minutes: 45,
      flags: { "carte-resto-jouee": true },
    });
  };

  return (
    <div className="dn-activity__body">
      <div className="dn-menu">
        {MENU_ITEMS.map((item) => {
          const active = picked.includes(item);
          return (
            <button
              key={item.name}
              type="button"
              className="dn-menu__item"
              data-active={active ? "true" : "false"}
              onClick={() => toggle(item)}
            >
              <span className="dn-menu__line">
                <strong>{item.name}</strong>
                <span className="dn-menu__price">{item.price} €</span>
              </span>
              <span className="dn-menu__note">{item.note}</span>
            </button>
          );
        })}
      </div>

      <footer className="dn-activity__footer">
        <span className="dn-activity__total" data-over={affordable ? "false" : "true"}>
          {picked.length} plat{picked.length > 1 ? "s" : ""} · {total} €
          {!affordable && " — hors budget"}
        </span>
        <button
          type="button"
          className="dn-btn dn-btn--primary"
          disabled={picked.length === 0 || !affordable}
          onClick={validate}
        >
          Commander
        </button>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Quiz de complicité — QUIZ_QUESTIONS                                */
/* ------------------------------------------------------------------ */

function QuizGame({ onFinish }: { onFinish: (o: ActivityOutcome) => void }) {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [answered, setAnswered] = useState<number | null>(null);

  const question = QUIZ_QUESTIONS[index];
  const isLast = index >= QUIZ_QUESTIONS.length - 1;

  const answer = (choice: number) => {
    if (answered !== null) return;
    const correct = choice === question.correct;
    setAnswered(choice);
    setFeedback(correct ? question.success : question.fail);
    if (correct) setScore((s) => s + 1);
  };

  const next = () => {
    if (!isLast) {
      setIndex((i) => i + 1);
      setAnswered(null);
      setFeedback(null);
      return;
    }
    const finalScore = score;
    const reply =
      finalScore === QUIZ_QUESTIONS.length
        ? "« Trois sur trois. Tu m'écoutes vraiment. C'est dangereux, les gens qui écoutent. »"
        : finalScore >= 2
          ? "« Deux sur trois. Pas mal. Tu as triché, avoue. »"
          : finalScore === 1
            ? "« Un sur trois… On repassera. Mais tu as essayé, c'est mignon. »"
            : "« Zéro. Zéro ! Je ne sais pas si je dois rire ou pleurer. »";
    onFinish({
      reply,
      expression: finalScore >= 2 ? "rire" : "sourire",
      affinity: finalScore * 3,
      complicity: finalScore * 4 + 2,
      romance: finalScore === QUIZ_QUESTIONS.length ? 4 : 0,
      minutes: 20,
      quizScore: finalScore,
      flags: { "quiz-complicite-fait": true },
    });
  };

  return (
    <div className="dn-activity__body">
      <StepDots total={QUIZ_QUESTIONS.length} current={index} />

      <div className="dn-quiz">
        <p className="dn-quiz__question">{question.question}</p>
        <div className="dn-quiz__options">
          {question.options.map((opt, i) => {
            const state_ =
              answered === null
                ? "idle"
                : i === question.correct
                  ? "correct"
                  : i === answered
                    ? "wrong"
                    : "idle";
            return (
              <button
                key={opt}
                type="button"
                className="dn-quiz__option"
                data-state={state_}
                disabled={answered !== null}
                onClick={() => answer(i)}
              >
                <span className="dn-quiz__index">{String.fromCharCode(65 + i)}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {feedback && <p className="dn-quiz__feedback">{feedback}</p>}
      </div>

      <footer className="dn-activity__footer">
        <span className="dn-activity__total">
          {score}/{QUIZ_QUESTIONS.length} bonnes réponses
        </span>
        <button
          type="button"
          className="dn-btn dn-btn--primary"
          disabled={answered === null}
          onClick={next}
        >
          {isLast ? "Terminer le quiz" : "Question suivante"}
        </button>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Trinquer — TOAST_LINES                                             */
/* ------------------------------------------------------------------ */

function ToastGame({ onFinish }: { onFinish: (o: ActivityOutcome) => void }) {
  const [selected, setSelected] = useState<number | null>(null);

  const validate = () => {
    if (selected === null) return;
    const line = TOAST_LINES[selected];
    onFinish({
      reply: `Les verres se touchent. ${line}`,
      expression: selected === TOAST_LINES.length - 1 ? "amoureuse" : "rire",
      affinity: 3 + selected,
      complicity: 4,
      romance: selected === TOAST_LINES.length - 1 ? 6 : 2,
      hunger: 6,
      budget: -8,
      minutes: 15,
      flags: { "trinque-fait": true },
    });
  };

  return (
    <div className="dn-activity__body">
      <div className="dn-toastgame">
        {TOAST_LINES.map((line, i) => (
          <button
            key={i}
            type="button"
            className="dn-toastgame__line"
            data-active={selected === i ? "true" : "false"}
            onClick={() => setSelected(i)}
          >
            <span className="dn-toastgame__glass" aria-hidden="true">
              🥂
            </span>
            <span>{line}</span>
          </button>
        ))}
      </div>

      <footer className="dn-activity__footer">
        <span className="dn-activity__total">
          {selected === null ? "Choisis ton toast" : "Le verre est levé"}
        </span>
        <button
          type="button"
          className="dn-btn dn-btn--primary"
          disabled={selected === null}
          onClick={validate}
        >
          Trinquer
        </button>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Photo polaroid — PHOTO_POSES                                       */
/* ------------------------------------------------------------------ */

function PhotoGame({ onFinish }: { onFinish: (o: ActivityOutcome) => void }) {
  const [selected, setSelected] = useState<number | null>(null);

  const validate = () => {
    if (selected === null) return;
    const pose = PHOTO_POSES[selected];
    onFinish({
      reply: `Le flash claque. « ${pose.caption} » — Cléa secoue la photo, puis la glisse dans ta poche.`,
      expression: pose.expression,
      affinity: pose.affinity ?? 2,
      romance: pose.romance,
      complicity: pose.complicity,
      souvenirs: 1,
      minutes: 8,
      photo: { title: pose.name, caption: pose.caption },
      flags: { "photo-pose-faite": true },
    });
  };

  return (
    <div className="dn-activity__body">
      <div className="dn-photo">
        {PHOTO_POSES.map((pose, i) => (
          <button
            key={pose.name}
            type="button"
            className="dn-photo__pose"
            data-active={selected === i ? "true" : "false"}
            onClick={() => setSelected(i)}
          >
            <span className="dn-photo__frame" aria-hidden="true">
              <span className="dn-photo__sun" />
              <span className="dn-photo__sea" />
            </span>
            <span className="dn-photo__body">
              <strong>{pose.name}</strong>
              <span>{pose.detail}</span>
            </span>
          </button>
        ))}
      </div>

      <footer className="dn-activity__footer">
        <span className="dn-activity__total">
          {selected === null ? "Choisis ton cadrage" : "Prêt à déclencher"}
        </span>
        <button
          type="button"
          className="dn-btn dn-btn--primary"
          disabled={selected === null}
          onClick={validate}
        >
          Prendre la photo
        </button>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Choix simples : glacier / cadeau / jumelles / pointu               */
/* ------------------------------------------------------------------ */

interface ChoiceEntry {
  name: string;
  detail: string;
  reaction: string;
  expression: CleaExpression;
  affinity?: number;
  romance?: number;
  complicity?: number;
  energy?: number;
  price?: number;
  souvenir?: boolean;
}

function choiceEntries(activity: ActivityId): ChoiceEntry[] {
  switch (activity) {
    case "glacier":
      return ICE_CREAM_FLAVORS.map((f) => ({
        name: f.name,
        detail: "Deux boules, cornet, à partager sur les marches.",
        reaction: f.reaction,
        expression: f.expression,
        affinity: f.affinity,
        romance: f.romance,
        complicity: f.complicity,
        price: 5,
      }));
    case "cadeau":
      return GIFT_OPTIONS.map((g) => ({
        name: g.name,
        detail: `${g.price} € — chaque objet dit quelque chose de toi.`,
        reaction: g.reaction,
        expression: g.expression,
        affinity: g.affinity,
        romance: g.romance,
        complicity: g.complicity,
        price: g.price,
        souvenir: g.souvenir,
      }));
    case "jumelles":
      return BINOCULAR_VIEWS.map((v) => ({
        name: v.name,
        detail: "Tourne la molette, ajuste la netteté.",
        reaction: v.text,
        expression: v.romance ? "amoureuse" : "rire",
        romance: v.romance,
        complicity: v.complicity,
        price: 1,
      }));
    case "pointu":
      return POINTU_OPTIONS.map((p) => ({
        name: p.name,
        detail: p.detail,
        reaction: p.reaction,
        expression: p.expression,
        affinity: p.affinity,
        romance: p.romance,
        complicity: p.complicity,
        energy: p.energy,
      }));
    default:
      return [];
  }
}

function ChoiceGame({
  activity,
  onFinish,
}: {
  activity: ActivityId;
  onFinish: (o: ActivityOutcome) => void;
}) {
  const entries = useMemo(() => choiceEntries(activity), [activity]);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => setSelected(null), [activity]);

  const validate = () => {
    if (selected === null) return;
    const e = entries[selected];
    const isGift = activity === "cadeau";
    const isBinocular = activity === "jumelles";

    onFinish({
      reply: e.reaction,
      expression: e.expression,
      affinity: e.affinity,
      romance: e.romance,
      complicity: e.complicity,
      energy: e.energy,
      hunger: activity === "glacier" ? 10 : undefined,
      budget: e.price ? -e.price : undefined,
      souvenirs: e.souvenir ? 1 : undefined,
      minutes: ACTIVITIES[activity].minutes,
      flags: {
        [`${activity}-fait`]: true,
        ...(isGift ? { "cadeau-offert": true } : {}),
        ...(isBinocular ? { "jumelles-utilisees": true } : {}),
      },
      photo:
        activity === "glacier"
          ? { title: "Fenocchio — Place Rossetti", caption: `Deux boules : ${e.name}.` }
          : undefined,
    });
  };

  if (entries.length === 0) {
    return (
      <div className="dn-activity__body">
        <p className="dn-activity__empty">Rien à choisir ici.</p>
      </div>
    );
  }

  return (
    <div className="dn-activity__body">
      {activity === "jumelles" && (
        <div className="dn-binocular" aria-hidden="true">
          <span className="dn-binocular__lens" />
          <span className="dn-binocular__lens" />
          <span className="dn-binocular__bridge" />
        </div>
      )}

      <div className="dn-choicegame">
        {entries.map((e, i) => (
          <button
            key={e.name}
            type="button"
            className="dn-choicegame__option"
            data-active={selected === i ? "true" : "false"}
            onClick={() => setSelected(i)}
          >
            <span className="dn-choicegame__index">{i + 1}</span>
            <span className="dn-choicegame__body">
              <strong>{e.name}</strong>
              <span className="dn-choicegame__detail">{e.detail}</span>
            </span>
          </button>
        ))}
      </div>

      <footer className="dn-activity__footer">
        <span className="dn-activity__total">
          {selected === null ? "À toi de choisir" : entries[selected].name}
        </span>
        <button
          type="button"
          className="dn-btn dn-btn--primary"
          disabled={selected === null}
          onClick={validate}
        >
          Valider
        </button>
      </footer>
    </div>
  );
}
