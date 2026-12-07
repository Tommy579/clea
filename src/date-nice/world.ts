import * as THREE from "three";
import {
  CollisionWorld,
  JETTY,
  JETTY_DECK_Y,
  SEA_LEVEL,
  WORLD_HALF,
  buildGround,
  buildWater,
  heightAt,
  inBasin,
} from "./terrain";
import {
  createArcade,
  createBellandaTower,
  createBlueChair,
  createBuildingRow,
  createCafeSet,
  createCascade,
  createCathedral,
  createChurch,
  createCrane,
  createFerry,
  createILoveNiceSign,
  createLampPost,
  createMarketStall,
  createPalm,
  createParasol,
  createPergola,
  createPerson,
  createPointu,
  createQuaySlab,
  createRailing,
  createSeagull,
  createStatue,
  createStreetSign,
  createSunFountain,
  createTram,
  createYacht,
  disposePropMaterials,
  groupFootprintsIntoBlocks,
  instanceProps,
  instancePropsMulti,
  mergeGroupByMaterial,
  standardMaterial,
  type BuildingFootprint,
  type InstanceTransform,
} from "./props";
import { POIS, STREET_SIGNS } from "./data";
import {
  asphaltTexture,
  cobbleTexture,
  damierTexture,
  disposeTextureCache,
  flatNormalTexture,
  galetsTexture,
  grassTexture,
  waterNormalTexture,
} from "./textures";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type WorldQuality = "bas" | "moyen" | "eleve";

export interface WaterUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uNight: { value: number };
  uNormalMap: { value: THREE.Texture };
}

interface Boat {
  obj: THREE.Object3D;
  baseY: number;
  phase: number;
  amp: number;
  rotAmp: number;
}

interface Gull {
  obj: THREE.Object3D;
  update: (t: number, phase: number) => void;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  cx: number;
  cz: number;
}

