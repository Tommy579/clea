/**
 * Storyboard modulaire : les 6 actes (09:00 → 23:00) sous forme de « beats »
 * de décision, calibrés pour 30-45 minutes de jeu chacun.
 *
 * Chaque beat est une donnée pure (aucun effet de bord) : le rendu et
 * l'application des conséquences sont faits par `StoryPanel` / `DateNicePage`.
 */

import { POIS } from "./data";
import {
  ACTS,
  BRANCHES,
  DINNER_BY_ID,
  DINNERS,
  ICE_CREAM_FLAVORS,
  LUNCH_BY_ID,
  LUNCHES,
  MORNING_SPOTS,
} from "./story";
import type {
  ActId,
  ActivityId,
  BranchId,
  CleaExpression,
  DinnerId,
  GameState,
  LunchId,
  MorningSpotId,
  Photo,
} from "./types";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type BeatKind =
  | "morning"
  | "branch"
  | "lunch"
  | "glacier"
  | "golden"
  | "dinner"
  | "ending";

export interface BeatDeltas {
  affinity?: number;
  romance?: number;
  complicity?: number;
  energy?: number;
  hunger?: number;
  budget?: number;
  souvenirs?: number;
}

export interface BeatOption {
  id: string;
  label: string;
  detail: string;
  /** Réplique de Cléa après le choix. */
  reply: string;
  expression: CleaExpression;
  /** Minutes consommées (30-45 min par beat). */
  minutes: number;
  deltas: BeatDeltas;
  flags?: Record<string, boolean>;
  setMorningSpot?: MorningSpotId;
  setBranch?: BranchId;
  setLunch?: LunchId;
  setDinner?: DinnerId;
  activity?: ActivityId;
  photo?: { title: string; caption: string };
}

export interface Beat {
  id: string;
  act: ActId;
  kind: BeatKind;
  title: string;
  prompt: string;
  /** Drapeau posé une fois le beat résolu. */
  doneFlag: string;
  options: BeatOption[];
}

const ACT_START: Record<ActId, number> = Object.fromEntries(
  ACTS.map((a) => [a.id, a.startMinutes])
) as Record<ActId, number>;

/* ------------------------------------------------------------------ */
/*  Acte I — petit-déjeuner (09:00 → 11:00)                            */
/* ------------------------------------------------------------------ */

const MORNING_BEAT: Beat = {
  id: "beat-morning",
  act: "acte1",
  kind: "morning",
  title: "Acte I — Le premier café",
  prompt:
    "09:00, quai Lunel. Les pointus cognent contre le ponton et la lumière est encore oblique. Où prend-on ce premier café, tous les deux ?",
  doneFlag: "beat-morning",
  options: MORNING_SPOTS.map((m) => ({
    id: m.id,
    label: m.name,
    detail: `${m.place} — ${m.pitch}`,
    reply: m.unlocks,
    expression: "sourire",
    minutes: m.minutes,
    deltas: {
      affinity: m.affinity * 2,
      romance: m.romance * 2,
      complicity: m.complicity * 2,
      energy: m.energy,
      hunger: m.hunger,
      budget: m.budget,
    },
    flags: m.flags,
    setMorningSpot: m.id,
  })),
};

/* ------------------------------------------------------------------ */
/*  Acte II — balade matinale (11:00 → 13:00)                          */
/* ------------------------------------------------------------------ */

const BRANCH_BEAT: Beat = {
  id: "beat-branch",
  act: "acte2",
  kind: "branch",
  title: "Acte II — La balade matinale",
  prompt:
    "11:00. La ville s'ouvre dans trois directions. Cléa te laisse choisir — mais elle a déjà un faible pour l'une d'elles.",
  doneFlag: "beat-branch",
  options: BRANCHES.map((b) => ({
    id: b.id,
    label: b.name,
    detail: `${b.place} — ${b.pitch}`,
    reply: b.souvenir
      ? `« ${b.souvenir}… je le garde. » Elle le range comme un trophée.`
      : "« Bon choix. On y va. »",
    expression: "rire",
    minutes: 40,
    deltas: { affinity: 10, complicity: 12, energy: -6, hunger: -8, souvenirs: 1 },
    flags: b.flags,
    setBranch: b.id,
    photo: { title: b.name, caption: b.pitch },
  })),
};

