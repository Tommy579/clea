import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NiceEngine, START_POSITION, type Quality } from "./engine";
import { AmbienceEngine } from "./audio";
import { createInitialState, gameStore } from "./store";
import {
  DIALOGUES,
  OBJECTIVES,
  POI_BY_ID,
  DAY_START_MINUTES,
  DAY_END_MINUTES,
  formatClock,
} from "./data";
import { Hud } from "./Hud";
import { BigMap } from "./BigMap";
import { DialoguePanel } from "./Dialogue";
import { StoryPanel } from "./StoryPanel";
import { AlbumPanel } from "./AlbumPanel";
import { EndingPanel } from "./EndingPanel";
import { ActivityPanel } from "./ActivityPanel";
import { TouchControls } from "./TouchControls";
import {
  activityForPoi,
  availableActivities,
  buildFreeTalkScript,
  computeEnding,
  IDLE_LINE_INTERVAL_SECONDS,
  pickIdleLine,
} from "./story";
import {
  BEAT_BY_ID,
  clampClockToPendingBeat,
  districtAt,
  nextBeat,
  photoFor,
  clockAfterBeat,
  type BeatOption,
} from "./storyboard";
import type {
  ActivityId,
  ActivityOutcome,
  DialogueChoice,
  DialogueScript,
  GameState,
  Poi,
} from "./types";
import "./date-nice.css";
import "./story-panels.css";
import "./album-ending.css";
import "./activity.css";
import "./touch-controls.css";

/**
 * Fragment « Cléa — Un soir à Nice ».
 *
 * Monte le monde 3D (Three.js), le controleur FPS, le compagnon Cléa, le HUD,
 * la carte et les dialogues. La sauvegarde passe par localStorage.
 */

/**
 * Dialogue de repli pour les lieux qui n'ont pas de script dedie : sans lui,
 * la touche E ne faisait rien sur la majorite des points d'interet.
 */
