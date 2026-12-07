import {
  DAY_END_MINUTES,
  DAY_START_MINUTES,
  OBJECTIVES,
  outfitForMinutes,
  phaseForMinutes,
} from "./data";
import { actForMinutes } from "./story";
import type { CleaExpression, GameState, Photo, SaveSnapshot } from "./types";

/**
 * Etat de jeu + sauvegarde localStorage.
 *
 * Le store est volontairement minimal (pas de dependance externe) : il est
 * pilote par la boucle de jeu via `patch()` et lu par le HUD React.
 */

const SAVE_KEY = "clea.date-nice.save.v1";
const SETTINGS_KEY = "clea.date-nice.settings.v1";

export function createInitialState(): GameState {
  return {
    started: false,
    paused: false,
    clockMinutes: DAY_START_MINUTES,
    affinity: 20,
    romance: 10,
    complicity: 15,
    energy: 100,
    hunger: 70,
    budget: 120,
    souvenirs: 0,
    visited: [],
    currentPoi: null,
    objectiveIndex: 0,
    cleaExpression: "sourire",
    cleaOutfit: "jour",
    dialogueOpen: false,
    bigMapOpen: false,
    phase: phaseForMinutes(DAY_START_MINUTES),
    toast: null,
    autoSavedAt: null,
    manualSavedAt: null,

    /* --- Narration ------------------------------------------------ */
    act: "acte1",
    branch: null,
    morningSpot: null,
    lunch: null,
    dinner: null,
    flags: {},
    photos: [],
    quizScore: 0,
    ending: null,
    albumOpen: false,
  };
}

