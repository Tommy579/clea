import * as THREE from "three";
import {
  CollisionWorld,
  HILL,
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
  createBuilding,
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
  createStairs,
  createStatue,
  createStreetSign,
  createSunFountain,
  createTram,
  createYacht,
  pickShutter,
  pickWall,
} from "./props";
import { POIS, STREET_SIGNS } from "./data";
import { asphaltTexture, cobbleTexture, damierTexture, galetsTexture, grassTexture } from "./textures";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export interface WaterUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uNight: { value: number };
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

export function buildWorld(scene: THREE.Scene, collision: CollisionWorld): WorldRefs {
  const disposables: Array<{ dispose: () => void }> = [];

  /* --- Sol & eau --------------------------------------------------- */
  const ground = buildGround();
  scene.add(ground);

  const waterUniforms: WaterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uSunColor: { value: new THREE.Color("#fff2d0") },
    uSkyColor: { value: new THREE.Color("#8fc4e8") },
    uNight: { value: 0 },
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
    const mat = new THREE.MeshStandardMaterial({
      map: tex ?? undefined,
      color: new THREE.Color(color),
      roughness: 0.95,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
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
    slab.position.set(x, 0.2, z);
    scene.add(slab);
    disposables.push(slab.geometry, slab.material as THREE.Material);
  }

  // Garde-corps le long des quais.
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

  /* --- Bâtiments --------------------------------------------------- */
  const buildingGroup = new THREE.Group();
  buildingGroup.name = "buildings";
  scene.add(buildingGroup);

  const addBuilding = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    opts: { awning?: string | null; seed?: number } = {}
  ) => {
    if (!isFreeGround(x, z, 2)) return;
    const seed = opts.seed ?? rand(0, 100);
    const b = createBuilding({
      w,
      d,
      h,
      wall: pickWall(seed),
      shutter: pickShutter(seed),
      awning: opts.awning ?? null,
      seed,
    });
    b.position.set(x, 0, z);
    buildingGroup.add(b);
    collision.addRect(x, z, w, d, h);
  };

  /** Rangee de bâtiments le long d'un axe. */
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
    const n = Math.floor(Math.abs(to - from) / spacing);
    const dir = to > from ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const t = from + dir * (i + 0.5) * spacing;
      const h = rand(minH, maxH);
      const awning =
        awningEvery > 0 && i % awningEvery === 0
          ? pick(["#b03a3a", "#2f6b4a", "#c9a227", "#3a5f8f", "#8a3a6a"])
          : null;
      if (axis === "x") addBuilding(t, fixed, spacing * 0.92, depth, h, { awning });
      else addBuilding(fixed, t, depth, spacing * 0.92, h, { awning });
    }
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

  const bellanda = createBellandaTower();
  bellanda.position.set(270, heightAt(270, 255), 255);
  scene.add(bellanda);
  collision.addRect(270, 255, 10, 10, 20);

  const iLoveNice = createILoveNiceSign();
  iLoveNice.position.set(150, 0, 300);
  iLoveNice.rotation.y = Math.PI;
  scene.add(iLoveNice);

  /* --- Colline du Château : parc, murs, escaliers ------------------ */
  const hillGroup = new THREE.Group();
  scene.add(hillGroup);

  // Murs de soutènement en spirale autour de la colline.
  for (let i = 0; i < 3; i++) {
    const r = HILL.radius * (0.42 + i * 0.2);
    const segs = 26;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const x = HILL.cx + Math.cos(a) * r;
      const z = HILL.cz + Math.sin(a) * r;
      if (inBasin(x, z) || z > 292) continue;
      const y = heightAt(x, z);
      if (y < 1) continue;
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(6, 1.6, 1.2),
        new THREE.MeshStandardMaterial({ color: new THREE.Color("#b0a48c"), roughness: 0.95 })
      );
      wall.position.set(x, y + 0.6, z);
      wall.rotation.y = -a;
      wall.castShadow = true;
      wall.receiveShadow = true;
      hillGroup.add(wall);
    }
  }

  // Escaliers Lesage : montée depuis Rauba-Capèu.
  const stairs = createStairs(30, 8, 0.55, 1.1);
  stairs.position.set(265, 0, 268);
  stairs.rotation.y = Math.PI;
  scene.add(stairs);

  // Cascade du Château.
  const cascade = createCascade();
  const cascadeY = heightAt(280, 250);
  cascade.group.position.set(280, cascadeY, 250);
  cascade.group.rotation.y = -Math.PI / 2.2;
  scene.add(cascade.group);

  // Belvédère : plateforme + garde-corps.
  const belvedereY = heightAt(215, 185);
  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(14, 15, 1, 24),
    new THREE.MeshStandardMaterial({ color: new THREE.Color("#c0b6a2"), roughness: 0.95 })
  );
  platform.position.set(215, belvedereY + 0.4, 185);
  platform.receiveShadow = true;
  scene.add(platform);
  const belRail = createRailing(26);
  belRail.position.set(215, belvedereY + 0.9, 199);
  scene.add(belRail);

  // Ruines du château au sommet.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const x = 215 + Math.cos(a) * 9;
    const z = 185 + Math.sin(a) * 9;
    const ruin = new THREE.Mesh(
      new THREE.BoxGeometry(3, rand(2, 5), 1.2),
      new THREE.MeshStandardMaterial({ color: new THREE.Color("#a89c84"), roughness: 0.95 })
    );
    ruin.position.set(x, heightAt(x, z) + 1.5, z);
    ruin.rotation.y = -a;
    ruin.castShadow = true;
    scene.add(ruin);
  }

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
  for (const poi of POIS) {
    const ring = new THREE.Mesh(markerGeo, markerMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(poi.x, heightAt(poi.x, poi.z) + 0.12, poi.z);
    ring.name = `poi-ring:${poi.id}`;
    scene.add(ring);
  }
  disposables.push(markerGeo, markerMat);

  /* --- Palmiers ---------------------------------------------------- */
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

  for (const [x, z, s] of palmPositions) {
    if (!isFreeGround(x, z, 2)) continue;
    const palm = createPalm(s);
    palm.position.set(x, heightAt(x, z), z);
    palm.rotation.y = rand(0, Math.PI * 2);
    scene.add(palm);
  }

  /* --- Chaises bleues & pergolas ----------------------------------- */
  for (let i = 0; i < 22; i++) {
    const x = -520 + i * 28 + rand(-4, 4);
    const z = 296 + rand(-1.5, 1.5);
    const chair = createBlueChair();
    chair.position.set(x, heightAt(x, z), z);
    chair.rotation.y = Math.PI + rand(-0.25, 0.25);
    scene.add(chair);
  }
  for (let i = 0; i < 6; i++) {
    const x = -480 + i * 90;
    const pergola = createPergola();
    pergola.position.set(x, heightAt(x, 288), 288);
    scene.add(pergola);
  }

  /* --- Lampadaires ------------------------------------------------- */
  const lampMat = new THREE.MeshStandardMaterial({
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

  for (const [x, z] of lampSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    const lamp = createLampPost();
    lamp.position.set(x, heightAt(x, z), z);
    lamp.rotation.y = rand(0, Math.PI * 2);
    // Remplace l'ampoule par le materiau partage (pour l'eclairage nocturne).
    lamp.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === "lamp-bulb") o.material = lampMat;
    });
    scene.add(lamp);
  }

  /* --- Terrasses de cafés ------------------------------------------ */
  const cafeSpots: Array<[number, number]> = [];
  for (let i = 0; i < 8; i++) cafeSpots.push([-100 + i * 22, 232]);
  for (let i = 0; i < 6; i++) cafeSpots.push([-90 + i * 24, 250]);
  for (let i = 0; i < 6; i++) cafeSpots.push([220 + i * 12, -8]);
  for (let i = 0; i < 5; i++) cafeSpots.push([240 + i * 12, -34]);
  for (let i = 0; i < 5; i++) cafeSpots.push([300 + i * 14, -66]);
  for (let i = 0; i < 4; i++) cafeSpots.push([-300 + i * 18, 20]);

  for (const [x, z] of cafeSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    const set = createCafeSet();
    set.position.set(x, heightAt(x, z), z);
    set.rotation.y = rand(0, Math.PI * 2);
    scene.add(set);
    if (rng() > 0.55) {
      const p = createParasol(pick(["#e8e0cc", "#d8c8a8", "#c8d8e0"]));
      p.position.set(x + rand(-1, 1), heightAt(x, z), z + rand(-1, 1));
      scene.add(p);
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
    scene.add(stall);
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
  crane.position.set(596, 0.4, 300);
  crane.rotation.y = -Math.PI / 2;
  scene.add(crane);
  collision.addRect(596, 300, 5, 5, 16);

  /* --- Tramway ----------------------------------------------------- */
  const tram = createTram();
  tram.position.set(400, 0.1, -115);
  tram.rotation.y = Math.PI / 2;
  scene.add(tram);

  /* --- Passants ---------------------------------------------------- */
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

  for (const [x, z] of peopleSpots) {
    if (!isFreeGround(x, z, 2)) continue;
    const p = createPerson(pick(shirts), pick(pants), pick(skins));
    p.position.set(x, heightAt(x, z), z);
    p.rotation.y = rand(0, Math.PI * 2);
    scene.add(p);
  }

  /* --- Mouettes ---------------------------------------------------- */
  const gulls: Gull[] = [];
  for (let i = 0; i < 12; i++) {
    const { group, update } = createSeagull();
    const cx = rand(-200, 500);
    const cz = rand(150, 340);
    group.position.set(cx, rand(18, 42), cz);
    group.scale.setScalar(rand(1.2, 2.0));
    scene.add(group);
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

  /* --- Boucle d'animation ------------------------------------------ */
  const tmpVec = new THREE.Vector3();

  const update = (t: number, dt: number) => {
    waterUniforms.uTime.value = t;

    // Bateaux : roulis + tangage.
    for (const b of boats) {
      b.obj.position.y = b.baseY + Math.sin(t * 0.9 + b.phase) * b.amp;
      b.obj.rotation.z = Math.sin(t * 0.7 + b.phase) * b.rotAmp;
      b.obj.rotation.x = Math.cos(t * 0.55 + b.phase * 1.3) * b.rotAmp * 0.7;
    }

    // Mouettes : cercles + battement d'ailes.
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

    // Cascade.
    cascade.update(t);

    // Tramway : va-et-vient le long du boulevard.
    const tramT = (Math.sin(t * 0.06) * 0.5 + 0.5) * 900 - 450;
    tram.position.x = tramT;
    tram.rotation.y = Math.cos(t * 0.06) > 0 ? Math.PI / 2 : -Math.PI / 2;

    // Anneaux de POI : pulsation douce.
    const pulse = 0.35 + Math.sin(t * 2.2) * 0.18;
    markerMat.opacity = pulse;

    void tmpVec;
    void dt;
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
    collision.clear();
  };

  return {
    ground,
    water,
    waterUniforms,
    lampMaterial: lampMat,
    tram,
    update,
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
