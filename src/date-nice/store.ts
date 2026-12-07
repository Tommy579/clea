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
      // Fusionne avec l'etat initial pour tolerer les champs manquants.
      this.state = { ...createInitialState(), ...parsed.state, toast: null };
      this.emit();
      return parsed;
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