/* ------------------------------------------------------------------ */
/*  Acte III — le grand choix du déjeuner (13:00 → 15:00)              */
/* ------------------------------------------------------------------ */

const LUNCH_BEAT: Beat = {
  id: "beat-lunch",
  act: "acte3",
  kind: "lunch",
  title: "Acte III — Le grand choix du déjeuner",
  prompt:
    "13:00. Quatre tables, quatre après-midi très différents. Ce choix-là va colorer tout le reste de la journée.",
  doneFlag: "beat-lunch",
  options: LUNCHES.map((l) => ({
    id: l.id,
    label: l.name,
    detail: `${l.place} — ${l.consequences}`,
    reply: l.consequences,
    expression: l.id === "gastro" ? "amoureuse" : "rire",
    minutes: l.minutes,
    deltas: {
      affinity: l.affinity * 2,
      romance: l.romance * 2,
      complicity: l.complicity * 2,
      energy: l.energy,
      hunger: l.hunger,
      budget: l.budget,
    },
    flags: l.flags,
    setLunch: l.id,
    activity: l.activity,
  })),
};

/* ------------------------------------------------------------------ */
/*  Acte IV — glacier Fenocchio (15:00 → 17:30)                        */
/* ------------------------------------------------------------------ */

const GLACIER_BEAT: Beat = {
  id: "beat-glacier",
  act: "acte4",
  kind: "glacier",
  title: "Acte IV — Fenocchio, Place Rossetti",
  prompt:
    "Place Rossetti, à l'ombre de Sainte-Réparate. Quatre-vingt-dix parfums et une seule décision. Cléa te regarde choisir, un sourcil levé.",
  doneFlag: "beat-glacier",
  options: ICE_CREAM_FLAVORS.slice(0, 4).map((f, i) => ({
    id: `glace-${i}`,
    label: f.name,
    detail: "Deux boules, cornet, à partager sur les marches.",
    reply: f.reaction,
    expression: f.expression,
    minutes: 30,
    deltas: {
      complicity: (f.complicity ?? 0) * 2,
      romance: (f.romance ?? 0) * 2,
      affinity: (f.affinity ?? 0) * 2,
      hunger: 12,
      energy: 6,
      budget: -5,
    },
    flags: { "glacier-fenocchio": true },
    activity: "glacier",
    photo: { title: "Fenocchio — Place Rossetti", caption: `Deux boules : ${f.name}.` },
  })),
};

/* ------------------------------------------------------------------ */
/*  Acte V — golden hour (17:30 → 20:00)                               */
/* ------------------------------------------------------------------ */

const GOLDEN_BEAT: Beat = {
  id: "beat-golden",
  act: "acte5",
  kind: "golden",
  title: "Acte V — Golden hour",
  prompt:
    "17:45. Vingt minutes par jour où Nice devient un tableau. D'où regarde-t-on le soleil tomber dans la mer ?",
  doneFlag: "beat-golden",
  options: [
    {
      id: "rauba",
      label: "Rauba-Capèu, face au large",
      detail: "Le rocher qui a perdu son chapeau. Le vent, les vagues, le silence.",
      reply:
        "« Le vent vole les chapeaux ici depuis toujours. » Elle retire le sien et le tient à deux mains.",
      expression: "reveuse",
      minutes: 35,
      deltas: { romance: 20, affinity: 10, complicity: 6, energy: -4 },
      flags: { "coucher-rauba": true },
      photo: { title: "Golden hour — Rauba-Capèu", caption: "Le soleil tombe dans la baie." },
    },
    {
      id: "chateau",
      label: "Belvédère du Château",
      detail: "La baie entière, la Promenade, les toits. Le panorama qui coupe le souffle.",
      reply:
        "« On voit toute la journée d'ici. » Elle désigne le port, puis la Promenade. « Tout ce qu'on a fait. »",
      expression: "amoureuse",
      minutes: 40,
      deltas: { romance: 16, complicity: 12, affinity: 8, energy: -10 },
      flags: { "coucher-chateau": true },
      photo: { title: "Golden hour — Belvédère", caption: "La baie des Anges vue d'en haut." },
    },
    {
      id: "promenade",
      label: "Les chaises bleues de la Promenade",
      detail: "Assis côte à côte, les pieds dans le vide, à regarder les avions descendre.",
      reply:
        "« Les chaises bleues, c'est fait pour ça : ne rien faire, très bien. » Elle s'assoit et ne bouge plus.",
      expression: "sourire",
      minutes: 30,
      deltas: { complicity: 16, romance: 10, affinity: 8, energy: 4 },
      flags: { "coucher-promenade": true },
      photo: { title: "Chaises bleues", caption: "Le ciel vire à l'orange." },
    },
  ],
};