function fallbackScriptFor(poi: Poi): DialogueScript {
  return {
    poiId: poi.id,
    title: `${poi.name} — ${poi.district}`,
    nodes: [
      {
        id: "start",
        clea: `${poi.description} Cléa s'arrête et te regarde : « Alors, on prend le temps ? »`,
        expression: "sourire",
        choices: [
          {
            label: "« On s'arrête deux minutes ? »",
            reply: poi.hint,
            expression: "reveuse",
            affinity: 4,
            complicity: 3,
            energy: 4,
            minutes: 5,
          },
          {
            label: "« Une photo, ici ? »",
            reply: "Ça ne rendra jamais la lumière. Mais on essaiera quand même.",
            expression: "sourire",
            romance: 3,
            souvenirs: 1,
            minutes: 4,
            photo: { title: poi.name, caption: poi.hint },
          },
          {
            label: "« On continue la balade. »",
            reply: "Je te suis. Toujours.",
            expression: "neutre",
            affinity: 1,
            minutes: 1,
          },
        ],
      },
    ],
  };
}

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
  const endingComputedRef = useRef(false);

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
  /** Mini-jeu ouvert (catalogue `ACTIVITIES`). */
  const [activity, setActivity] = useState<ActivityId | null>(null);
  /** Derniere replique ambiante servie (evite les repetitions). */
  const lastIdleLineRef = useRef<string | null>(null);
  /**
   * Miroirs synchrones de `storyOpen` / `activity`.
   *
   * `resumeEngine` est memoise sans dependance et sert de point de sortie
   * commun a tous les panneaux : il doit connaitre l'etat courant des UI
   * bloquantes pour ne pas re-verrouiller le pointeur par-dessus un panneau
   * encore ouvert (bug du crosshair qui restait actif derriere la modale).
   */
  const storyOpenRef = useRef(false);
  const activityRef = useRef<ActivityId | null>(null);
  storyOpenRef.current = storyOpen;
  activityRef.current = activity;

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
            // Recalcule phase / tenue / acte a chaque minute de jeu.
            // L'horloge est plafonnee tant qu'une decision d'acte est en
            // attente : sinon le beat (petit-dejeuner, dejeuner…) expirait
            // pendant la flanerie et disparaissait du recapitulatif.
            const s = gameStore.state;
            const capped = clampClockToPendingBeat(s, minutes);
            gameStore.setClock(capped);
            if (capped !== minutes) {
              engineRef.current?.setClockMinutes(capped);
            }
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
    // Le temps ne doit pas s'ecouler pendant l'ecran d'accueil.
    engine.setPaused(true);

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
        // Nouvelle partie : etat complet remis a zero (pas seulement l'heure).
        gameStore.patch({
          ...createInitialState(),
          started: true,
          clockMinutes: DAY_START_MINUTES,
        });
        engine.setPlayer(START_POSITION);
        engine.setCleaPosition(START_POSITION.x - 2, START_POSITION.z - 2);
        engine.setClockMinutes(DAY_START_MINUTES);
        engine.setOutfit("jour");
        engine.setExpression("sourire");
      }

      gameStore.patch({ started: true, paused: false });
      engine.setPaused(false);

      // Capture souris : doit rester dans le geste utilisateur (avant tout await).
      // Sauf si une decision d'acte est deja en attente (c'est le cas a 09:00) :
      // le panneau de choix s'ouvre aussitot et la souris doit rester libre.
      if (nextBeat(gameStore.state)) {
        engine.setPointerLockEnabled(false);
      } else {
        engine.setPointerLockEnabled(true);
        engine.requestPointerLock();
      }

      // L'audio ne peut demarrer qu'apres un geste utilisateur.
      const ambience = ambienceRef.current;
      if (ambience) {
        ambience.setMuted(muted);
        if (!ambience.isStarted) {
          await ambience.start();
          engine.setAmbience(ambience);
        }
      }
    },
    [muted]
  );

  /* --- Dialogues --------------------------------------------------- */
  const openDialogueFor = useCallback((poi: Poi) => {
    const script = DIALOGUES[poi.id] ?? fallbackScriptFor(poi);
    const engine = engineRef.current;
    // Aligne le modele 3D sur l'expression affichee dans le portrait.
    engine?.setExpression(gameStore.state.cleaExpression);
    engine?.setCleaTalking(true);
    engine?.setPaused(true);
    engine?.setPointerLockEnabled(false);
    gameStore.patch({ dialogueOpen: true });
    setDialogue(script);
  }, []);

  const openFreeTalk = useCallback(() => {
    const engine = engineRef.current;
    engine?.setExpression(gameStore.state.cleaExpression);
    engine?.setCleaTalking(true);
    engine?.setPaused(true);
    engine?.setPointerLockEnabled(false);
    gameStore.patch({ dialogueOpen: true });

    // Dialogue contextuel : quartier courant + repas de midi + heure + objets,
    // plus les activites debloquees (sinon « Discuter » etait un cul-de-sac).
    const p = engine?.getPlayer();
    const district = p ? districtAt(p.x, p.z) : null;
    const poiId = engine?.getCurrentPoi()?.id ?? null;
    const activities = availableActivities(gameStore.state, poiId).slice(0, 3);
    setDialogue(buildFreeTalkScript(gameStore.state, district, activities));
  }, []);

  /** Ouvre un mini-jeu (catalogue `ACTIVITIES`). */
  const openActivity = useCallback((id: ActivityId) => {
    const engine = engineRef.current;
    engine?.setPaused(true);
    engine?.setPointerLockEnabled(false);
    gameStore.patch({ dialogueOpen: false });
    setDialogue(null);
    setActivity(id);
  }, []);

  /**
   * Applique le resultat d'un mini-jeu : jauges, drapeaux, photo, horloge.
   * C'est le point d'entree unique de tous les `ActivityOutcome`.
   */
  const applyActivityOutcome = useCallback((outcome: ActivityOutcome) => {
    const engine = engineRef.current;

    gameStore.applyDeltas({
      affinity: outcome.affinity,
      romance: outcome.romance,
      complicity: outcome.complicity,
      energy: outcome.energy,
      hunger: outcome.hunger,
      budget: outcome.budget,
      souvenirs: outcome.souvenirs,
      minutes: outcome.minutes,
    });

    const patch: Partial<GameState> = {};
    if (outcome.flags) patch.flags = { ...gameStore.state.flags, ...outcome.flags };
    if (typeof outcome.quizScore === "number") patch.quizScore = outcome.quizScore;
    if (Object.keys(patch).length > 0) gameStore.patch(patch);

    if (outcome.expression) {
      gameStore.setExpression(outcome.expression);
      engine?.setExpression(outcome.expression);
    }

    if (outcome.photo) {
      const clock = gameStore.state.clockMinutes;
      gameStore.addPhoto({
        id: `photo-act-${clock}-${gameStore.state.photos.length}`,
        title: outcome.photo.title,
        place: gameStore.state.currentPoi
          ? (POI_BY_ID[gameStore.state.currentPoi]?.name ?? "Nice")
          : "Nice",
        clock,
        caption: outcome.photo.caption,
        hue: (gameStore.state.photos.length * 47 + 18) % 360,
      });
    }

    engine?.setClockMinutes(gameStore.state.clockMinutes);
    engine?.setOutfit(gameStore.state.cleaOutfit);
    ambienceRef.current?.chime();
  }, []);

  /**
   * Relance la balade : unpause + recapture souris, sauf si un panneau
   * bloquant est encore ouvert (dialogue, carte, album, pause).
   */
  const resumeEngine = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const s = gameStore.state;
    if (s.dialogueOpen || s.bigMapOpen || s.albumOpen || s.paused || s.ending) return;
    // Une decision d'acte ou un mini-jeu encore ouvert garde la souris libre.
    if (storyOpenRef.current || activityRef.current) return;
    engine.setPaused(false);
    engine.setPointerLockEnabled(true);
    engine.requestPointerLock();
  }, []);

  const closeActivity = useCallback(() => {
    setActivity(null);
    activityRef.current = null;
    resumeEngine();
  }, [resumeEngine]);

  const closeDialogue = useCallback(() => {
    const engine = engineRef.current;
    engine?.setCleaTalking(false);
    gameStore.patch({ dialogueOpen: false });
    setDialogue(null);
    resumeEngine();
  }, [resumeEngine]);

  const handleChoice = useCallback(
    (choice: DialogueChoice) => {
      const engine = engineRef.current;

      // `choice.next` non resolu par le panneau (noeud inconnu du script) :
      // on tente un beat (`BEAT_BY_ID`) puis un POI, avant de fermer.
      if (choice.next) {
        const beat = BEAT_BY_ID[choice.next];
        if (beat) {
          // Le beat cible devient la decision en cours : on ouvre le panneau.
          setDialogue(null);
          gameStore.patch({ dialogueOpen: false });
          setStoryDismissed(null);
          setStoryOpen(true);
          storyOpenRef.current = true;
          engine?.setCleaTalking(false);
          engine?.setPaused(true);
          engine?.setPointerLockEnabled(false);
          return;
        }
        const poiScript = DIALOGUES[choice.next];
        if (poiScript) {
          setDialogue(poiScript);
          return;
        }
      }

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

      // L'horloge a deja avance via applyDeltas : on synchronise le moteur
      // (le double comptage d'avant rallongeait la journee deux fois).
      engine?.setClockMinutes(gameStore.state.clockMinutes);
      engine?.setOutfit(gameStore.state.cleaOutfit);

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
        gameStore.setClock(DAY_END_MINUTES);
        endingComputedRef.current = true;
        gameStore.patch({ ending: computeEnding(gameStore.state) });
        engine?.setClockMinutes(DAY_END_MINUTES);
        engine?.setOutfit(gameStore.state.cleaOutfit);
      }

      // Affiche la reponse de Cléa comme un toast prolonge.
      gameStore.toast(`Cléa : ${choice.reply}`);

      // Mini-jeu demande par le choix : on enchaine dessus au lieu de fermer.
      if (choice.activity) {
        openActivity(choice.activity);
        return;
      }

      closeDialogue();
    },
    [dialogue, closeDialogue, openActivity]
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
      }
      gameStore.patch(patch);

      // Le choix ne porte QUE sur le créneau en cours : l'horloge n'avance que
      // des minutes consommées par l'option, bornées à la fin de l'acte. On ne
      // saute plus au début de l'acte suivant (cela enchaînait tous les choix
      // de la journée d'un bloc). `setClock` recalcule phase / tenue / acte.
      if (pendingBeat) {
        gameStore.setClock(
          clockAfterBeat(pendingBeat, gameStore.state.clockMinutes, before.clockMinutes)
        );
      }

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
      // Miroir synchrone : `resumeEngine` lit la ref, pas le state React.
      storyOpenRef.current = false;
      setStoryDismissed(null);

      // Le beat porte une activite : on enchaine sur le mini-jeu.
      if (option.activity) {
        openActivity(option.activity);
        return;
      }

      // Le créneau est joué : on rend la main au joueur. Le panneau suivant ne
      // s'ouvrira que lorsque l'horloge atteindra l'acte suivant (voir
      // `clockAfterBeat`), et non plus dans la foulee.
      if (!nextBeat(gameStore.state)) resumeEngine();
    },
    [pendingBeat, resumeEngine, openActivity]
  );

  // Ouvre automatiquement le panneau quand un beat devient disponible.
  useEffect(() => {
    if (!state.started || showIntro || state.ending) return;
    if (!pendingBeat) return;
    if (pendingBeat.id === storyDismissed) return;
    if (state.dialogueOpen || state.bigMapOpen || state.albumOpen || activity) return;
    setStoryOpen(true);
    engineRef.current?.setPaused(true);
    // Souris libre tant que le panneau de choix est ouvert (et pas seulement
    // deverrouillee une fois : sinon un clic sur le canvas la recapturait).
    engineRef.current?.setPointerLockEnabled(false);
  }, [
    pendingBeat,
    state.started,
    showIntro,
    state.ending,
    state.dialogueOpen,
    state.bigMapOpen,
    state.albumOpen,
    storyDismissed,
    activity,
  ]);

  /**
   * Répliques ambiantes de Cléa (`IDLE_LINES`) pendant la promenade.
   *
   * Servies toutes les `IDLE_LINE_INTERVAL_SECONDS` quand le joueur marche
   * sans panneau ouvert : c'est ce qui donne l'impression qu'elle est là.
   */
  useEffect(() => {
    if (!state.started || showIntro || state.ending) return;
    if (state.paused || state.dialogueOpen || state.bigMapOpen || state.albumOpen) return;
    if (storyOpen || activity) return;

    const timer = window.setInterval(() => {
      const s = gameStore.state;
      if (s.paused || s.dialogueOpen || s.bigMapOpen || s.albumOpen || s.ending) return;
      const line = pickIdleLine(
        Math.floor(s.clockMinutes) + s.visited.length,
        lastIdleLineRef.current
      );
      if (!line) return;
      lastIdleLineRef.current = line;
      gameStore.toast(`Cléa : ${line}`);
      gameStore.setExpression("reveuse");
      engineRef.current?.setExpression("reveuse");
    }, IDLE_LINE_INTERVAL_SECONDS * 1000);

    return () => window.clearInterval(timer);
  }, [
    state.started,
    showIntro,
    state.ending,
    state.paused,
    state.dialogueOpen,
    state.bigMapOpen,
    state.albumOpen,
    storyOpen,
    activity,
  ]);

  // Dénouement : calcule la fin une seule fois quand la journée est finie.
  useEffect(() => {
    if (!state.started) return;
    if (state.clockMinutes < DAY_END_MINUTES) return;
    if (endingComputedRef.current) return;
    endingComputedRef.current = true;
    const ending = computeEnding(gameStore.state);
    gameStore.patch({ ending });
    engineRef.current?.setPaused(true);
    engineRef.current?.setPointerLockEnabled(false);
  }, [state.started, state.clockMinutes]);

  const closeStory = useCallback(() => {
    setStoryOpen(false);
    storyOpenRef.current = false;
    setStoryDismissed(pendingBeat?.id ?? null);
    resumeEngine();
  }, [pendingBeat, resumeEngine]);

  const handleRestart = useCallback(() => {
    gameStore.clearSave();
    endingComputedRef.current = false;
    gameStore.patch({
      ...createInitialState(),
      started: true,
      clockMinutes: DAY_START_MINUTES,
    });
    const engine = engineRef.current;
    if (engine) {
      engine.setPlayer(START_POSITION);
      engine.setCleaPosition(START_POSITION.x - 2, START_POSITION.z - 2);
      engine.setClockMinutes(DAY_START_MINUTES);
      engine.setOutfit("jour");
      engine.setExpression("sourire");
      engine.setCleaTalking(false);
      engine.setPaused(false);
      // 09:00 : la decision du premier acte est en attente, donc le panneau
      // s'ouvre tout de suite et la souris doit rester libre.
      engine.setPointerLockEnabled(false);
    }
    setStoryOpen(false);
    storyOpenRef.current = false;
    setStoryDismissed(null);
    setHasSave(false);
  }, []);

  /* --- Actions HUD ------------------------------------------------ */
  const handleInteract = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    // On passe par le moteur : il resout le POI courant et dispatche vers
    // `onInteract` (meme chemin que la touche E et le clic dans le jeu).
    if (engine.getCurrentPoi()) {
      engine.interact();
      return;
    }
    gameStore.toast("Rien à proximité. Suis les marqueurs dorés.");
  }, []);

  /**
   * Déclenche directement l'activité du POI courant (touche A / bouton HUD).
   * Les POI d'activité (jumelles, fleuriste, glacier, photographe…) ont
   * maintenant un mini-jeu dédié au lieu d'un simple dialogue générique.
   */
  const handleActivity = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const poi = engine.getCurrentPoi();
    const id = poi ? activityForPoi(poi.id) : null;
    if (id) {
      openActivity(id);
      return;
    }
    const available = availableActivities(gameStore.state, poi?.id ?? null);
    if (available.length > 0) {
      openActivity(available[0]);
      return;
    }
    gameStore.toast("Aucune activité ici. Cherche les jumelles, le glacier, le fleuriste…");
  }, [openActivity]);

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
    engine.setPointerLockEnabled(!paused);
    if (!paused) engine.requestPointerLock();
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
    engine?.setPointerLockEnabled(false);
    gameStore.patch({ bigMapOpen: true });
  }, []);

  const handleCloseMap = useCallback(() => {
    gameStore.patch({ bigMapOpen: false });
    resumeEngine();
  }, [resumeEngine]);

  const handleToggleDrag = useCallback(() => {
    const next = !dragMode;
    setDragMode(next);
    const engine = engineRef.current;
    engine?.setDragMode(next);
    if (!next) engine?.requestPointerLock();
  }, [dragMode]);

  const handleToggleAlbum = useCallback(() => {
    const open = !gameStore.state.albumOpen;
    gameStore.patch({ albumOpen: open });
    const engine = engineRef.current;
    if (open) {
      engine?.setPaused(true);
      engine?.setPointerLockEnabled(false);
    } else {
      resumeEngine();
    }
  }, [resumeEngine]);

  const handleOpenStory = useCallback(() => {
    if (!pendingBeat) {
      gameStore.toast("Rien à décider pour l'instant. Continue la balade.");
      return;
    }
    setStoryDismissed(null);
    setStoryOpen(true);
    storyOpenRef.current = true;
    engineRef.current?.setPaused(true);
    engineRef.current?.setPointerLockEnabled(false);
  }, [pendingBeat]);

  /* --- Raccourcis clavier globaux --------------------------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (showIntro) return;

      const s = gameStore.state;

      // Le denouement est un ecran terminal : aucun raccourci ne s'applique.
      if (s.ending) return;

      if (e.code === "Escape") {
        if (activity) closeActivity();
        else if (dialogue) closeDialogue();
        else if (s.bigMapOpen) handleCloseMap();
        else if (s.albumOpen) handleToggleAlbum();
        else if (storyOpen) closeStory();
        else handlePause();
        return;
      }

      if (e.code === "F5") {
        e.preventDefault();
        handleSave();
        return;
      }

      // Parler a Cléa (ou fermer le dialogue ouvert).
      if (e.code === "KeyC" || e.code === "Tab") {
        e.preventDefault();
        if (activity) return;
        if (dialogue) closeDialogue();
        else if (!s.paused && !storyOpen) openFreeTalk();
        return;
      }

      // Un panneau ouvert (pause, acte, carte, album, mini-jeu) capture le reste.
      if (s.paused || storyOpen || s.bigMapOpen || s.albumOpen || dialogue || activity) return;

      if (e.code === "KeyM") {
        e.preventDefault();
        handleOpenMap();
      } else if (e.code === "KeyE") {
        e.preventDefault();
        handleInteract();
      } else if (e.code === "KeyA") {
        e.preventDefault();
        handleActivity();
      } else if (e.code === "KeyP") {
        e.preventDefault();
        handleToggleAlbum();
      } else if (e.code === "KeyR") {
        e.preventDefault();
        handleOpenStory();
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
    handleActivity,
    handlePause,
    handleSave,
    handleToggleAlbum,
    handleOpenStory,
    storyOpen,
    closeStory,
    activity,
    closeActivity,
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
          onActivity={handleActivity}
          onSave={handleSave}
          onPause={handlePause}
          onMute={handleMute}
          onAlbum={handleToggleAlbum}
          onStory={handleOpenStory}
          hasStory={Boolean(pendingBeat)}
          hasActivity={Boolean(currentPoi && activityForPoi(currentPoi.id))}
          muted={muted}
        />
      )}

      {/* Viseur central — masque des qu'une UI de choix est ouverte, sinon il
          reste affiche par-dessus la modale et laisse croire que la souris
          est encore capturee par le jeu. */}
      {!showIntro &&
        !dialogue &&
        !activity &&
        !state.bigMapOpen &&
        !state.albumOpen &&
        !storyOpen &&
        !state.paused &&
        !state.ending &&
        !error && <div className="dn-crosshair" aria-hidden="true" />}

      {/* Contrôles tactiles (mobile) : joystick + actions */}
      {!error && ready && !showIntro && (
        <TouchControls
          hidden={
            !!dialogue ||
            !!activity ||
            state.bigMapOpen ||
            state.albumOpen ||
            storyOpen ||
            !!state.ending ||
            state.paused
          }
          onMove={(dx, dy) => engineRef.current?.setMoveInput(dx, dy)}
          onSprint={(active) => engineRef.current?.setSprint(active)}
          onInteract={handleInteract}
          onRecall={() => {
            const engine = engineRef.current;
            if (!engine) return;
            engine.recallClea();
            gameStore.toast("Cléa te rejoint.");
          }}
          onTalk={openFreeTalk}
          onActivity={handleActivity}
        />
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
              <div><kbd>R</kbd><span>Décision d'acte</span></div>
              <div><kbd>P</kbd><span>Album souvenir</span></div>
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

      {/* Mini-jeu (catalogue ACTIVITIES) */}
      {activity && (
        <ActivityPanel
          activity={activity}
          state={state}
          onFinish={applyActivityOutcome}
          onClose={closeActivity}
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
          onClose={() => {
            // « Rester encore un peu » : on masque la fin mais la partie reste
            // figee, donc on affiche le menu pause plutot qu'un ecran mort.
            gameStore.patch({ ending: null, paused: true });
            engineRef.current?.setPaused(true);
          }}
        />
      )}

      {/* Pause */}
      {state.paused && !dialogue && !activity && !state.bigMapOpen && !state.albumOpen && !storyOpen && !state.ending && !showIntro && (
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