export interface WorldRefs {
  ground: THREE.Mesh;
  water: THREE.Mesh;
  waterUniforms: WaterUniforms;
  lampMaterial: THREE.MeshStandardMaterial;
  tram: THREE.Object3D;
  update: (t: number, dt: number) => void;
  /** Intensite de la nuit (0 = jour, 1 = pleine nuit) : pilote le phare. */
  setNight: (night: number) => void;
  /** Applique un preset de qualite a chaud (props secondaires, particules). */
  setQuality: (quality: WorldQuality) => void;
  dispose: () => void;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const rng = (() => {
  let s = 20260101;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
})();

function rand(a: number, b: number): number {
  return a + rng() * (b - a);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

/** Vrai si l'emplacement est libre (ni eau, ni colline, ni hors monde). */
function isFreeGround(x: number, z: number, margin = 4): boolean {
  if (Math.abs(x) > WORLD_HALF - margin || Math.abs(z) > WORLD_HALF - margin) return false;
  if (inBasin(x, z)) return false;
  if (z > 296) return false;
  if (heightAt(x, z) > 1.5) return false;
  return true;
}

/* ------------------------------------------------------------------ */
/*  Construction du monde                                              */
/* ------------------------------------------------------------------ */

export function buildWorld(
  scene: THREE.Scene,
  collision: CollisionWorld,
  quality: WorldQuality = "moyen"
): WorldRefs {
  const disposables: Array<{ dispose: () => void }> = [];
  const low = quality === "bas";

  /* --- Sol & eau --------------------------------------------------- */
  const ground = buildGround();
  scene.add(ground);

  const waterUniforms: WaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uSunColor: { value: new THREE.Color("#fff2d0") },
    uSkyColor: { value: new THREE.Color("#8fc4e8") },
    uNight: { value: 0 },
    // Vraie carte de normales animee : deux UV derives dans le shader donnent
    // un clapotis fin qui ne se repete pas a l'oeil.
    uNormalMap: { value: waterNormalTexture() ?? flatNormalTexture() },
  };
  const water = buildWater(waterUniforms);
  scene.add(water);
  disposables.push(water.geometry, water.material as THREE.Material);

  /* --- Revêtements de sol (plaques) -------------------------------- */
  const cobble = cobbleTexture();
  const asphalt = asphaltTexture();
  const damier = damierTexture();
  const galets = galetsTexture();
  const grass = grassTexture();

  const overlay = (
    x: number,
    z: number,
    w: number,
    d: number,
    tex: THREE.Texture | null,
    color: string,
    y = 0.06
  ) => {
    // `map` n'est ajoute que si la texture existe : sinon three loggue
    // « parameter 'map' has value of undefined ».
    const mat = standardMaterial({
      color: new THREE.Color(color),
      roughness: 0.95,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      map: tex ?? undefined,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    disposables.push(mesh.geometry, mat);
    return mesh;
  };

  // Vieux-Nice : pavés.
  overlay(-10, 190, 230, 200, cobble, "#a89e90");
  // Cours Saleya.
  overlay(-10, 240, 210, 26, cobble, "#b5aa98", 0.08);
  // Place Masséna : damier.
  overlay(-280, 40, 96, 96, damier, "#ffffff", 0.09);
  // Place Garibaldi.
  overlay(330, -80, 84, 84, cobble, "#b0a696", 0.08);
  // Place du Pin.
  overlay(250, -20, 56, 56, cobble, "#a89e90", 0.08);
  // Place Rossetti.
  overlay(60, 150, 44, 44, cobble, "#b0a696", 0.08);
  // Promenade des Anglais.
  overlay(-250, 292, 700, 18, asphalt, "#8d8a84", 0.07);
  // Quai des États-Unis / Rauba-Capèu.
  overlay(60, 292, 220, 18, cobble, "#b8b0a2", 0.07);
  // Plage de galets.
  overlay(-250, 322, 700, 44, galets, "#a89e8e", 0.05);
  // Coulée Verte.
  overlay(-180, -80, 60, 220, grass, "#7a9a58", 0.05);
  // Miroir d'eau.
  overlay(-200, -40, 26, 26, null, "#9fc4d0", 0.1);
  // Boulevard Jean Jaurès (tram).
  overlay(0, -115, 1200, 14, asphalt, "#6f6c66", 0.07);
  // Rue Bonaparte.
  overlay(230, 20, 14, 120, cobble, "#a89e90", 0.08);

  /* --- Quais du port ----------------------------------------------- */
  const quayMat = "#b8b0a2";
  const quays: Array<[number, number, number, number]> = [
    // Quai Lunel (ouest)
    [332, 225, 26, 180],
    // Quai de la Douane (est)
    [588, 225, 26, 180],
    // Quai des Deux Emmanuel (nord)
    [460, 127, 230, 16],
  ];
  for (const [x, z, w, d] of quays) {
    const slab = createQuaySlab(w, d, quayMat);
    // Surface du quai au niveau du sol (0.4 m de haut dans la fabrique) :
    // sinon le player marche 40 cm sous la dalle.
    slab.position.set(x, -0.37, z);
    scene.add(slab);
    disposables.push(slab.geometry, slab.material as THREE.Material);
  }

  // Garde-corps le long des quais (chacun est fusionne en 1 seul mesh).
  const railWest = createRailing(180);
  railWest.rotation.y = Math.PI / 2;
  railWest.position.set(345, 0.4, 225);
  scene.add(railWest);
  const railEast = createRailing(180);
  railEast.rotation.y = Math.PI / 2;
  railEast.position.set(575, 0.4, 225);
  scene.add(railEast);
  const railNorth = createRailing(230);
  railNorth.position.set(460, 0.4, 135);
  scene.add(railNorth);

  /* --- Jetée & phare ----------------------------------------------- */
  const jettyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.5, JETTY.z1 - JETTY.z0),
    standardMaterial({ color: new THREE.Color("#b4ab9c"), roughness: 0.95 })
  );
  jettyDeck.position.set(
    (JETTY.x0 + JETTY.x1) / 2,
    JETTY_DECK_Y - 0.25,
    (JETTY.z0 + JETTY.z1) / 2
  );
  jettyDeck.receiveShadow = true;
  scene.add(jettyDeck);
  disposables.push(jettyDeck.geometry, jettyDeck.material as THREE.Material);

  for (const x of [JETTY.x0 + 0.4, JETTY.x1 - 0.4]) {
    const rail = createRailing(JETTY.z1 - JETTY.z0);
    rail.rotation.y = Math.PI / 2;
    rail.position.set(x, JETTY_DECK_Y, (JETTY.z0 + JETTY.z1) / 2);
    scene.add(rail);
  }

  /* --- Phare vert et blanc au bout de la jetée --------------------- */
  const lighthouse = new THREE.Group();
  lighthouse.name = "lighthouse";

  const towerMat = standardMaterial({ color: new THREE.Color("#e8e6dc"), roughness: 0.8 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 9, 12), towerMat);
  tower.position.y = 4.5;
  tower.castShadow = true;
  lighthouse.add(tower);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.42, 1.4, 12),
    standardMaterial({ color: new THREE.Color("#2f8f6b"), roughness: 0.7 })
  );
  band.position.y = 5.4;
  lighthouse.add(band);

  // Verre de la lanterne : materiau dedie, anime la nuit (pulsation).
  const lampRoomMat = standardMaterial({
    color: new THREE.Color("#fff2c0"),
    emissive: new THREE.Color("#ffd27a"),
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1.2, 10), lampRoomMat);
  lampRoom.position.y = 9.6;
  lighthouse.add(lampRoom);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 1.4, 12),
    standardMaterial({ color: new THREE.Color("#2f8f6b"), roughness: 0.6 })
  );
  cap.position.y = 10.9;
  lighthouse.add(cap);

  lighthouse.position.set(398, JETTY_DECK_Y, 348);
  scene.add(lighthouse);
  collision.addRect(398, 348, 4, 4, 12);

  // Faisceau rotatif : cone additif transparent, invisible de jour. C'est un
  // mesh (pas un SpotLight) : cout GPU negligeable, pas de shadow map en plus.
  const beamPivot = new THREE.Group();
  beamPivot.position.set(398, JETTY_DECK_Y + 9.6, 348);
  const beamMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffe9a8"),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.ConeGeometry(5.5, 70, 14, 1, true);
  // Le cone pointe par defaut vers +Y : on le couche vers +Z puis on l'oriente
  // depuis le pivot (rotation Y = balayage).
  beamGeo.rotateX(Math.PI / 2);
  beamGeo.translate(0, 0, 35);
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beamPivot.add(beam);
  scene.add(beamPivot);
  disposables.push(beamGeo, beamMat);

  // Halo au pied du phare (tache de lumiere sur la jetee).
  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffe9a8"),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloGeo = new THREE.CircleGeometry(9, 24);
  const halo = new THREE.Mesh(haloGeo, haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(398, JETTY_DECK_Y + 0.06, 348);
  scene.add(halo);
  disposables.push(haloGeo, haloMat);

  /* --- Bâtiments --------------------------------------------------- */
  const buildingGroup = new THREE.Group();
  buildingGroup.name = "buildings";
  scene.add(buildingGroup);

  const allFootprints: BuildingFootprint[] = [];

  /**
   * Rangee de bâtiments le long d'un axe.
   *
   * `createBuildingRow` fusionne toute la rangee en un seul mesh : une rangee
   * de 16 immeubles ne coute plus qu'un objet de scene (au lieu de 48). Les
   * emprises sont accumulees puis regroupees en ilots pour les collisions.
   */
  const row = (
    axis: "x" | "z",
    fixed: number,
    from: number,
    to: number,
    spacing: number,
    depth: number,
    minH: number,
    maxH: number,
    awningEvery = 0
  ) => {
    const dir = to > from ? 1 : -1;
    const n = Math.floor(Math.abs(to - from) / spacing);
    if (n <= 0) return;
    const step = dir * spacing;
    const start = from + dir * 0.5 * spacing;
    const { group, footprints } = createBuildingRow(
      axis === "x" ? start : fixed,
      axis === "z" ? start : fixed,
      n,
      {
        axis,
        spacing: step,
        depth,
        minH,
        maxH,
        seed: fixed * 0.37 + from * 0.11 + to * 0.05,
        awningEvery,
        allow: (x, z) => isFreeGround(x, z, 2),
      }
    );
    if (footprints.length === 0) return;
    buildingGroup.add(group);
    allFootprints.push(...footprints);
  };

  // --- Vieux-Nice : rues étroites, immeubles hauts ---
  row("x", 222, -120, 95, 13, 12, 12, 19, 3); // nord du Cours Saleya
  row("x", 258, -120, 95, 13, 12, 12, 18, 4); // sud du Cours Saleya
  row("x", 196, -120, 95, 14, 12, 13, 20, 5);
  row("x", 172, -120, 30, 14, 12, 13, 19, 0);
  row("x", 172, 90, 120, 14, 12, 12, 17, 0);
  row("z", -118, 100, 270, 14, 12, 12, 18, 4);
  row("z", 96, 100, 270, 14, 12, 12, 18, 4);
  row("x", 128, -110, 20, 14, 12, 12, 17, 0);
  row("x", 128, 95, 130, 14, 12, 12, 17, 0);

  // --- Masséna / centre ---
  row("x", 96, -420, -180, 18, 16, 14, 22, 3);
  row("x", -16, -420, -180, 18, 16, 14, 22, 3);
  row("z", -430, -60, 90, 18, 16, 14, 21, 4);
  row("z", -150, -60, 90, 18, 16, 14, 21, 4);
  row("x", 96, -160, -120, 18, 16, 14, 20, 0);

  // --- Garibaldi / Riquier ---
  row("x", -34, 240, 420, 18, 16, 13, 20, 3);
  row("x", -126, 240, 420, 18, 16, 13, 20, 3);
  row("z", 430, -180, -20, 18, 16, 13, 19, 4);
  row("z", 240, -180, -20, 18, 16, 13, 19, 4);

  // --- Quartier du Pin / Rue Bonaparte ---
  row("z", 214, -60, 60, 14, 13, 11, 17, 3);
  row("z", 268, -60, 60, 14, 13, 11, 17, 3);
  row("x", -70, 200, 290, 14, 13, 11, 16, 0);
  row("x", 70, 200, 290, 14, 13, 11, 16, 0);

  // --- Port : façades ocre à volets verts ---
  row("z", 300, 140, 320, 15, 14, 12, 18, 3); // Quai Lunel
  row("z", 620, 140, 320, 15, 14, 12, 18, 3); // Quai de la Douane
  row("x", 100, 350, 580, 16, 14, 12, 17, 3); // Quai des Deux Emmanuel
  row("x", 60, 350, 580, 16, 14, 12, 17, 0); // arrière du port

  // --- Promenade des Anglais : immeubles Belle Époque ---
  row("x", 272, -580, 90, 20, 18, 16, 26, 4);
  row("x", 246, -580, 90, 20, 18, 16, 24, 0);

  // --- Notre-Dame-du-Port : quartier autour ---
  row("x", 20, 380, 560, 18, 16, 12, 18, 0);
  row("z", 360, 20, 110, 18, 16, 12, 18, 0);

  // Collisions : une boite par ilot bâti au lieu d'une par immeuble.
  // (334 boites -> quelques dizaines, et la grille spatiale reste petite.)
  const blocksX = groupFootprintsIntoBlocks(
    allFootprints.filter((f) => f.w >= f.d),
    "x",
    3
  );
  const blocksZ = groupFootprintsIntoBlocks(
    allFootprints.filter((f) => f.w < f.d),
    "z",
    3
  );
  for (const b of [...blocksX, ...blocksZ]) {
    collision.addRect(b.x, b.z, b.w, b.d, b.h);
  }

  /* --- Arcades (Garibaldi, Masséna) -------------------------------- */
  const arcadeG = createArcade(80, 6, "#d9b96c");
  arcadeG.position.set(330, 0, -122);
  scene.add(arcadeG);
  const arcadeM = createArcade(90, 6, "#c98f52");
  arcadeM.position.set(-280, 0, -8);
  scene.add(arcadeM);

  /* --- Monuments --------------------------------------------------- */
  const church = createChurch();
  church.position.set(470, 0, 60);
  church.rotation.y = Math.PI;
  scene.add(church);
  collision.addRect(470, 60, 16, 28, 20);

  const cathedral = createCathedral();
  cathedral.position.set(60, 0, 150);
  cathedral.rotation.y = -Math.PI / 2;
  scene.add(cathedral);
  collision.addRect(60, 150, 32, 20, 24);

  const fountain = createSunFountain();
  fountain.position.set(-280, 0, 40);
  scene.add(fountain);
  collision.addRect(-280, 40, 19, 19, 8);

  const garibaldi = createStatue(4.5, "#4a6b52");
  garibaldi.position.set(330, 0, -80);
  scene.add(garibaldi);
  collision.addRect(330, -80, 4, 4, 8);

  // Tour Bellanda : decalee vers l'ouest pour ne plus chevaucher la cascade
  // (les deux POI etaient a 11 m l'un de l'autre, d'ou un conflit de cible).
  const BELLANDA = { x: 262, z: 262 };
  const bellanda = createBellandaTower();
  bellanda.position.set(BELLANDA.x, heightAt(BELLANDA.x, BELLANDA.z), BELLANDA.z);
  scene.add(bellanda);
  collision.addRect(BELLANDA.x, BELLANDA.z, 10, 10, 20);

  const iLoveNice = createILoveNiceSign();
  iLoveNice.position.set(150, 0, 300);
  iLoveNice.rotation.y = Math.PI;
  scene.add(iLoveNice);

  /* --- Colline du Château : parc, escaliers ------------------------ */

  // Escaliers Lesage : volée de marches qui epouse la pente de la colline
  // (depuis le sud-est, cote Rauba-Capèu). Chaque marche est posee a la
  // hauteur du terrain : pas de rampe flottante ni enterree.
  const stairDir = { x: -0.286, z: -0.958 };
  const stairRot = Math.atan2(-stairDir.z, stairDir.x);
  const stairMat = standardMaterial({
    color: new THREE.Color("#b0a898"),
    roughness: 0.95,
  });
  disposables.push(stairMat);
  const stairGroup = new THREE.Group();
  stairGroup.name = "stairs-lesage";
  for (let i = 0; i < 30; i++) {
    const t = i * 1.15;
    const sx = 247 + stairDir.x * t;
    const sz = 282 + stairDir.z * t;
    const step = new THREE.Mesh(new THREE.BoxGeometry(7, 0.22, 1.3), stairMat);
    step.position.set(sx, heightAt(sx, sz) + 0.11, sz);
    step.rotation.y = stairRot;
    step.castShadow = true;
    step.receiveShadow = true;
    stairGroup.add(step);
  }
  // 30 marches fusionnees en 1 mesh.
  scene.add(mergeGroupByMaterial(stairGroup));

  // Cascade du Château : reculee vers le nord-est pour degager la tour
  // Bellanda et les escaliers Lesage (les trois POI se chevauchaient).
  const CASCADE = { x: 280, z: 220 };
  const cascade = createCascade(low ? 90 : 420);
  const cascadeY = heightAt(CASCADE.x, CASCADE.z);
  cascade.group.position.set(CASCADE.x, cascadeY, CASCADE.z);
  cascade.group.rotation.y = -Math.PI / 2.2;
  scene.add(cascade.group);

  // Belvédère : plateforme + garde-corps.
  const belvedereY = heightAt(215, 185);
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(14, 15, 1, 24),
    standardMaterial({ color: new THREE.Color("#c0b6a2"), roughness: 0.95 })
  );
  platform.position.set(215, belvedereY + 0.4, 185);
  platform.receiveShadow = true;
  scene.add(platform);
  disposables.push(platform.geometry, platform.material as THREE.Material);
  const belRail = createRailing(26);
  belRail.position.set(215, belvedereY + 0.9, 199);
  scene.add(belRail);

  // Ruines du château au sommet (fusionnees en 1 mesh).
  const ruinGroup = new THREE.Group();
  const ruinMat = standardMaterial({ color: new THREE.Color("#a89c84"), roughness: 0.95 });
  disposables.push(ruinMat);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = 215 + Math.cos(a) * 9;
    const z = 185 + Math.sin(a) * 9;
    const ruin = new THREE.Mesh(new THREE.BoxGeometry(3, rand(2, 5), 1.2), ruinMat);
    ruin.position.set(x, heightAt(x, z) + 1.5, z);
    ruin.rotation.y = -a;
    ruin.castShadow = true;
    ruinGroup.add(ruin);
  }
  scene.add(mergeGroupByMaterial(ruinGroup));

  /* --- Panneaux de rue --------------------------------------------- */
  for (const sign of STREET_SIGNS) {
    const s = createStreetSign(sign.name);
    s.position.set(sign.x, heightAt(sign.x, sign.z), sign.z);
    s.rotation.y = sign.rot;
    scene.add(s);
  }

  /* --- Marqueurs de POI (anneaux lumineux au sol) ------------------ */
  const markerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color("#ffd27a"),
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const markerGeo = new THREE.RingGeometry(2.2, 3.0, 32);
  // Un seul InstancedMesh pour les 38 anneaux (au lieu de 38 meshes).
  const markerTransforms: InstanceTransform[] = POIS.map((poi) => ({
    x: poi.x,
    y: heightAt(poi.x, poi.z) + 0.12,
    z: poi.z,
    ry: 0,
  }));
  const markerTemplate = new THREE.Mesh(markerGeo, markerMat);
  markerTemplate.rotation.x = -Math.PI / 2;
  const markerMesh = instanceProps(markerTemplate, markerTransforms);
  markerMesh.name = "poi-markers";
  scene.add(markerMesh);
  disposables.push(markerGeo, markerMat);

  /* --- Groupe des props secondaires (masquable en qualite basse) --- */
  const decorGroup = new THREE.Group();
  decorGroup.name = "decor";
  scene.add(decorGroup);

  /* --- Palmiers (instancies) --------------------------------------- */
  const palmPositions: Array<[number, number, number]> = [];
  // Promenade des Anglais.
  for (let x = -560; x < 90; x += 26) palmPositions.push([x, 284, rand(0.9, 1.25)]);
  // Rauba-Capèu / Quai des États-Unis.
  for (let x = 100; x < 200; x += 24) palmPositions.push([x, 284, rand(0.9, 1.2)]);
  // Port.
  for (let z = 150; z < 310; z += 30) palmPositions.push([338, z, rand(0.85, 1.1)]);
  for (let z = 150; z < 310; z += 30) palmPositions.push([582, z, rand(0.85, 1.1)]);
  // Place Masséna / Coulée Verte.
  for (let i = 0; i < 8; i++) palmPositions.push([-330 + i * 14, 96, rand(0.8, 1.05)]);
  for (let i = 0; i < 10; i++) palmPositions.push([-180 + rand(-20, 20), -180 + i * 20, rand(0.8, 1.1)]);
  // Garibaldi.
  for (let i = 0; i < 6; i++) palmPositions.push([300 + i * 12, -40, rand(0.85, 1.1)]);

  const palmTransforms: InstanceTransform[] = [];
  for (const [x, z, s] of palmPositions) {
    if (!isFreeGround(x, z, 2)) continue;
    palmTransforms.push({ x, y: heightAt(x, z), z, ry: rand(0, Math.PI * 2), s });
  }
  if (palmTransforms.length > 0) {
    const palmTemplate = createPalm(1);
    for (const batch of instancePropsMulti(palmTemplate, palmTransforms)) {
      batch.name = "palms";
      scene.add(batch);
    }
  }

  /* --- Chaises bleues & pergolas ----------------------------------- */
  const chairTransforms: InstanceTransform[] = [];
  for (let i = 0; i < 22; i++) {
    const x = -520 + i * 28 + rand(-4, 4);
    const z = 296 + rand(-1.5, 1.5);
    chairTransforms.push({
      x,
      y: heightAt(x, z),
      z,
      ry: Math.PI + rand(-0.25, 0.25),
    });
  }
  if (chairTransforms.length > 0) {
    const chairTemplate = createBlueChair();
    for (const batch of instancePropsMulti(chairTemplate, chairTransforms)) {
      batch.name = "blue-chairs";
      scene.add(batch);
    }
  }

  const pergolaTransforms: InstanceTransform[] = [];
  for (let i = 0; i < 6; i++) {
    const x = -480 + i * 90;
    pergolaTransforms.push({ x, y: heightAt(x, 288), z: 288 });
  }
  if (pergolaTransforms.length > 0) {
    const pergolaTemplate = createPergola();
    for (const batch of instancePropsMulti(pergolaTemplate, pergolaTransforms)) {
      batch.name = "pergolas";
      decorGroup.add(batch);
    }
  }

  /* --- Lampadaires (instancies, ampoule partagee) ------------------ */
  const lampMat = standardMaterial({
    color: new THREE.Color("#ffe9b0"),
    roughness: 0.3,
    emissive: new THREE.Color("#ffd27a"),
    emissiveIntensity: 0,
  });
  disposables.push(lampMat);

  const lampSpots: Array<[number, number]> = [];
  for (let x = -560; x < 90; x += 44) lampSpots.push([x, 290]);
  for (let x = 100; x < 200; x += 40) lampSpots.push([x, 290]);
  for (let z = 150; z < 310; z += 44) lampSpots.push([340, z]);
  for (let z = 150; z < 310; z += 44) lampSpots.push([580, z]);
  for (let x = -400; x < 90; x += 50) lampSpots.push([x, 200]);
  for (let x = -400; x < 90; x += 50) lampSpots.push([x, 130]);
  for (let i = 0; i < 8; i++) lampSpots.push([-320 + i * 12, 88]);
  for (let i = 0; i < 6; i++) lampSpots.push([300 + i * 14, -46]);
  for (let i = 0; i < 6; i++) lampSpots.push([-180 + rand(-15, 15), -160 + i * 30]);

  const lampTransforms: InstanceTransform[] = [];
  for (const [x, z] of lampSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    lampTransforms.push({ x, y: heightAt(x, z), z, ry: rand(0, Math.PI * 2) });
  }
  if (lampTransforms.length > 0) {
    // L'ampoule partage `lampMat` : un seul materiau anime pour tous les lamps.
    const lampTemplate = createLampPost(lampMat);
    for (const batch of instancePropsMulti(lampTemplate, lampTransforms)) {
      batch.name = "lamp-posts";
      scene.add(batch);
    }
  }

  /* --- Terrasses de cafés ------------------------------------------ */
  const cafeSpots: Array<[number, number]> = [];
  for (let i = 0; i < 8; i++) cafeSpots.push([-100 + i * 22, 232]);
  for (let i = 0; i < 6; i++) cafeSpots.push([-90 + i * 24, 250]);
  for (let i = 0; i < 6; i++) cafeSpots.push([220 + i * 12, -8]);
  for (let i = 0; i < 5; i++) cafeSpots.push([240 + i * 12, -34]);
  for (let i = 0; i < 5; i++) cafeSpots.push([300 + i * 14, -66]);
  for (let i = 0; i < 4; i++) cafeSpots.push([-300 + i * 18, 20]);

  const cafeTransforms: InstanceTransform[] = [];
  for (const [x, z] of cafeSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    cafeTransforms.push({ x, y: heightAt(x, z), z, ry: rand(0, Math.PI * 2) });
  }
  if (cafeTransforms.length > 0) {
    const cafeTemplate = createCafeSet();
    for (const batch of instancePropsMulti(cafeTemplate, cafeTransforms)) {
      batch.name = "cafe-sets";
      decorGroup.add(batch);
    }
  }

  // Parasols : un lot par couleur (3 couleurs au total).
  const parasolColors = ["#e8e0cc", "#d8c8a8", "#c8d8e0"];
  const parasolByColor = new Map<string, InstanceTransform[]>();
  for (const [x, z] of cafeSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    if (rng() <= 0.55) continue;
    const color = pick(parasolColors);
    const px = x + rand(-1, 1);
    const pz = z + rand(-1, 1);
    const list = parasolByColor.get(color) ?? [];
    list.push({ x: px, y: heightAt(px, pz), z: pz });
    parasolByColor.set(color, list);
  }
  for (const [color, transforms] of parasolByColor) {
    const template = createParasol(color);
    for (const batch of instancePropsMulti(template, transforms)) {
      batch.name = "parasols";
      decorGroup.add(batch);
    }
  }

  /* --- Marché du Cours Saleya -------------------------------------- */
  const stallColors = ["#b03a3a", "#2f6b4a", "#c9a227", "#3a5f8f"];
  const produceColors = ["#d94a6a", "#e8c84a", "#8a5ac8", "#4a9a4a", "#e88a3a"];
  for (let i = 0; i < 12; i++) {
    const x = -100 + i * 17;
    const z = 240 + (i % 2 === 0 ? -5 : 5);
    const stall = createMarketStall(stallColors[i % 4], [
      produceColors[i % 5],
      produceColors[(i + 2) % 5],
      produceColors[(i + 3) % 5],
    ]);
    stall.position.set(x, heightAt(x, z), z);
    stall.rotation.y = i % 2 === 0 ? 0 : Math.PI;
    decorGroup.add(stall);
    collision.addRect(x, z, 3.4, 2, 2.4);
  }

  /* --- Bateaux ----------------------------------------------------- */
  const boats: Boat[] = [];

  const addBoat = (obj: THREE.Object3D, x: number, z: number, rotY: number, amp = 0.12) => {
    obj.position.set(x, SEA_LEVEL + 0.1, z);
    obj.rotation.y = rotY;
    scene.add(obj);
    boats.push({ obj, baseY: SEA_LEVEL + 0.1, phase: rand(0, Math.PI * 2), amp, rotAmp: rand(0.01, 0.035) });
  };

  // Pointus le long du Quai Lunel.
  const pointuColors = ["#2f6fb0", "#c0392b", "#e0b23a", "#2f8f6b", "#8a4a9a", "#d97a2a"];
  for (let i = 0; i < 10; i++) {
    const z = 155 + i * 16;
    addBoat(createPointu(pointuColors[i % 6]), 352 + rand(-2, 2), z, Math.PI / 2 + rand(-0.1, 0.1), 0.1);
  }
  // Pointus côté Quai de la Douane.
  for (let i = 0; i < 6; i++) {
    const z = 170 + i * 20;
    addBoat(createPointu(pointuColors[(i + 3) % 6]), 568 + rand(-2, 2), z, -Math.PI / 2 + rand(-0.1, 0.1), 0.1);
  }
  // Yachts au centre du bassin.
  for (let i = 0; i < 5; i++) {
    addBoat(createYacht(), 420 + i * 26, 200 + rand(-10, 10), rand(0, Math.PI * 2), 0.08);
  }
  // Ferry de Corse.
  addBoat(createFerry(), 470, 290, Math.PI, 0.05);
  // Grue historique.
  const crane = createCrane();
  crane.position.set(583, 0.4, 300);
  crane.rotation.y = -Math.PI / 2;
  scene.add(crane);
  collision.addRect(583, 300, 5, 5, 16);

  /* --- Tramway ----------------------------------------------------- */
  const tram = createTram();
  tram.position.set(400, 0.1, -115);
  tram.rotation.y = Math.PI / 2;
  scene.add(tram);

  /* --- Passants (instancies par palette) --------------------------- */
  const shirts = ["#c0392b", "#2f6fb0", "#e8e0cc", "#3a3a3a", "#d9a86c", "#4a8a6a", "#8a4a9a"];
  const pants = ["#2a2a3a", "#4a4a5a", "#8a7a5a", "#1a1a2a", "#6a6a7a"];
  const skins = ["#d8a882", "#b07a52", "#8a5a3a", "#e8c0a0", "#6a4028"];
  const peopleSpots: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) peopleSpots.push([-100 + i * 20, 236]);
  for (let i = 0; i < 6; i++) peopleSpots.push([-90 + i * 24, 246]);
  for (let i = 0; i < 6; i++) peopleSpots.push([220 + i * 14, -14]);
  for (let i = 0; i < 5; i++) peopleSpots.push([-300 + i * 20, 30]);
  for (let i = 0; i < 5; i++) peopleSpots.push([300 + i * 16, -70]);
  for (let i = 0; i < 6; i++) peopleSpots.push([-400 + i * 40, 288]);
  for (let i = 0; i < 4; i++) peopleSpots.push([350 + i * 20, 220]);

  // Un lot d'instances par combinaison de couleurs (au plus 7x5x5, en pratique
  // bien moins) : les passants ne coutent plus qu'une poignee de draw calls.
  const peopleByLook = new Map<string, { shirt: string; pants: string; skin: string; list: InstanceTransform[] }>();
  for (const [x, z] of peopleSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    const shirt = pick(shirts);
    const pant = pick(pants);
    const skin = pick(skins);
    const key = `${shirt}|${pant}|${skin}`;
    const entry = peopleByLook.get(key) ?? { shirt, pants: pant, skin, list: [] };
    entry.list.push({ x, y: heightAt(x, z), z, ry: rand(0, Math.PI * 2) });
    peopleByLook.set(key, entry);
  }
  for (const entry of peopleByLook.values()) {
    const template = createPerson(entry.shirt, entry.pants, entry.skin);
    for (const batch of instancePropsMulti(template, entry.list)) {
      batch.name = "people";
      decorGroup.add(batch);
    }
  }

  /* --- Mouettes ---------------------------------------------------- */
  const gulls: Gull[] = [];
  const gullCount = low ? 5 : 12;
  for (let i = 0; i < gullCount; i++) {
    const { group, update } = createSeagull();
    const cx = rand(-200, 500);
    const cz = rand(150, 340);
    group.position.set(cx, rand(18, 42), cz);
    group.scale.setScalar(rand(1.2, 2.0));
    decorGroup.add(group);
    gulls.push({
      obj: group,
      update,
      radius: rand(30, 90),
      height: rand(18, 42),
      speed: rand(0.15, 0.35),
      phase: rand(0, Math.PI * 2),
      cx,
      cz,
    });
  }

  /* --- Etat de qualite / nuit -------------------------------------- */
  let nightValue = 0;
  let currentQuality: WorldQuality = quality;
  // En qualite basse, les animations secondaires (bateaux, mouettes, reflets)
  // ne tournent qu'une frame sur deux.
  let frame = 0;

  const applyQuality = (q: WorldQuality) => {
    currentQuality = q;
    const isLow = q === "bas";
    // Props secondaires (passants, terrasses, parasols, mouettes) masques :
    // ils ne sont pas necessaires a la lecture de la scene et coutent cher.
    decorGroup.visible = !isLow;
    // Anneaux de POI : gardes (indispensables au gameplay) mais sans pulsation.
    markerMat.opacity = isLow ? 0.45 : 0.55;
  };
  applyQuality(quality);

  /* --- Boucle d'animation ------------------------------------------ */
  const update = (t: number, dt: number) => {
    frame++;
    const isLow = currentQuality === "bas";
    const animateSecondary = !isLow || frame % 2 === 0;

    // Eau : le temps du shader avance toujours (c'est le reflet principal).
    waterUniforms.uTime.value = t;

    // Bateaux : roulis + tangage.
    if (animateSecondary) {
      for (const b of boats) {
        b.obj.position.y = b.baseY + Math.sin(t * 0.9 + b.phase) * b.amp;
        b.obj.rotation.z = Math.sin(t * 0.7 + b.phase) * b.rotAmp;
        b.obj.rotation.x = Math.cos(t * 0.55 + b.phase * 1.3) * b.rotAmp * 0.7;
      }
    }

    // Mouettes : cercles + battement d'ailes.
    if (animateSecondary) {
      for (const g of gulls) {
        const a = t * g.speed + g.phase;
        g.obj.position.set(
          g.cx + Math.cos(a) * g.radius,
          g.height + Math.sin(t * 0.6 + g.phase) * 2.5,
          g.cz + Math.sin(a) * g.radius
        );
        g.obj.rotation.y = -a + Math.PI / 2;
        g.update(t, g.phase);
      }
    }

    // Cascade (particules).
    if (animateSecondary) cascade.update(t);

    // Tramway : va-et-vient le long du boulevard.
    const tramT = (Math.sin(t * 0.06) * 0.5 + 0.5) * 900 - 450;
    tram.position.x = tramT;
    tram.rotation.y = Math.cos(t * 0.06) > 0 ? Math.PI / 2 : -Math.PI / 2;

    // Anneaux de POI : pulsation douce (coupee en qualite basse).
    if (!isLow) markerMat.opacity = 0.35 + Math.sin(t * 2.2) * 0.18;

    /* --- Phare : balayage + pulsation la nuit ---------------------- */
    if (nightValue > 0.02) {
      // Rotation realiste du faisceau (~4 tours/minute).
      beamPivot.rotation.y = t * 0.42;
      // Scintillement : deux sinus deperiodes donnent un clignotement
      // organique plutot qu'une sinusoide pure.
      const flicker =
        0.72 + Math.sin(t * 2.7) * 0.16 + Math.sin(t * 7.3 + 1.1) * 0.08;
      beamMat.opacity = nightValue * 0.30 * flicker;
      haloMat.opacity = nightValue * 0.22 * flicker;
      // La lanterne pulse avec le faisceau.
      lampRoomMat.emissiveIntensity = 0.9 + nightValue * (1.6 + flicker * 1.4);
    } else {
      beamMat.opacity = 0;
      haloMat.opacity = 0;
      lampRoomMat.emissiveIntensity = 0.9;
    }

    void dt;
  };

  const setNight = (night: number) => {
    nightValue = THREE.MathUtils.clamp(night, 0, 1);
    waterUniforms.uNight.value = nightValue;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    // Materiaux partages des props + cache de textures : sans ces deux appels
    // les textures canvas et les materiaux restaient en memoire GPU apres un
    // demontage du composant (fuite a chaque remontage).
    disposePropMaterials();
    disposeTextureCache();
    collision.clear();
  };

  return {
    ground,
    water,
    waterUniforms,
    lampMaterial: lampMat,
    tram,
    update,
    setNight,
    setQuality: applyQuality,
    dispose,
  };
}

/* ------------------------------------------------------------------ */
/*  Ciel (dome gradient)                                               */
/* ------------------------------------------------------------------ */

export function buildSky(): {
  mesh: THREE.Mesh;
  uniforms: {
    uTop: { value: THREE.Color };
    uBottom: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uNight: { value: number };
  };
} {
  const uniforms = {
    uTop: { value: new THREE.Color("#3f7fc4") },
    uBottom: { value: new THREE.Color("#cfe4f2") },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uSunColor: { value: new THREE.Color("#fff2d0") },
    uNight: { value: 0 },
  };

  const geo = new THREE.SphereGeometry(WORLD_HALF * 2.2, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uNight;
      varying vec3 vDir;

      void main() {
        float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uTop, pow(h, 0.85));

        // Halo solaire.
        float sun = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sun, 24.0) * 0.55;
        col += uSunColor * pow(sun, 4.0) * 0.10;

        // Etoiles la nuit.
        if (uNight > 0.05 && vDir.y > 0.05) {
          vec3 d = normalize(vDir);
          float s = fract(sin(dot(floor(d * 220.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          float star = smoothstep(0.9975, 1.0, s);
          col += vec3(star) * uNight * 0.9;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "sky";
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
