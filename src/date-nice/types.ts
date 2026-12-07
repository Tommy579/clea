/**
 * Types partages du fragment « Cléa — Un soir à Nice ».
 *
 * Le monde est une grille de 1200 m x 1200 m centree sur l'origine.
 * Convention d'axes (three.js) :
 *   +X = est, -X = ouest, +Z = sud (la mer), -Z = nord (les collines).
 */

export type CleaExpression =
  | "neutre"
  | "sourire"
  | "rire"
  | "reveuse"
  | "amoureuse"
  | "boudeuse"
  | "surprise";

export type CleaOutfit = "jour" | "soir" | "nuit";

export type TimePhase =
  | "matin"
  | "midi"
  | "apresmidi"
  | "golden"
  | "crepuscule"
  | "nuit";

export type ActivityKind =
  | "cafe"
  | "glace"
  | "marche"
  | "belvedere"
  | "monument"
  | "port"
  | "eglise"
  | "fontaine"
  | "plage"
  | "tram"
  | "antiquaires";

export interface Poi {
  id: string;
  name: string;
  district: string;
  /** Position monde (metres). */
  x: number;
  z: number;
  /** Rayon d'interaction. */
  radius: number;
  kind: "principal" | "secondaire";
  activity: ActivityKind;
  description: string;
  hint: string;
}

/* ------------------------------------------------------------------ */
/*  Narration : actes, branches, fins                                  */
/* ------------------------------------------------------------------ */

export type ActId = "acte1" | "acte2" | "acte3" | "acte4" | "acte5" | "acte6";

/** Branche d'exploration matinale (Acte II). */
export type BranchId = "A" | "B" | "C";

/** Lieu du petit-déjeuner (Acte I). */
export type MorningSpotId = "cafe-port" | "coffee-bonaparte" | "boulangerie-banc";

/** Le grand choix du déjeuner (Acte III). */
export type LunchId = "pipo" | "gastro" | "pique-nique" | "trattoria";

/** Choix de la soirée (Acte VI). */
export type DinnerId = "vins" | "port" | "street";

/** Fins possibles. */
export type EndingId =
  | "coup-de-foudre"
  | "complicite"
  | "romantique"
  | "amitie"
  | "boheme"
  | "melancolie";

/** Photo polaroid stockée dans l'album. */
export interface Photo {
  id: string;
  title: string;
  place: string;
  /** Heure de prise de vue (minutes depuis minuit). */
  clock: number;
  caption: string;
  /** Teinte du cadre (degré de couleur 0-360). */
  hue: number;
}

/** Drapeaux narratifs libres (choix, objets, rencontres). */
export type StoryFlags = Record<string, boolean | number | string>;

export interface GameState {
  started: boolean;
  paused: boolean;
  /** Minutes depuis minuit. 540 = 09:00, 1380 = 23:00. */
  clockMinutes: number;
  affinity: number;
  romance: number;
  complicity: number;
  energy: number;
  hunger: number;
  budget: number;
  souvenirs: number;
  visited: string[];
  currentPoi: string | null;
  objectiveIndex: number;
  cleaExpression: CleaExpression;
  cleaOutfit: CleaOutfit;
  dialogueOpen: boolean;
  bigMapOpen: boolean;
  phase: TimePhase;
  toast: string | null;
  autoSavedAt: number | null;
  manualSavedAt: number | null;

  /* --- Narration ------------------------------------------------ */
  act: ActId;
  branch: BranchId | null;
  morningSpot: MorningSpotId | null;
  lunch: LunchId | null;
  dinner: DinnerId | null;
  flags: StoryFlags;
  photos: Photo[];
  quizScore: number;
  ending: EndingId | null;
  albumOpen: boolean;
}

export interface DialogueChoice {
  label: string;
  reply: string;
  expression?: CleaExpression;
  affinity?: number;
  romance?: number;
  complicity?: number;
  energy?: number;
  hunger?: number;
  budget?: number;
  souvenirs?: number;
  /** Minutes de jeu consommees par l'activite. */
  minutes?: number;
  /** Drapeaux narratifs poses par ce choix. */
  flags?: StoryFlags;
  /** Noeud de dialogue suivant (embranchement interne). */
  next?: string;
  /** Pose une photo polaroid dans l'album. */
  photo?: { title: string; caption: string };
  /** Ouvre une activite interactive (mini-jeu). */
  activity?: ActivityId;
  /* --- Setters narratifs (moments cles) ------------------------- */
  setBranch?: BranchId;
  setLunch?: LunchId;
  setDinner?: DinnerId;
  setMorningSpot?: MorningSpotId;
  /** Declenche le denouement de la journee. */
  endDay?: boolean;
}

/** Identifiants des activites interactives (mini-jeux). */
export type ActivityId =
  | "carte-resto"
  | "glacier"
  | "quiz-complicite"
  | "album-photo"
  | "cadeau"
  | "trinquer"
  | "jumelles"
  | "pointu";

/**
 * Resultat d'un mini-jeu : ce que le joueur a fait, traduit en consequences
 * narratives. `ActivityPanel` le produit, `DateNicePage` l'applique.
 */
export interface ActivityOutcome {
  /** Replique de Cléa qui clot l'activite. */
  reply: string;
  expression?: CleaExpression;
  affinity?: number;
  romance?: number;
  complicity?: number;
  energy?: number;
  hunger?: number;
  budget?: number;
  souvenirs?: number;
  /** Minutes de jeu consommees par l'activite. */
  minutes?: number;
  flags?: StoryFlags;
  /** Photo polaroid posee par l'activite. */
  photo?: { title: string; caption: string };
  /** Score du quiz (0-3), remplace `quizScore` de l'etat. */
  quizScore?: number;
}

export interface DialogueNode {
  id: string;
  clea: string;
  expression: CleaExpression;
  choices: DialogueChoice[];
}

export interface DialogueScript {
  poiId: string;
  title: string;
  nodes: DialogueNode[];
}

/** Instantane de sauvegarde (localStorage). */
export interface SaveSnapshot {
  version: 1;
  state: GameState;
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  clea: { x: number; z: number };
  savedAt: number;
}

export interface Vec2 {
  x: number;
  z: number;
}
