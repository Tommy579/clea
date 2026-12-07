import * as THREE from "three";
import { CollisionWorld, SEA_LEVEL, heightAt, isWalkable } from "./terrain";
import { buildSky, buildWorld, type WorldRefs } from "./world";
import {
  animateIdle,
  animateWalk,
  applyExpression,
  applyOutfit,
  createClea,
  lookAtTarget,
  type CleaRig,
} from "./clea";
import {
  POIS,
  POI_BY_ID,
  outfitForMinutes,
  phaseForMinutes,
  CLOCK_MINUTES_PER_SECOND as CLOCK_MINUTES_PER_SECOND_FROM_DATA,
} from "./data";
import type { AmbienceEngine, AmbienceZone } from "./audio";
import type { CleaExpression, Poi } from "./types";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface EngineCallbacks {
  onPoiEnter: (poi: Poi) => void;
  onPoiLeave: () => void;
  onInteract: (poi: Poi | null) => void;
  onClockTick: (minutes: number) => void;
  onAutoSave: () => void;
  onReady: () => void;
  onError: (message: string) => void;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export type Quality = "bas" | "moyen" | "eleve";

/* ------------------------------------------------------------------ */
/*  Constantes de gameplay                                             */
/* ------------------------------------------------------------------ */

const EYE_HEIGHT = 1.68;
const WALK_SPEED = 4.6;
const SPRINT_SPEED = 8.4;
const GRAVITY = 22;
const JUMP_VELOCITY = 7.2;
const PLAYER_RADIUS = 0.42;
const CLEA_RADIUS = 0.4;
const CLEA_FOLLOW_DIST = 2.4;
const CLEA_STOP_DIST = 1.9;
const CLEA_SPEED = 5.4;

/**
 * Minutes de jeu ecoulees par seconde reelle.
 * Derivee de `DAY_LENGTH_MINUTES` (data.ts) : la constante pilote donc
 * reellement la duree de la journee au lieu d'un 0.42 code en dur.
 */
const CLOCK_MINUTES_PER_SECOND = CLOCK_MINUTES_PER_SECOND_FROM_DATA;

/* ------------------------------------------------------------------ */
/*  Moteur                                                             */
/* ------------------------------------------------------------------ */

export class NiceEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();
  private collision = new CollisionWorld();
  private world: WorldRefs;
  private sky: ReturnType<typeof buildSky>;
  private clea: CleaRig;

  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private ambient: THREE.AmbientLight;
  private moon: THREE.DirectionalLight;

  private canvas: HTMLCanvasElement;
  private callbacks: EngineCallbacks;
  private ambience: AmbienceEngine | null = null;

  private raf = 0;
  private running = false;
  private disposed = false;

  /* --- Joueur --- */
  private player: PlayerState = { x: 322, y: 0, z: 268, yaw: Math.PI, pitch: 0 };
  private velocityY = 0;
  private onGround = true;
  /** Etat precedent de la touche saut (front montant). */
  private jumpLatch = false;
  private keys = new Set<string>();
  private pointerLocked = false;
  /** Faux tant qu'une UI bloquante est ouverte : la souris reste libre. */
  private pointerLockEnabled = true;
  private dragMode = false;
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private touchLook = { active: false, id: -1, x: 0, y: 0 };
  /**
   * Entree de deplacement virtuelle (joystick tactile).
   * `dx` = axe lateral (droite positif), `dy` = axe avant (avant positif),
   * chacun dans [-1, 1]. Elle s'additionne au clavier : le doigt gauche peut
   * pousser le joystick pendant que le doigt droit tourne la camera.
   */
  private moveInput = { dx: 0, dy: 0 };
  /** Course tactile (bouton dedie) : equivalente a Maj au clavier. */
  private touchSprint = false;

  /* --- Cléa --- */
  private cleaPos = new THREE.Vector3(320, 0, 264);
  private cleaTarget = new THREE.Vector3(320, 0, 264);
  private cleaYaw = 0;
  private cleaSpeed = 0;
  private cleaExpression: CleaExpression = "sourire";
  private cleaOutfit: "jour" | "soir" | "nuit" = "jour";
  private cleaLookAtPlayer = false;
  private cleaPauseTimer = 0;
  /** Temps passe sans progresser vers sa cible (detection de blocage). */
  private cleaStuckTimer = 0;

  /* --- Etat de jeu --- */
  private clockMinutes = 9 * 60;
  private currentPoi: Poi | null = null;
  private lastClockEmit = 0;
  private autoSaveTimer = 0;
  private stepTimer = 0;
  private idleLineTimer = 0;
  private quality: Quality = "moyen";
  private paused = false;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    quality: Quality = "moyen"
  ) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.quality = quality;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== "bas",
      powerPreference: "high-performance",
      alpha: false,
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, quality === "eleve" ? 2 : quality === "moyen" ? 1.5 : 1)
    );
    this.renderer.shadowMap.enabled = quality !== "bas";
    // PCFSoftShadowMap a ete retire de three r187 : il retombait sur PCF en
    // logguant un avertissement. On utilise PCF + un rayon pour l'adoucir.
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(new THREE.Color("#bcd4e6"), 180, 900);

    this.camera = new THREE.PerspectiveCamera(72, 1, 0.1, 2400);
    this.camera.rotation.order = "YXZ";

    /* --- Ciel --- */
    this.sky = buildSky();
    this.scene.add(this.sky.mesh);

    /* --- Lumières --- */
    this.hemi = new THREE.HemisphereLight(0xbfd8f0, 0x8a7a62, 0.85);
    this.scene.add(this.hemi);

    this.ambient = new THREE.AmbientLight(0xffffff, 0.22);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xfff2d0, 2.1);
    this.sun.position.set(180, 260, 120);
    this.sun.castShadow = quality !== "bas";
    if (this.sun.shadow) {
      const size = quality === "eleve" ? 2048 : 1024;
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.camera.near = 1;
      this.sun.shadow.camera.far = 700;
      const d = 160;
      this.sun.shadow.camera.left = -d;
      this.sun.shadow.camera.right = d;
      this.sun.shadow.camera.top = d;
      this.sun.shadow.camera.bottom = -d;
      this.sun.shadow.bias = -0.0006;
      this.sun.shadow.normalBias = 0.04;
      this.sun.shadow.radius = 2.5;
    }
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.moon = new THREE.DirectionalLight(0x9fb8e0, 0);
    this.moon.position.set(-160, 220, -140);
    this.scene.add(this.moon);

    /* --- Monde --- */
    this.world = buildWorld(this.scene, this.collision, quality);
    this.applyRenderBudget(quality);

    /* --- Cléa --- */
    this.clea = createClea();
    this.scene.add(this.clea.root);

    /* --- Placement initial --- */
    this.player.y = heightAt(this.player.x, this.player.z);
    this.cleaPos.y = heightAt(this.cleaPos.x, this.cleaPos.z);
    this.clea.root.position.copy(this.cleaPos);

    this.resize();
    this.applyTimeOfDay(this.clockMinutes);
    this.bindEvents();

    // Point d'ancrage de diagnostic (tests E2E, inspection manuelle).
    if (typeof window !== "undefined") {
      (window as unknown as { __niceEngine?: NiceEngine }).__niceEngine = this;
    }
  }

  /** Instantane de diagnostic : compte d'objets et positions cles. */
  debugSnapshot(): {
    objects: number;
    meshes: number;
    lights: number;
    collisionBoxes: number;
    clea: { x: number; y: number; z: number };
    player: PlayerState;
    clockMinutes: number;
    currentPoi: string | null;
    waterUniformTime: number;
  } {
    let meshes = 0;
    let lights = 0;
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes++;
      if (o instanceof THREE.Light) lights++;
    });
    return {
      objects: this.scene.children.length,
      meshes,
      lights,
      collisionBoxes: this.collision.count,
      clea: { x: this.cleaPos.x, y: this.cleaPos.y, z: this.cleaPos.z },
      player: { ...this.player },
      clockMinutes: this.clockMinutes,
      currentPoi: this.currentPoi?.id ?? null,
      waterUniformTime: this.world.waterUniforms.uTime.value,
    };
  }

  /* ---------------------------------------------------------------- */
  /*  Cycle de vie                                                    */
  /* ---------------------------------------------------------------- */

  setAmbience(ambience: AmbienceEngine): void {
    this.ambience = ambience;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.timer.connect(document);
    this.timer.reset();
    this.loop();
    this.callbacks.onReady();
  }

  stop(): void {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.dragging = false;
      this.jumpLatch = false;
    } else {
      // Purge le delta accumule pendant la pause : sans `reset()`, le premier
      // `getDelta()` au retour valait toute la duree de la pause (clamp a 50 ms
      // par la boucle, mais l'horloge de jeu sautait quand meme d'un cran).
      this.timer.reset();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.unbindEvents();
    this.timer.dispose();
    if (typeof window !== "undefined") {
      const anchor = window as unknown as { __niceEngine?: NiceEngine };
      if (anchor.__niceEngine === this) delete anchor.__niceEngine;
    }
    this.world.dispose();
    // Le ciel a sa propre geometrie/materiau (hors `world`) : sans ce
    // `dispose()`, chaque montage du fragment laissait fuir un shader.
    this.sky.mesh.geometry.dispose();
    const skyMat = this.sky.mesh.material;
    if (Array.isArray(skyMat)) skyMat.forEach((m) => m.dispose());
    else skyMat.dispose();
    this.scene.traverse((obj) => {
      // Mesh, Points, Line, Sprite : tous portent une geometrie et un materiau.
      const anyObj = obj as unknown as {
        geometry?: THREE.BufferGeometry;
        material?: THREE.Material | THREE.Material[];
      };
      anyObj.geometry?.dispose();
      const mat = anyObj.material;
      if (Array.isArray(mat)) mat.forEach((m) => disposeMaterial(m));
      else if (mat) disposeMaterial(mat);
    });
    this.scene.clear();
    this.renderer.dispose();
    // Force la liberation du contexte WebGL : sans `forceContextLoss`, les
    // navigateurs plafonnent a ~16 contextes et le jeu refusait de redemarrer.
    this.renderer.forceContextLoss?.();
  }

  /* ---------------------------------------------------------------- */
  /*  API de jeu                                                      */
  /* ---------------------------------------------------------------- */

  getPlayer(): PlayerState {
    return { ...this.player };
  }

  getCleaPosition(): { x: number; z: number } {
    return { x: this.cleaPos.x, z: this.cleaPos.z };
  }

  setPlayer(p: PlayerState): void {
    this.player = { ...p };
    this.player.y = Math.max(heightAt(p.x, p.z), p.y);
    this.velocityY = 0;
  }

  setCleaPosition(x: number, z: number): void {
    this.cleaPos.set(x, heightAt(x, z), z);
    this.cleaTarget.copy(this.cleaPos);
    this.clea.root.position.copy(this.cleaPos);
  }

  setClockMinutes(minutes: number): void {
    this.clockMinutes = minutes;
    // Sans ce recalage, un retour en arriere (horloge plafonnee par une
    // decision d'acte en attente) laissait `lastClockEmit` en avance et le
    // moteur n'emettait plus aucun tick avant d'avoir rattrape l'ancienne
    // valeur : le HUD se figeait.
    this.lastClockEmit = minutes;
    this.applyTimeOfDay(minutes);
  }

  setExpression(expr: CleaExpression): void {
    this.cleaExpression = expr;
    // Applique tout de suite : pendant un dialogue le moteur est en pause.
    applyExpression(this.clea, expr, this.timer.getElapsed());
  }

  setOutfit(outfit: "jour" | "soir" | "nuit"): void {
    if (this.cleaOutfit === outfit) return;
    this.cleaOutfit = outfit;
    applyOutfit(this.clea, outfit);
  }

  /** Cléa regarde le joueur (pendant un dialogue). */
  setCleaTalking(talking: boolean): void {
    this.cleaLookAtPlayer = talking;
  }

  /** Fait marcher Cléa vers un point (utilise pour les points d'interet). */
  sendCleaTo(x: number, z: number): void {
    this.cleaTarget.set(x, heightAt(x, z), z);
    this.cleaPauseTimer = 0;
  }

  /**
   * Entree de deplacement virtuelle (joystick tactile).
   * `dx` = axe lateral (droite positif), `dy` = axe avant (avant positif),
   * chacun dans [-1, 1]. Elle s'additionne au clavier.
   */
  setMoveInput(dx: number, dy: number): void {
    this.moveInput.dx = Math.max(-1, Math.min(1, dx));
    this.moveInput.dy = Math.max(-1, Math.min(1, dy));
  }

  /** Course tactile (bouton dedie), equivalente a Maj au clavier. */
  setSprint(active: boolean): void {
    this.touchSprint = active;
  }

  /** Recentre Cléa a cote du joueur. */
  recallClea(): void {
    const behind = new THREE.Vector3(
      this.player.x - Math.sin(this.player.yaw) * 2.2,
      0,
      this.player.z - Math.cos(this.player.yaw) * 2.2
    );
    this.setCleaPosition(behind.x, behind.z);
  }

  setQuality(quality: Quality): void {
    if (this.quality === quality) return;
    this.quality = quality;
    const low = quality === "bas";
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, quality === "eleve" ? 2 : quality === "moyen" ? 1.5 : 1)
    );
    this.renderer.shadowMap.enabled = !low;
    this.sun.castShadow = !low;
    if (this.sun.shadow) {
      const size = quality === "eleve" ? 2048 : 1024;
      if (this.sun.shadow.mapSize.x !== size) {
        this.sun.shadow.mapSize.set(size, size);
        // La shadow map doit etre recreee apres un changement de resolution.
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
    }
    this.applyRenderBudget(quality);
    // Le monde applique son propre budget (props secondaires, particules).
    this.world.setQuality(quality);
  }

  /**
   * Budget de rendu par preset de qualite.
   *
   * En « bas », on ne se contente pas de couper les ombres et le pixelRatio :
   * on rapproche aussi le plan lointain et le brouillard, ce qui reduit
   * drastiquement le nombre d'objets soumis au frustum culling et le cout de
   * remplissage (fill rate) des gros plans de sol et d'eau.
   */
  private applyRenderBudget(quality: Quality): void {
    const fog = this.scene.fog as THREE.Fog | null;
    switch (quality) {
      case "bas":
        this.camera.far = 900;
        if (fog) {
          fog.near = 90;
          fog.far = 620;
        }
        break;
      case "eleve":
        this.camera.far = 2400;
        if (fog) {
          fog.near = 220;
          fog.far = 1100;
        }
        break;
      default: // moyen
        this.camera.far = 1600;
        if (fog) {
          fog.near = 150;
          fog.far = 820;
        }
        break;
    }
    this.camera.updateProjectionMatrix();
  }

  /**
   * Autorise ou interdit la capture du pointeur.
   *
   * Tant qu'une UI de choix (panneau d'acte, dialogue, mini-jeu, carte,
   * album, pause, ecran d'accueil) est ouverte, la souris doit rester libre :
   * on coupe la capture et `requestPointerLock()` devient un no-op, sinon le
   * moindre clic sur le canvas re-verrouillait le curseur par-dessus la
   * modale et rendait les boutons incliquables.
   */
  setPointerLockEnabled(enabled: boolean): void {
    this.pointerLockEnabled = enabled;
    if (!enabled) this.exitPointerLock();
  }

  requestPointerLock(): void {
    if (this.dragMode) return;
    if (!this.pointerLockEnabled) return;
    const el = this.canvas;
    if (document.pointerLockElement === el) return;
    try {
      const result = el.requestPointerLock?.();
      // Chrome renvoie une promesse : refus (iframe, geste manquant) = pas grave.
      if (result && typeof result.catch === "function") result.catch(() => {});
    } catch {
      /* pointer lock indisponible : la camera reste pilotable a la souris glissee */
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  setDragMode(enabled: boolean): void {
    this.dragMode = enabled;
    if (enabled) this.exitPointerLock();
  }

  /* ---------------------------------------------------------------- */
  /*  Evenements                                                      */
  /* ---------------------------------------------------------------- */

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    if (this.paused) return;
    this.keys.add(e.code);
    if (e.code === "Space") e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  /**
   * Perte de focus (alt-tab, changement d'onglet, clic hors fenetre) : les
   * `keyup` ne sont jamais recus, donc les touches restaient « collees » dans
   * le Set et le joueur continuait d'avancer tout seul au retour. On purge.
   */
  private onBlur = () => {
    this.keys.clear();
    this.dragging = false;
    this.jumpLatch = false;
    this.touchLook = { active: false, id: -1, x: 0, y: 0 };
    this.moveInput.dx = 0;
    this.moveInput.dy = 0;
    this.touchSprint = false;
  };

  private onVisibilityChange = () => {
    if (document.hidden) this.onBlur();
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.pointerLocked) {
      this.applyLook(e.movementX * 0.0022, e.movementY * 0.0022);
    } else if (this.dragging) {
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.applyLook(dx * 0.004, dy * 0.004);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.dragMode) {
      if (e.button === 0) {
        this.dragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
      return;
    }
    // Sans pointer lock, un clic sur le canvas relance la capture souris
    // (apres une pause ou un panneau, par exemple).
    if (!this.paused) this.requestPointerLock();
  };

  private onMouseUp = () => {
    this.dragging = false;
  };

  private onTouchStart = (e: TouchEvent) => {
    // Suivi par identifiant : le doigt pose sur le joystick (autre element DOM)
    // ne doit pas empecher le doigt droit de faire tourner la camera. On prend
    // donc le premier doigt non deja suivi, quel que soit le nombre total.
    if (this.touchLook.active) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      this.touchLook = { active: true, id: t.identifier, x: t.clientX, y: t.clientY };
      break;
    }
  };

  private onTouchMove = (e: TouchEvent) => {
    if (!this.touchLook.active) return;
    for (let i = 0; i < e.touches.length; i++) {
      const t = e.touches[i];
      if (t.identifier === this.touchLook.id) {
        const dx = t.clientX - this.touchLook.x;
        const dy = t.clientY - this.touchLook.y;
        this.touchLook.x = t.clientX;
        this.touchLook.y = t.clientY;
        this.applyLook(dx * 0.005, dy * 0.005);
        break;
      }
    }
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (!this.touchLook.active) return;
    // On ne relache que si c'est bien le doigt suivi qui s'est leve.
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.touchLook.id) {
        this.touchLook.active = false;
        this.touchLook.id = -1;
        break;
      }
    }
  };

  private onResize = () => this.resize();

  private onContextMenu = (e: Event) => {
    if (this.dragMode) e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    document.addEventListener("pointerlockchange", this.onPointerLockChange);
    window.addEventListener("mousemove", this.onMouseMove);
    this.canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    this.canvas.addEventListener("touchstart", this.onTouchStart, { passive: true });
    this.canvas.addEventListener("touchmove", this.onTouchMove, { passive: true });
    this.canvas.addEventListener("touchend", this.onTouchEnd);
    window.addEventListener("resize", this.onResize);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
  }

  private unbindEvents(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    document.removeEventListener("pointerlockchange", this.onPointerLockChange);
    window.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("mousedown", this.onMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    this.canvas.removeEventListener("touchstart", this.onTouchStart);
    this.canvas.removeEventListener("touchmove", this.onTouchMove);
    this.canvas.removeEventListener("touchend", this.onTouchEnd);
    window.removeEventListener("resize", this.onResize);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
  }

  private applyLook(dx: number, dy: number): void {
    if (this.paused) return;
    this.player.yaw -= dx;
    this.player.pitch = THREE.MathUtils.clamp(this.player.pitch - dy, -1.35, 1.35);
  }

  private resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent?.clientWidth || window.innerWidth;
    const h = parent?.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  /* ---------------------------------------------------------------- */
  /*  Boucle principale                                               */
  /* ---------------------------------------------------------------- */

  private loop = (timestamp?: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);

    // `Timer.update(timestamp)` : on lui passe l'horodatage rAF pour eviter un
    // appel supplementaire a performance.now() et rester aligne sur le compositeur.
    this.timer.update(timestamp);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();

    if (!this.paused) {
      this.updatePlayer(dt);
      this.updateClea(dt, t);
      this.updateClock(dt);
      this.updatePoi();
      this.updateAmbience();
    }

    this.world.update(t, dt);
    this.updateLighting(t);
    this.updateCamera();

    this.renderer.render(this.scene, this.camera);
  };

  /* ---------------------------------------------------------------- */
  /*  Joueur                                                          */
  /* ---------------------------------------------------------------- */

  private updatePlayer(dt: number): void {
    const k = this.keys;
    const forward =
      (k.has("KeyW") || k.has("ArrowUp") || k.has("KeyZ") ? 1 : 0) -
      (k.has("KeyS") || k.has("ArrowDown") ? 1 : 0);
    const strafe =
      (k.has("KeyD") || k.has("ArrowRight") ? 1 : 0) -
      (k.has("KeyA") || k.has("ArrowLeft") || k.has("KeyQ") ? 1 : 0);

    const sprint = k.has("ShiftLeft") || k.has("ShiftRight") || this.touchSprint;
    const speed = sprint ? SPRINT_SPEED : WALK_SPEED;

    // Direction dans le plan horizontal, relative au lacet.
    const sin = Math.sin(this.player.yaw);
    const cos = Math.cos(this.player.yaw);
    // Clavier + joystick tactile : les deux sources s'additionnent.
    const joyForward = this.moveInput.dy;
    const joyStrafe = this.moveInput.dx;
    let dx = 0;
    let dz = 0;
    if (forward !== 0 || strafe !== 0 || joyForward !== 0 || joyStrafe !== 0) {
      // Avant = -Z local.
      dx = -sin * forward + cos * strafe - sin * joyForward + cos * joyStrafe;
      dz = -cos * forward - sin * strafe - cos * joyForward - sin * joyStrafe;
      const len = Math.hypot(dx, dz);
      if (len > 0) {
        dx /= len;
        dz /= len;
      }
    }

    const moveX = dx * speed * dt;
    const moveZ = dz * speed * dt;

    // Collisions axe par axe (glissement le long des murs).
    const feetY = this.player.y;
    const tryX = this.player.x + moveX;
    if (
      isWalkable(tryX, this.player.z) &&
      !this.collision.hits(tryX, this.player.z, PLAYER_RADIUS, feetY)
    ) {
      this.player.x = tryX;
    }
    const tryZ = this.player.z + moveZ;
    if (
      isWalkable(this.player.x, tryZ) &&
      !this.collision.hits(this.player.x, tryZ, PLAYER_RADIUS, feetY)
    ) {
      this.player.z = tryZ;
    }

    // Saut & gravite (front montant : maintenir Espace ne fait plus rebondir).
    const groundY = heightAt(this.player.x, this.player.z);
    const spaceHeld = k.has("Space");
    if (spaceHeld && !this.jumpLatch && this.onGround) {
      this.velocityY = JUMP_VELOCITY;
      this.onGround = false;
    }
    this.jumpLatch = spaceHeld;

    this.velocityY -= GRAVITY * dt;
    this.player.y += this.velocityY * dt;

    if (this.player.y <= groundY) {
      this.player.y = groundY;
      this.velocityY = 0;
      this.onGround = true;
    }

    // Bruit de pas.
    const moving =
      (forward !== 0 || strafe !== 0 || joyForward !== 0 || joyStrafe !== 0) &&
      this.onGround;
    if (moving) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = sprint ? 0.28 : 0.44;
        this.ambience?.step();
      }
    } else {
      this.stepTimer = 0;
    }
  }

  private updateCamera(): void {
    this.camera.position.set(this.player.x, this.player.y + EYE_HEIGHT, this.player.z);
    this.camera.rotation.set(this.player.pitch, this.player.yaw, 0);
  }

  /* ---------------------------------------------------------------- */
  /*  Cléa                                                            */
  /* ---------------------------------------------------------------- */

  private updateClea(dt: number, t: number): void {
    const px = this.player.x;
    const pz = this.player.z;

    // Cible : derriere/à cote du joueur, legerement decalee.
    const side = new THREE.Vector3(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
    const back = new THREE.Vector3(Math.sin(this.player.yaw), 0, Math.cos(this.player.yaw));
    const desired = new THREE.Vector3(
      px + back.x * CLEA_FOLLOW_DIST + side.x * 0.9,
      0,
      pz + back.z * CLEA_FOLLOW_DIST + side.z * 0.9
    );

    // Si Cléa a une cible explicite (POI), elle y va d'abord.
    const explicit = this.cleaTarget.distanceTo(this.cleaPos) > 0.6;
    const goal = explicit ? this.cleaTarget : desired;

    const toGoal = new THREE.Vector3(goal.x - this.cleaPos.x, 0, goal.z - this.cleaPos.z);
    const dist = toGoal.length();

    const stopDist = explicit ? 0.8 : CLEA_STOP_DIST;

    if (dist > stopDist && this.cleaPauseTimer <= 0) {
      toGoal.normalize();
      const step = Math.min(CLEA_SPEED * dt, dist - stopDist * 0.5);
      const nx = this.cleaPos.x + toGoal.x * step;
      const nz = this.cleaPos.z + toGoal.z * step;

      // Evite les obstacles : si bloque, tente un glissement lateral.
      const feetY = this.cleaPos.y;
      let moved = false;
      if (
        isWalkable(nx, nz) &&
        !this.collision.hits(nx, nz, CLEA_RADIUS, feetY)
      ) {
        this.cleaPos.x = nx;
        this.cleaPos.z = nz;
        moved = true;
      } else {
        const perpX = -toGoal.z;
        const perpZ = toGoal.x;
        const sx = this.cleaPos.x + perpX * step;
        const sz = this.cleaPos.z + perpZ * step;
        if (isWalkable(sx, sz) && !this.collision.hits(sx, sz, CLEA_RADIUS, feetY)) {
          this.cleaPos.x = sx;
          this.cleaPos.z = sz;
          moved = true;
        } else {
          // Contourne par l'autre cote.
          const sx2 = this.cleaPos.x - perpX * step;
          const sz2 = this.cleaPos.z - perpZ * step;
          if (isWalkable(sx2, sz2) && !this.collision.hits(sx2, sz2, CLEA_RADIUS, feetY)) {
            this.cleaPos.x = sx2;
            this.cleaPos.z = sz2;
            moved = true;
          }
        }
      }

      // Detection de blocage : si les trois directions echouent (coin de mur,
      // cible dans l'eau), Cléa restait figee a distance pour toujours et le
      // joueur la perdait definitivement. Apres 1,5 s on abandonne la cible
      // explicite (elle revient vers le joueur) ; apres 4 s on la recentre.
      if (moved) {
        this.cleaStuckTimer = 0;
      } else {
        this.cleaStuckTimer += dt;
        if (this.cleaStuckTimer > 1.5 && explicit) {
          // Cible inatteignable : on la relache, elle reprendra sa place.
          this.cleaTarget.copy(this.cleaPos);
        }
        if (this.cleaStuckTimer > 4) {
          this.cleaStuckTimer = 0;
          this.recallClea();
        }
      }

      // L'animation de marche ne se declenche que si elle avance vraiment.
      this.cleaSpeed = moved ? CLEA_SPEED : 0;
      if (moved) this.cleaYaw = Math.atan2(toGoal.x, toGoal.z);
    } else {
      this.cleaSpeed = 0;
      this.cleaStuckTimer = 0;
      // Regarde le joueur quand elle est arretee.
      const lookYaw = Math.atan2(px - this.cleaPos.x, pz - this.cleaPos.z);
      this.cleaYaw = lerpAngle(this.cleaYaw, lookYaw, 1 - Math.exp(-4 * dt));
    }

    // Suit le relief.
    this.cleaPos.y = heightAt(this.cleaPos.x, this.cleaPos.z);
    this.clea.root.position.copy(this.cleaPos);

    // Orientation douce.
    this.clea.root.rotation.y = this.cleaYaw;

    // Animation.
    if (this.cleaSpeed > 0.1) {
      animateWalk(this.clea, t, this.cleaSpeed);
    } else {
      animateIdle(this.clea, t);
    }

    // Expression + regard.
    applyExpression(this.clea, this.cleaExpression, t);
    if (this.cleaLookAtPlayer) {
      const headWorld = new THREE.Vector3();
      this.clea.head.getWorldPosition(headWorld);
      lookAtTarget(
        this.clea,
        new THREE.Vector3(px, this.player.y + EYE_HEIGHT - 0.15, pz),
        headWorld
      );
    }

    // Tenue selon l'heure : mise a jour uniquement sur changement d'heure.
    this.setOutfit(outfitForMinutes(this.clockMinutes));

    // Pauses occasionnelles quand elle est arrivee.
    if (this.cleaPauseTimer > 0) this.cleaPauseTimer -= dt;
  }

  /* ---------------------------------------------------------------- */
  /*  Horloge                                                         */
  /* ---------------------------------------------------------------- */

  private updateClock(dt: number): void {
    this.clockMinutes = Math.min(23 * 60, this.clockMinutes + dt * CLOCK_MINUTES_PER_SECOND);

    // Emit a chaque minute, et force le dernier tick a 23:00 : sinon le denouement
    // ne se declenchait jamais quand il restait moins d'une minute a courir.
    const reachedEnd = this.clockMinutes >= 23 * 60 && this.lastClockEmit < 23 * 60;
    if (this.clockMinutes - this.lastClockEmit >= 1 || reachedEnd) {
      this.lastClockEmit = this.clockMinutes;
      this.setOutfit(outfitForMinutes(this.clockMinutes));
      this.callbacks.onClockTick(this.clockMinutes);
      this.applyTimeOfDay(this.clockMinutes);
    }

    // Sauvegarde auto toutes les 90 s de jeu.
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer > 90) {
      this.autoSaveTimer = 0;
      this.callbacks.onAutoSave();
    }

    // Lignes d'ambiance si on flane.
    this.idleLineTimer += dt;
    if (this.idleLineTimer > 55) {
      this.idleLineTimer = 0;
      if (this.cleaSpeed < 0.1 && !this.currentPoi) {
        this.cleaExpression = "reveuse";
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Points d'interet                                                */
  /* ---------------------------------------------------------------- */

  /**
   * Selection du POI actif.
   *
   * Regles :
   *  - un POI n'est candidat que si le joueur est dans son rayon ;
   *  - le plus proche gagne, mais on compare des distances *normalisees* par le
   *    rayon (`d / radius`) : un petit POI (escaliers, r=9) ne se fait plus
   *    voler la vedette par un gros POI voisin (belvedere, r=22) des que le
   *    joueur est a peu pres a egale distance ;
   *  - hysteresis : le POI courant est conserve tant qu'un concurrent ne le
   *    bat pas d'au moins 15 %, ce qui evite le clignotement a la frontiere
   *    entre deux zones (cas Tour Bellanda / Cascade / Escaliers).
   */
  private updatePoi(): void {
    let found: Poi | null = null;
    let bestScore = Infinity;
    let currentScore = Infinity;

    for (const poi of POIS) {
      const d = Math.hypot(poi.x - this.player.x, poi.z - this.player.z);
      if (d >= poi.radius) continue;
      const score = d / Math.max(1, poi.radius);
      if (poi.id === this.currentPoi?.id) currentScore = score;
      if (score < bestScore) {
        bestScore = score;
        found = poi;
      }
    }

    // Hysteresis : on ne change de POI que si le nouveau est nettement mieux.
    if (
      this.currentPoi &&
      found &&
      found.id !== this.currentPoi.id &&
      currentScore < Infinity &&
      bestScore > currentScore * 0.85
    ) {
      found = this.currentPoi;
    }

    if (found?.id !== this.currentPoi?.id) {
      this.currentPoi = found;
      if (found) {
        this.callbacks.onPoiEnter(found);
        // Cléa s'arrete au point d'interet.
        this.sendCleaTo(found.x + 1.6, found.z + 1.6);
      } else {
        this.callbacks.onPoiLeave();
      }
    }
  }

  /** Interaction demandee par le joueur (touche E / clic). */
  interact(): void {
    this.callbacks.onInteract(this.currentPoi);
  }

  getCurrentPoi(): Poi | null {
    return this.currentPoi;
  }

  /* ---------------------------------------------------------------- */
  /*  Ambiance sonore                                                 */
  /* ---------------------------------------------------------------- */

  private updateAmbience(): void {
    if (!this.ambience) return;
    const zone = this.zoneFor(this.player.x, this.player.z);
    const night = nightFactor(this.clockMinutes);
    this.ambience.setZone(zone, night);
  }

  private zoneFor(x: number, z: number): AmbienceZone {
    if (z > 285) return "mer";
    if (x > 330 && x < 600 && z > 120 && z < 320) return "port";
    if (heightAt(x, z) > 6) return "colline";
    if (x > -120 && x < 100 && z > 200 && z < 275) return "marche";
    return "ville";
  }

  /* ---------------------------------------------------------------- */
  /*  Lumière / heure                                                 */
  /* ---------------------------------------------------------------- */

  private applyTimeOfDay(minutes: number): void {
    const phase = phaseForMinutes(minutes);
    const night = nightFactor(minutes);

    // Position du soleil : arc est -> ouest.
    const dayT = THREE.MathUtils.clamp((minutes - 9 * 60) / (14 * 60), 0, 1);
    const sunAngle = Math.PI * (0.12 + dayT * 0.76);
    const sunHeight = Math.sin(sunAngle);
    const sunX = Math.cos(sunAngle) * 320;
    const sunY = Math.max(12, sunHeight * 340);
    const sunZ = 120 - dayT * 60;

    this.sun.position.set(sunX, sunY, sunZ);
    this.sun.target.position.set(this.player.x, 0, this.player.z);

    // Couleurs par phase.
    let sunColor = "#fff2d0";
    let sunIntensity = 2.1;
    let hemiSky = "#bfd8f0";
    let hemiGround = "#8a7a62";
    let hemiIntensity = 0.85;
    let ambientIntensity = 0.22;
    let skyTop = "#3f7fc4";
    let skyBottom = "#cfe4f2";
    let fogColor = "#bcd4e6";
    let exposure = 1.05;

    switch (phase) {
      case "matin":
        sunColor = "#ffe8c0";
        sunIntensity = 1.9;
        hemiSky = "#cfe0f0";
        hemiIntensity = 0.9;
        skyTop = "#4a86c8";
        skyBottom = "#dceaf4";
        fogColor = "#c8dce8";
        break;
      case "midi":
        sunColor = "#fffaf0";
        sunIntensity = 2.5;
        hemiSky = "#d0e4f8";
        hemiIntensity = 1.0;
        ambientIntensity = 0.28;
        skyTop = "#2f74c0";
        skyBottom = "#d8ecf8";
        fogColor = "#c0d8e8";
        exposure = 1.0;
        break;
      case "apresmidi":
        sunColor = "#fff0cc";
        sunIntensity = 2.2;
        hemiSky = "#c8dcf0";
        hemiIntensity = 0.9;
        skyTop = "#3f7fc4";
        skyBottom = "#d4e6f2";
        fogColor = "#bcd4e6";
        break;
      case "golden":
        sunColor = "#ffb060";
        sunIntensity = 2.4;
        hemiSky = "#f0c090";
        hemiGround = "#8a6a4a";
        hemiIntensity = 0.75;
        ambientIntensity = 0.2;
        skyTop = "#5a7ab0";
        skyBottom = "#ffc890";
        fogColor = "#e8b890";
        exposure = 1.1;
        break;
      case "crepuscule":
        sunColor = "#ff7a4a";
        sunIntensity = 1.1;
        hemiSky = "#a070a0";
        hemiGround = "#4a3a4a";
        hemiIntensity = 0.5;
        ambientIntensity = 0.16;
        skyTop = "#2a2a5a";
        skyBottom = "#e07a5a";
        fogColor = "#8a6a80";
        exposure = 1.15;
        break;
      default: // nuit
        sunColor = "#8fa8d0";
        sunIntensity = 0.12;
        hemiSky = "#2a3a5a";
        hemiGround = "#1a1a24";
        hemiIntensity = 0.28;
        ambientIntensity = 0.1;
        skyTop = "#050a18";
        skyBottom = "#1a2440";
        fogColor = "#141c30";
        exposure = 1.25;
        break;
    }

    this.sun.color.set(sunColor);
    this.sun.intensity = sunIntensity;
    this.hemi.color.set(hemiSky);
    this.hemi.groundColor.set(hemiGround);
    this.hemi.intensity = hemiIntensity;
    this.ambient.intensity = ambientIntensity;
    this.moon.intensity = night * 0.55;
    this.renderer.toneMappingExposure = exposure;

    (this.scene.fog as THREE.Fog).color.set(fogColor);

    // Ciel.
    this.sky.uniforms.uTop.value.set(skyTop);
    this.sky.uniforms.uBottom.value.set(skyBottom);
    this.sky.uniforms.uSunDir.value.copy(this.sun.position).normalize();
    this.sky.uniforms.uSunColor.value.set(sunColor);
    this.sky.uniforms.uNight.value = night;

    // Eau.
    this.world.waterUniforms.uSunDir.value.copy(this.sun.position).normalize();
    this.world.waterUniforms.uSunColor.value.set(sunColor);
    this.world.waterUniforms.uSkyColor.value.set(skyBottom);
    this.world.waterUniforms.uNight.value = night;

    // Phare : le faisceau et la lanterne ne s'allument que la nuit.
    this.world.setNight(night);

    // Lampadaires : allumes au crepuscule.
    const lampOn = minutes > 19 * 60 + 15 ? 1 : 0;
    this.world.lampMaterial.emissiveIntensity = lampOn * 1.6;
    this.world.lampMaterial.color.set(lampOn ? "#fff0c0" : "#ffe9b0");
  }

  private updateLighting(t: number): void {
    // La cible du soleil suit le joueur pour garder les ombres nettes.
    this.sun.target.position.set(this.player.x, 0, this.player.z);
    this.sun.target.updateMatrixWorld();

    // Scintillement des lampadaires la nuit.
    const night = nightFactor(this.clockMinutes);
    if (night > 0.3) {
      this.world.lampMaterial.emissiveIntensity =
        1.4 + Math.sin(t * 2.3) * 0.12 + Math.sin(t * 5.7) * 0.05;
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Utilitaires                                                        */
/* ------------------------------------------------------------------ */

/** 0 = plein jour, 1 = pleine nuit. */
export function nightFactor(minutes: number): number {
  // 09:00 -> 0, 19:30 -> 0, 21:15 -> 1, 23:00 -> 1
  if (minutes <= 19 * 60 + 30) return 0;
  if (minutes >= 21 * 60 + 15) return 1;
  return (minutes - (19 * 60 + 30)) / (21 * 60 + 15 - (19 * 60 + 30));
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Libere un materiau ET ses textures.
 *
 * `Material.dispose()` ne detruit pas les `Texture` qu'il reference : sans ce
 * parcours, chaque montage/demontage du fragment laissait les CanvasTexture
 * du sol, de l'eau et des props en memoire GPU.
 */
function disposeMaterial(mat: THREE.Material): void {
  const anyMat = mat as unknown as Record<string, unknown>;
  for (const key of Object.keys(anyMat)) {
    const value = anyMat[key];
    if (value instanceof THREE.Texture) value.dispose();
  }
  mat.dispose();
}

/**
 * Position de depart du joueur : sur le Quai Lunel, face au bassin du port
 * (les pointus a gauche, les yachts au fond, la mer a droite).
 */
export const START_POSITION: PlayerState = {
  x: 330,
  y: 0,
  z: 240,
  yaw: -Math.PI / 2,
  pitch: -0.04,
};

export { SEA_LEVEL, POI_BY_ID };