/* ------------------------------------------------------------------ */
/*  Acte VI — dîner (20:00 → 23:00)                                    */
/* ------------------------------------------------------------------ */

const DINNER_BEAT: Beat = {
  id: "beat-dinner",
  act: "acte6",
  kind: "dinner",
  title: "Acte VI — Le dîner",
  prompt:
    "20:00. Nice s'allume. Il reste trois façons de finir cette journée — et elles ne se ressemblent pas.",
  doneFlag: "beat-dinner",
  options: DINNERS.map((d) => ({
    id: d.id,
    label: d.name,
    detail: `${d.place} — ${d.pitch}`,
    reply: d.pitch,
    expression: d.id === "street" ? "rire" : "amoureuse",
    minutes: d.minutes,
    deltas: {
      affinity: d.affinity * 2,
      romance: d.romance * 2,
      complicity: d.complicity * 2,
      energy: d.energy,
      hunger: d.hunger,
      budget: d.budget,
    },
    flags: d.flags,
    setDinner: d.id,
    activity: d.activity,
  })),
};

/* ------------------------------------------------------------------ */
/*  Dénouement                                                         */
/* ------------------------------------------------------------------ */

export const BEATS: Beat[] = [
  MORNING_BEAT,
  BRANCH_BEAT,
  LUNCH_BEAT,
  GLACIER_BEAT,
  GOLDEN_BEAT,
  DINNER_BEAT,
];

export const BEAT_BY_ID: Record<string, Beat> = Object.fromEntries(
  BEATS.map((b) => [b.id, b])
);

/**
 * Beat en attente : le premier non résolu dont l'acte a commencé.
 * `null` si la journée est terminée ou si tout est joué.
 *
 * Aucun beat n'expire : un acte manqué reste « rattrapable » (voir
 * `clampClockToPendingBeat`, qui empêche l'horloge de dépasser la fin de
 * l'acte courant tant que sa décision n'est pas prise). C'est ce qui
 * supprimait le petit-déjeuner du récapitulatif : l'ancienne règle
 * `clock >= act.endMinutes + 90` le faisait disparaître silencieusement.
 */
export function nextBeat(state: GameState): Beat | null {
  if (state.ending) return null;
  // A 23:00 la journee est finie : c'est le denouement (EndingPanel), pas un
  // beat de decision. Renvoyer ENDING_BEAT ouvrait un panneau sans options.
  if (state.clockMinutes >= 23 * 60) return null;
  for (const beat of BEATS) {
    if (state.flags[beat.doneFlag]) continue;
    if (state.clockMinutes >= ACT_START[beat.act]) return beat;
  }
  return null;
}

/**
 * Plafonne une horloge cible pour que l'acte du beat en attente ne se referme
 * jamais avant sa décision.
 *
 * Sans ce garde-fou, l'horloge libre (0,4 min/s) dépassait la fin de l'acte
 * pendant que le joueur flânait, et le beat était sauté : le récapitulatif
 * affichait alors « — » pour le petit-déjeuner.
 */
export function clampClockToPendingBeat(state: GameState, target: number): number {
  const beat = nextBeat(state);
  if (!beat) return target;
  const act = ACTS.find((a) => a.id === beat.act);
  if (!act) return target;
  // On s'arrete une minute avant la fin de l'acte : `actForMinutes` bascule
  // sur l'acte suivant des `endMinutes` atteintes.
  const ceiling = act.endMinutes - 1;
  return Math.min(target, Math.max(ceiling, state.clockMinutes));
}