export interface PlayerSnapshot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface CleaSnapshot {
  x: number;
  z: number;
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

/** Nombre fini, sinon la valeur de repli. */
function num(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

/**
 * Assainit un etat charge depuis localStorage.
 *
 * Une sauvegarde corrompue (ou ecrite par une version anterieure) pouvait
 * contenir des jauges negatives, un `visited` non-tableau, ou une horloge
 * hors de la journee : le HUD affichait alors des barres a -40 % et
 * `nextBeat` ne trouvait plus aucun acte (softlock).
 */
function sanitizeState(s: GameState): GameState {
  const clock = clamp(num(s.clockMinutes, DAY_START_MINUTES), DAY_START_MINUTES, DAY_END_MINUTES);
  return {
    ...s,
    clockMinutes: clock,
    phase: phaseForMinutes(clock),
    cleaOutfit: outfitForMinutes(clock),
    act: actForMinutes(clock),
    affinity: clamp(num(s.affinity, 20), 0, 100),
    romance: clamp(num(s.romance, 10), 0, 100),
    complicity: clamp(num(s.complicity, 15), 0, 100),
    energy: clamp(num(s.energy, 100), 0, 100),
    hunger: clamp(num(s.hunger, 70), 0, 100),
    budget: clamp(num(s.budget, 120), 0, 999),
    souvenirs: Math.max(0, num(s.souvenirs, 0)),
    quizScore: clamp(num(s.quizScore, 0), 0, 3),
    visited: Array.isArray(s.visited) ? s.visited.filter((v) => typeof v === "string") : [],
    photos: Array.isArray(s.photos) ? s.photos.filter((p) => p && typeof p.id === "string") : [],
    flags: s.flags && typeof s.flags === "object" ? s.flags : {},
    objectiveIndex: clamp(num(s.objectiveIndex, 0), 0, OBJECTIVES.length),
    // Un panneau ne doit jamais rester ouvert apres un rechargement.
    dialogueOpen: false,
    bigMapOpen: false,
    albumOpen: false,
    toast: null,
  };
}

/** Coordonnees de sauvegarde : NaN / hors monde -> position de depart. */
function sanitizePlayer(p: PlayerSnapshot | undefined): PlayerSnapshot {
  const ok = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  if (!p || !ok(p.x) || !ok(p.z)) {
    return { x: 330, y: 0, z: 240, yaw: -Math.PI / 2, pitch: -0.04 };
  }
  return {
    x: p.x,
    y: ok(p.y) ? p.y : 0,
    z: p.z,
    yaw: ok(p.yaw) ? p.yaw : 0,
    pitch: clamp(ok(p.pitch) ? p.pitch : 0, -1.35, 1.35),
  };
}

function sanitizeClea(c: CleaSnapshot | undefined): CleaSnapshot {
  const ok = (v: unknown) => typeof v === "number" && Number.isFinite(v);
  if (!c || !ok(c.x) || !ok(c.z)) return { x: 328, z: 238 };
  return { x: c.x, z: c.z };
}

export class GameStore {
  state: GameState = createInitialState();
  private listeners = new Set<() => void>();

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** Remplace l'etat (immutable pour React) et notifie. */
  patch(partial: Partial<GameState>): void {
    this.state = { ...this.state, ...partial };
    this.emit();
  }

  /** Applique des deltas bornes aux jauges. */
  applyDeltas(d: {
    affinity?: number;
    romance?: number;
    complicity?: number;
    energy?: number;
    hunger?: number;
    budget?: number;
    souvenirs?: number;
    minutes?: number;
  }): void {
    const s = this.state;
    const next: Partial<GameState> = {};

    if (d.affinity) next.affinity = clamp(s.affinity + d.affinity, 0, 100);
    if (d.romance) next.romance = clamp(s.romance + d.romance, 0, 100);
    if (d.complicity) next.complicity = clamp(s.complicity + d.complicity, 0, 100);
    if (d.energy) next.energy = clamp(s.energy + d.energy, 0, 100);
    if (d.hunger) next.hunger = clamp(s.hunger + d.hunger, 0, 100);
    if (d.budget) next.budget = clamp(s.budget + d.budget, 0, 999);
    if (d.souvenirs) next.souvenirs = Math.max(0, s.souvenirs + d.souvenirs);

    if (d.minutes) {
      const clock = clamp(s.clockMinutes + d.minutes, DAY_START_MINUTES, DAY_END_MINUTES);
      next.clockMinutes = clock;
      next.phase = phaseForMinutes(clock);
      next.cleaOutfit = outfitForMinutes(clock);
      next.act = actForMinutes(clock);
    }

    this.patch(next);
  }

  /**
   * Fixe l'horloge et recalcule tout ce qui en derive (phase, tenue, acte).
   * A utiliser pour chaque avancee de temps, sinon le HUD garde une phase
   * perimee et Cléa ne change jamais de tenue.
   */
  setClock(minutes: number): void {
    const clock = clamp(minutes, DAY_START_MINUTES, DAY_END_MINUTES);
    const s = this.state;
    if (clock === s.clockMinutes) return;
    this.patch({
      clockMinutes: clock,
      phase: phaseForMinutes(clock),
      cleaOutfit: outfitForMinutes(clock),
      act: actForMinutes(clock),
    });
  }

  /** Avance l'horloge du temps reel (minutes de jeu). */
  advanceClock(minutes: number): void {
    const s = this.state;
    if (s.paused || !s.started) return;
    this.setClock(s.clockMinutes + minutes);
  }

  /** Marque un POI comme visite et fait avancer l'objectif. */
  visitPoi(poiId: string): boolean {
    const s = this.state;
    if (s.visited.includes(poiId)) return false;
    const visited = [...s.visited, poiId];
    const idx = OBJECTIVES.indexOf(poiId);
    const objectiveIndex =
      idx >= 0 && idx >= s.objectiveIndex ? Math.min(idx + 1, OBJECTIVES.length) : s.objectiveIndex;
    this.patch({ visited, objectiveIndex });
    return true;
  }

  setExpression(expr: CleaExpression): void {
    if (this.state.cleaExpression === expr) return;
    this.patch({ cleaExpression: expr });
  }

  /* --- Narration --------------------------------------------------- */

  /** Pose un ou plusieurs drapeaux narratifs. */
  setFlags(flags: Record<string, boolean | number | string>): void {
    this.patch({ flags: { ...this.state.flags, ...flags } });
  }

  hasFlag(key: string): boolean {
    return Boolean(this.state.flags[key]);
  }

  /** Ajoute une photo polaroid a l'album (dedupliquee par id). */
  addPhoto(photo: Photo): boolean {
    if (this.state.photos.some((p) => p.id === photo.id)) return false;
    this.patch({ photos: [...this.state.photos, photo] });
    return true;
  }

  /** Recalcule l'acte courant a partir de l'horloge. */
  syncAct(): void {
    const act = actForMinutes(this.state.clockMinutes);
    if (act !== this.state.act) this.patch({ act });
  }

  toast(message: string): void {
    this.patch({ toast: message });
    window.setTimeout(() => {
      if (this.state.toast === message) this.patch({ toast: null });
    }, 3600);
  }

  /* --- Sauvegarde -------------------------------------------------- */

  save(player: PlayerSnapshot, clea: CleaSnapshot, manual: boolean): boolean {
    try {
      const snapshot: SaveSnapshot = {
        version: 1,
        state: {
          ...this.state,
          toast: null,
          dialogueOpen: false,
          bigMapOpen: false,
          albumOpen: false,
        },
        player,
        clea,
        savedAt: Date.now(),
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
      this.patch(manual ? { manualSavedAt: Date.now() } : { autoSavedAt: Date.now() });
      return true;
    } catch {
      return false;
    }
  }

  load(): SaveSnapshot | null {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as SaveSnapshot;
      if (!parsed || parsed.version !== 1 || !parsed.state) {
        // Sauvegarde illisible : on la supprime pour ne pas proposer
        // « Reprendre » indefiniment sur un fichier casse.
        window.localStorage.removeItem(SAVE_KEY);
        return null;
      }
      // Fusionne avec l'etat initial pour tolerer les champs manquants, puis
      // assainit : une sauvegarde ecrite a la main (ou par une version
      // anterieure) pouvait contenir des jauges hors bornes, un tableau
      // `visited` absent, ou des coordonnees NaN qui teleportaient le joueur
      // hors du monde.
      const merged = { ...createInitialState(), ...parsed.state, toast: null };
      this.state = sanitizeState(merged);
      this.emit();
      return {
        ...parsed,
        state: this.state,
        player: sanitizePlayer(parsed.player),
        clea: sanitizeClea(parsed.clea),
      };
    } catch {
      try {
        window.localStorage.removeItem(SAVE_KEY);
      } catch {
        /* ignore */
      }
      return null;
    }
  }

  hasSave(): boolean {
    try {
      return Boolean(window.localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  clearSave(): void {
    try {
      window.localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
  }

  /* --- Reglages ---------------------------------------------------- */

  loadSettings(): { muted: boolean; quality: "bas" | "moyen" | "eleve" } {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { muted: false, quality: "moyen" };
      const parsed = JSON.parse(raw) as { muted?: boolean; quality?: "bas" | "moyen" | "eleve" };
      return {
        muted: Boolean(parsed.muted),
        quality: parsed.quality === "bas" || parsed.quality === "eleve" ? parsed.quality : "moyen",
      };
    } catch {
      return { muted: false, quality: "moyen" };
    }
  }

  saveSettings(settings: { muted: boolean; quality: "bas" | "moyen" | "eleve" }): void {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }
}

export const gameStore = new GameStore();
