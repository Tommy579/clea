import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NiceEngine, START_POSITION, type Quality } from "./engine";
import { AmbienceEngine } from "./audio";
import { createInitialState, gameStore } from "./store";
import { DIALOGUES, OBJECTIVES, POI_BY_ID, formatClock } from "./data";
import { Hud } from "./Hud";
import { BigMap } from "./BigMap";
import { DialoguePanel } from "./Dialogue";
import { StoryPanel } from "./StoryPanel";
import { AlbumPanel } from "./AlbumPanel";
import { EndingPanel } from "./EndingPanel";
import { computeEnding, talkTopics } from "./story";
import { districtAt, nextBeat, photoFor, clockAfterBeat, type BeatOption } from "./storyboard";
import type { DialogueChoice, DialogueScript, GameState, Poi } from "./types";
import "./date-nice.css";
import "./story-panels.css";
import "./album-ending.css";

/**
 * Fragment « Cléa — Un soir à Nice ».
 *
 * Monte le monde 3D (Three.js), le controleur FPS, le compagnon Cléa, le HUD,
 * la carte et les dialogues. La sauvegarde passe par localStorage.
 */

export function DateNicePage({
  onExit,
  exitLabel = "Retour à l'accueil",
}: {
  onExit?: () => void;
  exitLabel?: string;
} = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<NiceEngine | null>(null);
  const ambienceRef = useRef<AmbienceEngine | null>(null);

  const [state, setState] = useState<GameState>(() => ({ ...gameStore.state }));
  const [player, setPlayer] = useState({ x: START_POSITION.x, z: START_POSITION.z, yaw: START_POSITION.yaw });
  const [clea, setClea] = useState({ x: START_POSITION.x - 2, z: START_POSITION.z - 2 });
  const [currentPoi, setCurrentPoi] = useState<Poi | null>(null);
  const [dialogue, setDialogue] = useState<DialogueScript | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => gameStore.loadSettings().muted);
  const [quality, setQuality] = useState<Quality>(() => gameStore.loadSettings().quality);
  const [showIntro, setShowIntro] = useState(true);
  const [hasSave, setHasSave] = useState(() => gameStore.hasSave());
  const [dragMode, setDragMode] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyDismissed, setStoryDismissed] = useState<string | null>(null);

  /* --- Abonnement au store ---------------------------------------- */
  useEffect(() => {
    const unsub = gameStore.subscribe(() => setState({ ...gameStore.state }));
    return unsub;
  }, []);

  /* --- Initialisation du moteur ----------------------------------- */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: NiceEngine | null = null;
    try {
      engine = new NiceEngine(
        canvas,
        {
          onPoiEnter: (poi) => {
            setCurrentPoi(poi);
            gameStore.patch({ currentPoi: poi.id });
          },
          onPoiLeave: () => {
            setCurrentPoi(null);
            gameStore.patch({ currentPoi: null });
          },
          onInteract: (poi) => {
            if (poi) openDialogueFor(poi);
          },
          onClockTick: (minutes) => {
            gameStore.patch({ clockMinutes: minutes });
          },
          onAutoSave: () => {
            const e = engineRef.current;
            if (!e) return;
            const ok = gameStore.save(e.getPlayer(), e.getCleaPosition(), false);
            if (ok) gameStore.toast("Sauvegarde automatique");
          },
          onReady: () => setReady(true),
          onError: (msg) => setError(msg),
        },
        quality
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? `Impossible d'initialiser WebGL : ${err.message}`
          : "Impossible d'initialiser WebGL."
      );
      return;
    }

    engineRef.current = engine;
    engine.setPlayer(START_POSITION);
    engine.start();

    // Boucle de synchro HUD (position joueur / Cléa) a 10 Hz.
    const syncTimer = window.setInterval(() => {
      const e = engineRef.current;
      if (!e) return;
      const p = e.getPlayer();
      setPlayer({ x: p.x, z: p.z, yaw: p.yaw });
      setClea(e.getCleaPosition());
    }, 100);

    return () => {
      window.clearInterval(syncTimer);
      engine?.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --- Ambiance sonore -------------------------------------------- */
  useEffect(() => {
    const ambience = new AmbienceEngine();
    ambienceRef.current = ambience;
    return () => {
      ambience.dispose();
      ambienceRef.current = null;
    };
  }, []);

  /* --- Demarrage de la partie ------------------------------------- */
  const startGame = useCallback(
    async (loadSave: boolean) => {
      setShowIntro(false);
      const engine = engineRef.current;
      if (!engine) return;

      if (loadSave) {
        const snapshot = gameStore.load();
        if (snapshot) {
          engine.setPlayer(snapshot.player);
          engine.setCleaPosition(snapshot.clea.x, snapshot.clea.z);
          engine.setClockMinutes(snapshot.state.clockMinutes);
          engine.setExpression(snapshot.state.cleaExpression);
          engine.setOutfit(snapshot.state.cleaOutfit);
          setState({ ...gameStore.state });
        }
      } else {
        gameStore.patch({ started: true, clockMinutes: 9 * 60 });
        engine.setPlayer(START_POSITION);
        engine.setClockMinutes(9 * 60);
      }

      gameStore.patch({ started: true, paused: false });
      engine.setPaused(false);

      // L'audio ne peut demarrer qu'apres un geste utilisateur.
      const ambience = ambienceRef.current;
      if (ambience && !ambience.isStarted) {
        await ambience.start();
        ambience.setMuted(muted);
        engine.setAmbience(ambience);
      }

      engine.requestPointerLock();
    },
    [muted]
  );

  /* --- Dialogues --------------------------------------------------- */
  const openDialogueFor = useCallback((poi: Poi) => {
    const script = DIALOGUES[poi.id];
    if (!script) return;
    const engine = engineRef.current;
    engine?.setCleaTalking(true);
    engine?.setPaused(true);
    gameStore.patch({ dialogueOpen: true });
    setDialogue(script);
  }, []);

  const openFreeTalk = useCallback(() => {
    const engine = engineRef.current;
    engine?.setCleaTalking(true);
    engine?.setPaused(true);
    gameStore.patch({ dialogueOpen: true });

    // Dialogue contextuel : quartier courant + repas de midi + heure + objets.
    const p = engine?.getPlayer();
    const district = p ? districtAt(p.x, p.z) : null;
    const topics = talkTopics(gameStore.state, district).slice(0, 6);
    const script: DialogueScript = {
      poiId: "__free__",
      title: district ? `Cléa — ${district}` : "Cléa",
      nodes: [
        {
          id: "start",
          clea: district
            ? `On est dans ${district}. Alors ? De quoi tu veux parler, là, maintenant ?`
            : "Alors ? Où est-ce qu'on va, maintenant ?",
          expression: "sourire",
          choices: topics.map((t) => ({
            label: t.label,
            reply: t.reply,
            expression: t.expression,
            affinity: t.affinity,
            romance: t.romance,
            complicity: t.complicity,
            minutes: t.minutes,
          })),
        },
      ],
    };
    setDialogue(script);
  }, []);

  const closeDialogue = useCallback(() => {
    const engine = engineRef.current;
    engine?.setCleaTalking(false);
    engine?.setPaused(false);
    gameStore.patch({ dialogueOpen: false });
    setDialogue(null);
  }, []);

  const handleChoice = useCallback(
    (choice: DialogueChoice) => {
      const engine = engineRef.current;

      // Applique les deltas.
      gameStore.applyDeltas({
        affinity: choice.affinity,
        romance: choice.romance,
        complicity: choice.complicity,
        energy: choice.energy,
        hunger: choice.hunger,
        budget: choice.budget,
        souvenirs: choice.souvenirs,
        minutes: choice.minutes,
      });

      // Expression.
      if (choice.expression) {
        gameStore.setExpression(choice.expression);
        engine?.setExpression(choice.expression);
      }

      // Marque le POI visite.
      if (dialogue && dialogue.poiId !== "__free__") {
        const isNew = gameStore.visitPoi(dialogue.poiId);
        if (isNew) {
          const poi = POI_BY_ID[dialogue.poiId];
          gameStore.toast(`Nouveau lieu découvert : ${poi?.name ?? dialogue.poiId}`);
          ambienceRef.current?.chime();
        }
      }

      // Avance l'horloge du temps du dialogue.
      if (choice.minutes) {
        const next = Math.min(23 * 60, gameStore.state.clockMinutes + choice.minutes);
        gameStore.patch({ clockMinutes: next });
        engine?.setClockMinutes(next);
      }

      // Setters narratifs (moments clés).
      const patch: Partial<GameState> = {};
      if (choice.setMorningSpot) patch.morningSpot = choice.setMorningSpot;
      if (choice.setBranch) patch.branch = choice.setBranch;
      if (choice.setLunch) patch.lunch = choice.setLunch;
      if (choice.setDinner) patch.dinner = choice.setDinner;
      if (choice.flags) patch.flags = { ...gameStore.state.flags, ...choice.flags };
      if (Object.keys(patch).length > 0) gameStore.patch(patch);

      // Photo polaroid posée par le choix.
      if (choice.photo) {
        const clock = gameStore.state.clockMinutes;
        gameStore.addPhoto({
          id: `photo-${dialogue?.poiId ?? "free"}-${clock}`,
          title: choice.photo.title,
          place: POI_BY_ID[dialogue?.poiId ?? ""]?.name ?? "Nice",
          clock,
          caption: choice.photo.caption,
          hue: (gameStore.state.photos.length * 47 + 18) % 360,
        });
      }

      // Fin de journée demandée explicitement.
      if (choice.endDay) {
        gameStore.patch({ clockMinutes: 23 * 60, ending: computeEnding(gameStore.state) });
        engine?.setClockMinutes(23 * 60);
      }

      // Affiche la reponse de Cléa comme un toast prolonge.
      gameStore.toast(`Cléa : ${choice.reply}`);

      closeDialogue();
    },
    [dialogue, closeDialogue]
  );

  /* --- Storyboard : beats d'acte -------------------------------- */
  const pendingBeat = useMemo(() => nextBeat(state), [state]);

  const applyBeatOption = useCallback(
    (option: BeatOption) => {
      const engine = engineRef.current;
      const before = gameStore.state;

      gameStore.applyDeltas({
        affinity: option.deltas.affinity,
        romance: option.deltas.romance,
        complicity: option.deltas.complicity,
        energy: option.deltas.energy,
        hunger: option.deltas.hunger,
        budget: option.deltas.budget,
        souvenirs: option.deltas.souvenirs,
        minutes: option.minutes,
      });

      const patch: Partial<GameState> = {};
      if (option.setMorningSpot) patch.morningSpot = option.setMorningSpot;
      if (option.setBranch) patch.branch = option.setBranch;
      if (option.setLunch) patch.lunch = option.setLunch;
      if (option.setDinner) patch.dinner = option.setDinner;
      if (option.flags) patch.flags = { ...before.flags, ...option.flags };
      if (pendingBeat) {
        patch.flags = { ...(patch.flags ?? before.flags), [pendingBeat.doneFlag]: true };
        // Saute au début de l'acte suivant : pas de temps mort entre deux décisions.
        patch.clockMinutes = clockAfterBeat(pendingBeat, gameStore.state.clockMinutes);
      }
      gameStore.patch(patch);

      // Photo polaroid automatique sur les moments clés.
      const photo = photoFor(option, gameStore.state.clockMinutes, gameStore.state.photos.length);
      if (photo) gameStore.addPhoto(photo);

      gameStore.setExpression(option.expression);
      engine?.setExpression(option.expression);

      const clock = gameStore.state.clockMinutes;
      engine?.setClockMinutes(clock);

      gameStore.toast(`Cléa : ${option.reply}`);
      ambienceRef.current?.chime();
      setStoryOpen(false);
      setStoryDismissed(null);
    },
    [pendingBeat]
  );

  // Ouvre automatiquement le panneau quand un beat devient disponible.
  useEffect(() => {
    if (!state.started || showIntro || state.ending) return;
    if (!pendingBeat) return;
    if (pendingBeat.id === storyDismissed) return;
    if (state.dialogueOpen || state.bigMapOpen || state.albumOpen) return;
    setStoryOpen(true);
    engineRef.current?.setPaused(true);
    engineRef.current?.exitPointerLock();
  }, [
    pendingBeat,
    state.started,
    showIntro,
    state.ending,
    state.dialogueOpen,
    state.bigMapOpen,
    state.albumOpen,
    storyDismissed,
  ]);

  // Dénouement : calcule la fin quand la journée est finie.
  useEffect(() => {
    if (!state.started || state.ending) return;
    if (state.clockMinutes < 23 * 60) return;
    const ending = computeEnding(gameStore.state);
    gameStore.patch({ ending });
    engineRef.current?.setPaused(true);
    engineRef.current?.exitPointerLock();
  }, [state.started, state.clockMinutes, state.ending]);

  const closeStory = useCallback(() => {
    setStoryOpen(false);
    setStoryDismissed(pendingBeat?.id ?? null);
    if (!gameStore.state.dialogueOpen && !gameStore.state.bigMapOpen) {
      engineRef.current?.setPaused(false);
    }
  }, [pendingBeat]);

  const handleRestart = useCallback(() => {
    gameStore.clearSave();
    gameStore.patch({
      ...createInitialState(),
      started: true,
      clockMinutes: 9 * 60,
    });
    const engine = engineRef.current;
    engine?.setPlayer(START_POSITION);
    engine?.setClockMinutes(9 * 60);
    engine?.setPaused(false);
    setStoryOpen(false);
    setStoryDismissed(null);
    setHasSave(false);
  }, []);

  /* --- Actions HUD ------------------------------------------------ */
  const handleInteract = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const poi = engine.getCurrentPoi();
    if (poi) openDialogueFor(poi);
    else gameStore.toast("Rien à proximité. Suis les marqueurs dorés.");
  }, [openDialogueFor]);

  const handleSave = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const ok = gameStore.save(engine.getPlayer(), engine.getCleaPosition(), true);
    gameStore.toast(ok ? `Partie sauvegardée à ${formatClock(gameStore.state.clockMinutes)}` : "Échec de la sauvegarde");
    setHasSave(gameStore.hasSave());
  }, []);

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const paused = !gameStore.state.paused;
    gameStore.patch({ paused });
    engine.setPaused(paused);
    if (paused) engine.exitPointerLock();
  }, []);

  const handleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    ambienceRef.current?.setMuted(next);
    gameStore.saveSettings({ muted: next, quality });
  }, [muted, quality]);

  const handleOpenMap = useCallback(() => {
    const engine = engineRef.current;
    engine?.setPaused(true);
    engine?.exitPointerLock();
    gameStore.patch({ bigMapOpen: true });
  }, []);

  const handleCloseMap = useCallback(() => {
    const engine = engineRef.current;
    gameStore.patch({ bigMapOpen: false });
    if (!gameStore.state.dialogueOpen) engine?.setPaused(false);
  }, []);

  const handleToggleDrag = useCallback(() => {
    const next = !dragMode;
    setDragMode(next);
    engineRef.current?.setDragMode(next);
    if (!next) engineRef.current?.requestPointerLock();
  }, [dragMode]);

  const handleToggleAlbum = useCallback(() => {
    const open = !gameStore.state.albumOpen;
    gameStore.patch({ albumOpen: open });
    if (open) {
      engineRef.current?.setPaused(true);
      engineRef.current?.exitPointerLock();
    } else if (!gameStore.state.dialogueOpen && !gameStore.state.bigMapOpen) {
      engineRef.current?.setPaused(false);
    }
  }, []);

  const handleOpenStory = useCallback(() => {
    if (!pendingBeat) {
      gameStore.toast("Rien à décider pour l'instant. Continue la balade.");
      return;
    }
    setStoryDismissed(null);
    setStoryOpen(true);
    engineRef.current?.setPaused(true);
    engineRef.current?.exitPointerLock();
  }, [pendingBeat]);

  /* --- Raccourcis clavier globaux --------------------------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (showIntro) return;

      if (e.code === "KeyC" || e.code === "Tab") {
        e.preventDefault();
        if (dialogue) closeDialogue();
        else openFreeTalk();
      } else if (e.code === "KeyM") {
        e.preventDefault();
        if (gameStore.state.bigMapOpen) handleCloseMap();
        else handleOpenMap();
      } else if (e.code === "KeyE") {
        e.preventDefault();
        if (!dialogue && !gameStore.state.bigMapOpen) handleInteract();
      } else if (e.code === "KeyA") {
        e.preventDefault();
        if (!dialogue && !gameStore.state.bigMapOpen) handleToggleAlbum();
      } else if (e.code === "KeyR") {
        e.preventDefault();
        if (!dialogue && !gameStore.state.bigMapOpen) handleOpenStory();
      } else if (e.code === "Escape") {
        if (dialogue) closeDialogue();
        else if (gameStore.state.bigMapOpen) handleCloseMap();
        else if (gameStore.state.albumOpen) handleToggleAlbum();
        else if (storyOpen) closeStory();
        else handlePause();
      } else if (e.code === "F5") {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    showIntro,
    dialogue,
    closeDialogue,
    openFreeTalk,
    handleCloseMap,
    handleOpenMap,
    handleInteract,
    handlePause,
    handleSave,
    handleToggleAlbum,
    handleOpenStory,
    storyOpen,
    closeStory,
  ]);

  /* --- Changement de qualite -------------------------------------- */
  useEffect(() => {
    engineRef.current?.setQuality(quality);
    gameStore.saveSettings({ muted, quality });
  }, [quality, muted]);

  const objective = useMemo(() => {
    const id = OBJECTIVES[state.objectiveIndex];
    return id ? POI_BY_ID[id] : null;
  }, [state.objectiveIndex]);

  return (
    <div className="dn-root">
      <canvas ref={canvasRef} className="dn-canvas" aria-label="Monde 3D de Nice" />

      {error && (
        <div className="dn-error">
          <h2>WebGL indisponible</h2>
          <p>{error}</p>
          <p className="dn-error__hint">
            Vérifie que l'accélération matérielle est activée dans ton navigateur.
          </p>
        </div>
      )}

      {!error && ready && !showIntro && (
        <Hud
          state={state}
          player={player}
          clea={clea}
          currentPoi={currentPoi}
          onOpenMap={handleOpenMap}
          onTalk={openFreeTalk}
          onInteract={handleInteract}
          onSave={handleSave}
          onPause={handlePause}
          onMute={handleMute}
          onAlbum={handleToggleAlbum}
          onStory={handleOpenStory}
          hasStory={Boolean(pendingBeat)}
          muted={muted}
        />
      )}

      {/* Viseur central */}
      {!showIntro && !dialogue && !state.bigMapOpen && !error && (
        <div className="dn-crosshair" aria-hidden="true" />
      )}

      {/* Ecran d'accueil */}
      {showIntro && !error && (
        <div className="dn-intro">
          <div className="dn-intro__card">
            <span className="dn-intro__kicker">Cléa · Fragment</span>
            <h1>Un soir à Nice</h1>
            <p className="dn-intro__sub">Centre &amp; Port Lympia — 09:00 → 23:00</p>
            <p className="dn-intro__text">
              Une journée entière avec Cléa, du port Lympia aux chaises bleues de la
              Promenade. Marche, explore, parle-lui. La ville est à toi, et le temps
              file plus vite qu'on ne croit.
            </p>

            <div className="dn-intro__controls">
              <div><kbd>ZQSD</kbd> / <kbd>WASD</kbd><span>Se déplacer</span></div>
              <div><kbd>Maj</kbd><span>Courir</span></div>
              <div><kbd>Espace</kbd><span>Sauter</span></div>
              <div><kbd>E</kbd><span>Interagir</span></div>
              <div><kbd>C</kbd> / <kbd>Tab</kbd><span>Parler à Cléa</span></div>
              <div><kbd>M</kbd><span>Grande carte</span></div>
              <div><kbd>F5</kbd><span>Sauvegarder</span></div>
            </div>

            <div className="dn-intro__actions">
              <button type="button" className="dn-btn dn-btn--primary" onClick={() => void startGame(false)}>
                Commencer la journée
              </button>
              {hasSave && (
                <button type="button" className="dn-btn" onClick={() => void startGame(true)}>
                  Reprendre la sauvegarde
                </button>
              )}
            </div>

            {onExit && (
              <button type="button" className="dn-btn dn-intro__back" onClick={onExit}>
                ← {exitLabel}
              </button>
            )}

            <div className="dn-intro__settings">
              <label>
                Qualité
                <select value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>
                  <option value="bas">Basse</option>
                  <option value="moyen">Moyenne</option>
                  <option value="eleve">Élevée</option>
                </select>
              </label>
              <label className="dn-intro__check">
                <input type="checkbox" checked={dragMode} onChange={handleToggleDrag} />
                Caméra glisser (sans pointer lock)
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Dialogue */}
      {dialogue && (
        <DialoguePanel
          script={dialogue}
          expression={state.cleaExpression}
          onChoice={handleChoice}
          onClose={closeDialogue}
        />
      )}

      {/* Grande carte */}
      {state.bigMapOpen && (
        <BigMap state={state} player={player} clea={clea} onClose={handleCloseMap} />
      )}

      {/* Décision d'acte (storyboard) */}
      {storyOpen && pendingBeat && !state.ending && (
        <StoryPanel
          beat={pendingBeat}
          clockLabel={formatClock(state.clockMinutes)}
          onChoose={applyBeatOption}
          onClose={closeStory}
        />
      )}

      {/* Album souvenir */}
      {state.albumOpen && <AlbumPanel state={state} onClose={handleToggleAlbum} />}

      {/* Dénouement */}
      {state.ending && (
        <EndingPanel
          state={state}
          onRestart={handleRestart}
          onClose={() => gameStore.patch({ ending: null })}
        />
      )}

      {/* Pause */}
      {state.paused && !dialogue && !state.bigMapOpen && !showIntro && (
        <div className="dn-modal" role="dialog" aria-label="Pause">
          <div className="dn-modal__panel dn-pause">
            <h2>Pause</h2>
            <p className="dn-modal__sub">{formatClock(state.clockMinutes)} — {objective?.name ?? "Balade libre"}</p>
            <div className="dn-pause__actions">
              <button type="button" className="dn-btn dn-btn--primary" onClick={handlePause}>
                Reprendre
              </button>
              <button type="button" className="dn-btn" onClick={handleSave}>
                Sauvegarder
              </button>
              <button type="button" className="dn-btn" onClick={handleOpenMap}>
                Voir la carte
              </button>
              {onExit && (
                <button type="button" className="dn-btn" onClick={onExit}>
                  Quitter vers l'accueil
                </button>
              )}
            </div>
            <div className="dn-pause__stats">
              <span>Affinité {Math.round(state.affinity)}</span>
              <span>Romantisme {Math.round(state.romance)}</span>
              <span>Complicité {Math.round(state.complicity)}</span>
              <span>Souvenirs {state.souvenirs}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DateNicePage;