/** Vrai si l'horloge est bloquée par une décision d'acte non prise. */
export function isClockHeldByBeat(state: GameState): boolean {
  const beat = nextBeat(state);
  if (!beat) return false;
  const act = ACTS.find((a) => a.id === beat.act);
  if (!act) return false;
  return state.clockMinutes >= act.endMinutes - 1;
}

/**
 * Horloge à atteindre après la résolution d'un beat.
 *
 * On ne saute PLUS au début de l'acte suivant : c'était ce qui faisait
 * « choisir toute la journée d'un coup ». Le choix ne porte que sur le
 * créneau en cours — l'horloge n'avance que des minutes réellement
 * consommées par l'option, et reste bornée à la fin de l'acte courant pour
 * que la décision suivante ne s'ouvre pas dans la foulée : le joueur joue
 * son créneau, puis la décision suivante apparaît quand l'heure arrive.
 *
 * `before` = horloge juste avant l'application des deltas : on ne recule
 * jamais avant l'heure du choix (sinon le HUD afficherait le temps à
 * l'envers quand l'option déborde de la fenêtre de l'acte).
 */
export function clockAfterBeat(beat: Beat, current: number, before: number): number {
  const act = ACTS.find((a) => a.id === beat.act);
  if (!act) return current;
  const ceiling = act.endMinutes - 1;
  return Math.max(before, Math.min(current, ceiling));
}

/**
 * Libellé de repli pour le récapitulatif quand un acte n'a pas été joué.
 * Remplace le « — » muet par une phrase qui raconte le manque.
 */
export function recapFallback(beatId: string): string {
  switch (beatId) {
    case "beat-morning":
      return "On a sauté le café — la journée a commencé sans nous";
    case "beat-branch":
      return "La balade s'est faite toute seule, sans itinéraire";
    case "beat-lunch":
      return "Déjeuner avalé sur le pouce, sans choisir";
    case "beat-glacier":
      return "Pas de glace — Fenocchio attendra";
    case "beat-golden":
      return "Le soleil est tombé sans qu'on le regarde";
    case "beat-dinner":
      return "Dîner improvisé, à la fortune du pot";
    default:
      return "Ce moment-là nous a échappé";
  }
}

/* ------------------------------------------------------------------ */
/*  Contexte de promenade libre                                        */
/* ------------------------------------------------------------------ */

/** Quartier le plus proche de la position du joueur (rayon 220 m). */
export function districtAt(x: number, z: number): string | null {
  let best: { d: number; district: string } | null = null;
  for (const poi of POIS) {
    const d = Math.hypot(poi.x - x, poi.z - z);
    if (!best || d < best.d) best = { d, district: poi.district };
  }
  return best && best.d < 220 ? best.district : null;
}

/* ------------------------------------------------------------------ */
/*  Album : cartes de menus collectionnées                             */
/* ------------------------------------------------------------------ */

export interface MenuCard {
  id: string;
  title: string;
  place: string;
  lines: string[];
}

/** Cartes de menus débloquées par les choix de repas. */
export function menuCards(state: GameState): MenuCard[] {
  const cards: MenuCard[] = [];
  if (state.lunch) {
    const l = LUNCH_BY_ID[state.lunch];
    cards.push({
      id: `menu-${l.id}`,
      title: l.name,
      place: l.place,
      lines: [l.pitch, l.consequences],
    });
  }
  if (state.dinner) {
    const d = DINNER_BY_ID[state.dinner];
    cards.push({ id: `menu-${d.id}`, title: d.name, place: d.place, lines: [d.pitch] });
  }
  if (state.flags["glacier-fenocchio"]) {
    cards.push({
      id: "menu-fenocchio",
      title: "Glacier Fenocchio",
      place: "Place Rossetti",
      lines: ["90 parfums maison.", "Deux boules, cornet, à partager sur les marches."],
    });
  }
  return cards;
}

/** Construit la photo polaroid d'une option de beat. */
export function photoFor(option: BeatOption, clock: number, index: number): Photo | null {
  if (!option.photo) return null;
  return {
    id: `photo-${option.id}`,
    title: option.photo.title,
    place: option.photo.title,
    clock,
    caption: option.photo.caption,
    hue: (index * 47 + 18) % 360,
  };
}
