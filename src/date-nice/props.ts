import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { facadeTexture, streetSignTexture, iLoveNiceTexture, shade } from "./textures";

/**
 * Fabriques de props 3D pour Nice.
 *
 * Chaque fonction renvoie un objet pret a poser dans la scene. Les materiaux
 * sont crees a la demande mais les geometries lourdes (palmiers, chaises) sont
 * partagees via des caches module-level.
 */

/* ------------------------------------------------------------------ */
/*  Materiaux partages                                                 */
/* ------------------------------------------------------------------ */

const matCache = new Map<string, THREE.Material>();

/**
 * Retire les cles dont la valeur est `undefined` avant de construire un
 * materiau.
 *
 * three r187 loggue un avertissement par parametre undefined
 * (`THREE.Material: parameter 'map' has value of undefined`). Comme les
 * textures procedurales peuvent valoir `null` (pas de canvas, contexte 2D
 * indisponible), on ne transmet la cle que lorsqu'elle est reellement definie.
 */
export function materialParams<T extends object>(params: T): T {
  for (const key of Object.keys(params) as Array<keyof T>) {
    if (params[key] === undefined) delete params[key];
  }
  return params;
}

/** Materiau standard avec parametres nettoyes (aucun `undefined` transmis). */
export function standardMaterial(
  params: THREE.MeshStandardMaterialParameters
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial(materialParams(params));
}

function standard(
  color: string,
  opts: { rough?: number; metal?: number; emissive?: string; emissiveIntensity?: number } = {}
): THREE.MeshStandardMaterial {
  const key = `std:${color}:${opts.rough ?? 0.8}:${opts.metal ?? 0}:${opts.emissive ?? ""}:${
    opts.emissiveIntensity ?? 0
  }`;
  const hit = matCache.get(key);
  if (hit) return hit as THREE.MeshStandardMaterial;
  const params: THREE.MeshStandardMaterialParameters = {
    color: new THREE.Color(color),
    roughness: opts.rough ?? 0.8,
    metalness: opts.metal ?? 0,
  };
  if (opts.emissive) {
    params.emissive = new THREE.Color(opts.emissive);
    params.emissiveIntensity = opts.emissiveIntensity ?? 1;
  }
  const mat = standardMaterial(params);
  matCache.set(key, mat);
  return mat;
}

export function disposePropMaterials(): void {
  for (const m of matCache.values()) m.dispose();
  matCache.clear();
}

/* ------------------------------------------------------------------ */
/*  Regroupement geometrique (performance)                             */
/* ------------------------------------------------------------------ */

/**
 * Extrait la tranche de triangles correspondant a un groupe de materiaux.
 *
 * La geometrie source est convertie en non-indexee puis les attributs sont
 * decoupes : le resultat ne contient que les sommets reellement utilises (pas
 * de sommets orphelins) et tous les morceaux partagent le meme jeu d'attributs
 * (`position`, `normal`, `uv`), ce qui rend `mergeGeometries` fiable.
 */
function sliceGeometry(
  geo: THREE.BufferGeometry,
  start: number,
  count: number
): THREE.BufferGeometry {
  const src = geo.getIndex() ? geo.toNonIndexed() : geo;
  const out = new THREE.BufferGeometry();
  const vertexCount = src.getAttribute("position")?.count ?? 0;
  const from = Math.max(0, Math.min(start, vertexCount));
  const to = Math.max(from, Math.min(start + count, vertexCount));

  for (const name of ["position", "normal", "uv"]) {
    const attr = src.getAttribute(name);
    if (attr) {
      const itemSize = attr.itemSize;
      const arr = attr.array as ArrayLike<number>;
      const slice = Array.prototype.slice.call(arr, from * itemSize, to * itemSize);
      out.setAttribute(name, new THREE.BufferAttribute(new Float32Array(slice), itemSize));
    } else if (name === "uv") {
      // Certaines geometries n'ont pas d'UV : on en ajoute pour que la fusion
      // ne rejette pas le lot (attributs heterogenes).
      out.setAttribute(
        "uv",
        new THREE.BufferAttribute(new Float32Array((to - from) * 2), 2)
      );
    }
  }
  if (!out.getAttribute("normal")) out.computeVertexNormals();
  return out;
}

/**
 * Fusionne tous les meshes d'un objet en UN seul mesh multi-materiaux.
 *
 * Les geometries sont regroupees par materiau : le mesh final ne contient
 * qu'un groupe par materiau distinct (donc un draw call par materiau) au lieu
 * d'un objet par sous-element. Un palmier passe de 2 objets a 1, une chaise de
 * 7 a 1, un immeuble de 3 a 1, etc. Les transformations locales sont cuites
 * dans la geometrie : le mesh resultant est a l'origine de son parent.
 */
export function mergeGroupByMaterial(root: THREE.Object3D): THREE.Mesh {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const order: THREE.Material[] = [];
  const local = new THREE.Matrix4();
  let castShadow = false;
  let receiveShadow = false;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    castShadow = castShadow || obj.castShadow;
    receiveShadow = receiveShadow || obj.receiveShadow;
    local.multiplyMatrices(rootInv, obj.matrixWorld);

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const geo = obj.geometry;
    const index = geo.getIndex();
    const total = index ? index.count : geo.getAttribute("position").count;
    const groups = geo.groups.length
      ? geo.groups
      : [{ start: 0, count: total, materialIndex: 0 }];

    for (const g of groups) {
      const mat = mats[g.materialIndex] ?? mats[0];
      if (!mat) continue;
      const piece = sliceGeometry(geo, g.start ?? 0, g.count ?? total);
      piece.applyMatrix4(local);
      let list = buckets.get(mat);
      if (!list) {
        list = [];
        buckets.set(mat, list);
        order.push(mat);
      }
      list.push(piece);
    }
  });

  const merged: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  for (const mat of order) {
    const geos = buckets.get(mat) ?? [];
    if (geos.length === 0) continue;
    const geo = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!geo) {
      for (const g of geos) g.dispose();
      continue;
    }
    if (geos.length > 1) for (const g of geos) g.dispose();
    merged.push(geo);
    materials.push(mat);
  }

  let geometry: THREE.BufferGeometry;
  if (merged.length === 0) {
    geometry = new THREE.BufferGeometry();
  } else if (merged.length === 1) {
    geometry = merged[0];
  } else {
    const combined = mergeGeometries(merged, true);
    if (combined) {
      for (const g of merged) g.dispose();
      geometry = combined;
    } else {
      geometry = merged[0];
    }
  }

  const mesh = new THREE.Mesh(geometry, materials.length <= 1 ? materials[0] : materials);
  mesh.name = root.name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export interface InstanceTransform {
  x: number;
  y: number;
  z: number;
  ry?: number;
  s?: number;
}

/**
 * Instancie un prop fusionne sur toutes ses positions (un seul objet GPU pour
 * N exemplaires : palmiers, chaises, lampadaires, terrasses...).
 *
 * Le template doit etre un mesh mono-materiau (issu de `mergeGroupByMaterial`
 * sur un prop qui n'utilise qu'un materiau) : `InstancedMesh` ne gere qu'un
 * materiau par lot.
 */
export function instanceProps(
  template: THREE.Mesh,
  transforms: InstanceTransform[]
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(template.geometry, template.material, transforms.length);
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  transforms.forEach((tr, i) => {
    pos.set(tr.x, tr.y, tr.z);
    quat.setFromAxisAngle(up, tr.ry ?? 0);
    const s = tr.s ?? 1;
    scale.set(s, s, s);
    matrix.compose(pos, quat, scale);
    mesh.setMatrixAt(i, matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = template.castShadow;
  mesh.receiveShadow = template.receiveShadow;
  // La sphere englobante de la geometrie ne couvre pas les instances :
  // on desactive le culling pour ne pas voir les props disparaitre.
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Variante multi-materiaux : instancie un prop dont la geometrie porte des
 * groupes de materiaux (ex. palmier tronc + palmes). Un `InstancedMesh` ne
 * supporte qu'un materiau, donc on cree un lot par materiau et on ne garde que
 * les triangles de ce materiau.
 */
export function instancePropsMulti(
  template: THREE.Mesh,
  transforms: InstanceTransform[]
): THREE.InstancedMesh[] {
  const materials = Array.isArray(template.material)
    ? template.material
    : [template.material];
  if (materials.length <= 1) return [instanceProps(template, transforms)];

  const geo = template.geometry;
  const index = geo.getIndex();
  const total = index ? index.count : (geo.getAttribute("position")?.count ?? 0);
  const groups = geo.groups.length
    ? geo.groups
    : [{ start: 0, count: total, materialIndex: 0 }];

  const byMaterial = new Map<number, THREE.BufferGeometry[]>();
  for (const g of groups) {
    const piece = sliceGeometry(geo, g.start ?? 0, g.count ?? total);
    const matIndex = g.materialIndex ?? 0;
    const list = byMaterial.get(matIndex);
    if (list) list.push(piece);
    else byMaterial.set(matIndex, [piece]);
  }

  const out: THREE.InstancedMesh[] = [];
  for (const [matIndex, pieces] of byMaterial) {
    const merged = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces, false);
    if (pieces.length > 1) for (const p of pieces) p.dispose();
    if (!merged) continue;
    const mat = materials[matIndex] ?? materials[0];
    const batch = new THREE.InstancedMesh(merged, mat, transforms.length);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    transforms.forEach((tr, i) => {
      pos.set(tr.x, tr.y, tr.z);
      quat.setFromAxisAngle(up, tr.ry ?? 0);
      const s = tr.s ?? 1;
      scale.set(s, s, s);
      matrix.compose(pos, quat, scale);
      batch.setMatrixAt(i, matrix);
    });
    batch.instanceMatrix.needsUpdate = true;
    batch.castShadow = template.castShadow;
    batch.receiveShadow = template.receiveShadow;
    batch.frustumCulled = false;
    out.push(batch);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Bâtiments                                                          */
/* ------------------------------------------------------------------ */

export interface BuildingOptions {
  w: number;
  d: number;
  h: number;
  wall: string;
  shutter?: string;
  floors?: number;
  cols?: number;
  balcony?: boolean;
  awning?: string | null;
  roof?: string;
  /** Decalage de la texture pour varier les facades. */
  seed?: number;
}

const WALL_PALETTE = [
  "#d9a86c", // ocre clair
  "#c98f52", // ocre soutenu
  "#b8693f", // terre cuite
  "#a8452f", // rouge pompéien
  "#e0c08a", // creme
  "#cf9b6b",
  "#8f5a3c",
  "#d8b98f",
  "#b04a3a",
  "#e3cfa8",
];

const SHUTTER_PALETTE = ["#2f5d43", "#3c6b4a", "#274d38", "#4a7a55"];

export function pickWall(seed: number): string {
  return WALL_PALETTE[Math.abs(Math.floor(seed)) % WALL_PALETTE.length];
}

export function pickShutter(seed: number): string {
  return SHUTTER_PALETTE[Math.abs(Math.floor(seed * 7)) % SHUTTER_PALETTE.length];
}

export function createBuilding(opts: BuildingOptions): THREE.Mesh {
  const {
    w,
    d,
    h,
    wall,
    shutter = pickShutter(opts.seed ?? 1),
    floors = Math.max(2, Math.round(h / 3.4)),
    cols = Math.max(2, Math.round(w / 3.2)),
    balcony = true,
    awning = null,
    roof = "#8a5a3a",
  } = opts;

  const group = new THREE.Group();

  const tex = facadeTexture({ wall, shutter, floors, cols, balcony, awning });
  const sideTex = facadeTexture({
    wall,
    shutter,
    floors,
    cols: Math.max(2, Math.round(d / 3.2)),
    balcony,
    awning,
  });

  // `map` n'est transmis que si la texture existe : sinon three loggue
  // « parameter 'map' has value of undefined ».
  const wallMat = standardMaterial({
    color: new THREE.Color(wall),
    roughness: 0.92,
    metalness: 0.02,
    map: tex ?? undefined,
  });
  const sideMat = standardMaterial({
    color: new THREE.Color(wall),
    roughness: 0.92,
    metalness: 0.02,
    map: sideTex ?? undefined,
  });
  const roofMat = standard(roof, { rough: 0.85 });

  // Corps : BoxGeometry avec materiaux par face (+X, -X, +Y, -Y, +Z, -Z).
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    [sideMat, sideMat, roofMat, roofMat, wallMat, wallMat]
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Corniche sommitale.
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.5, 0.45, d + 0.5),
    standard(shade(wall, 0.18), { rough: 0.9 })
  );
  cornice.position.y = h + 0.2;
  cornice.castShadow = true;
  group.add(cornice);

  // Toit en tuiles (legerement en pente).
  const roofMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.98, 0.3, d * 0.98),
    standard("#a4553a", { rough: 0.95 })
  );
  roofMesh.position.y = h + 0.5;
  group.add(roofMesh);

  // Corps + corniche + toit fusionnes : 1 objet au lieu de 3.
  return mergeGroupByMaterial(group);
}

/** Emprise au sol d'un bâtiment pose (pour les collisions). */
export interface BuildingFootprint {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

export interface BuildingRowOptions {
  axis: "x" | "z";
  /** Pas entre deux façades (signe = sens de progression). */
  spacing: number;
  depth: number;
  minH: number;
  maxH: number;
  seed: number;
  awningEvery?: number;
  /** Filtre d'implantation : renvoyer false pour sauter un emplacement. */
  allow?: (x: number, z: number) => boolean;
}

/**
 * Rangee de bâtiments le long d'un axe, avec hauteurs variees.
 *
 * Les bâtiments de la rangee sont fusionnes en UN seul mesh multi-materiaux :
 * une rangee de 16 immeubles ne coute plus qu'un objet de scene au lieu de 48
 * (corps + corniche + toit par immeuble). Les emprises sont renvoyees pour que
 * l'appelant pose une collision par ilot plutot qu'une par immeuble.
 */
export function createBuildingRow(
  startX: number,
  startZ: number,
  count: number,
  opts: BuildingRowOptions
): { group: THREE.Group; footprints: BuildingFootprint[] } {
  const group = new THREE.Group();
  const footprints: BuildingFootprint[] = [];
  const step = opts.spacing;
  const w = Math.abs(step) * 0.94;

  for (let i = 0; i < count; i++) {
    const seed = opts.seed + i * 3.7;
    const h = opts.minH + (Math.sin(seed) * 0.5 + 0.5) * (opts.maxH - opts.minH);
    const awning =
      opts.awningEvery && i % opts.awningEvery === 0
        ? ["#b03a3a", "#2f6b4a", "#c9a227", "#3a5f8f"][i % 4]
        : null;
    const x = opts.axis === "x" ? startX + i * step : startX;
    const z = opts.axis === "z" ? startZ + i * step : startZ;
    if (opts.allow && !opts.allow(x, z)) continue;

    const bw = opts.axis === "x" ? w : opts.depth;
    const bd = opts.axis === "x" ? opts.depth : w;
    const b = createBuilding({
      w: bw,
      d: bd,
      h,
      wall: pickWall(seed),
      shutter: pickShutter(seed),
      awning,
      seed,
    });
    b.position.set(x, 0, z);
    group.add(b);
    footprints.push({ x, z, w: bw, d: bd, h });
  }

  return { group, footprints };
}

/**
 * Regroupe des emprises contigues en ilots : une boite de collision par ilot
 * au lieu d'une par immeuble (334 boites -> quelques dizaines).
 */
export function groupFootprintsIntoBlocks(
  footprints: BuildingFootprint[],
  axis: "x" | "z",
  gapTolerance: number
): BuildingFootprint[] {
  if (footprints.length === 0) return [];
  const sorted = [...footprints].sort((a, b) => (axis === "x" ? a.x - b.x : a.z - b.z));
  const blocks: BuildingFootprint[] = [];
  let cur = { ...sorted[0] };

  for (let i = 1; i < sorted.length; i++) {
    const f = sorted[i];
    const curEdge = axis === "x" ? cur.x + cur.w / 2 : cur.z + cur.d / 2;
    const fEdge = axis === "x" ? f.x - f.w / 2 : f.z - f.d / 2;
    if (fEdge - curEdge <= gapTolerance) {
      // Fusion : on etend l'ilot courant.
      if (axis === "x") {
        const minX = Math.min(cur.x - cur.w / 2, f.x - f.w / 2);
        const maxX = Math.max(cur.x + cur.w / 2, f.x + f.w / 2);
        cur.x = (minX + maxX) / 2;
        cur.w = maxX - minX;
        cur.d = Math.max(cur.d, f.d);
        cur.z = (cur.z + f.z) / 2;
      } else {
        const minZ = Math.min(cur.z - cur.d / 2, f.z - f.d / 2);
        const maxZ = Math.max(cur.z + cur.d / 2, f.z + f.d / 2);
        cur.z = (minZ + maxZ) / 2;
        cur.d = maxZ - minZ;
        cur.w = Math.max(cur.w, f.w);
        cur.x = (cur.x + f.x) / 2;
      }
      cur.h = Math.max(cur.h, f.h);
    } else {
      blocks.push(cur);
      cur = { ...f };
    }
  }
  blocks.push(cur);
  return blocks;
}

/* ------------------------------------------------------------------ */
/*  Palmiers                                                           */
/* ------------------------------------------------------------------ */

let palmGeo: { trunk: THREE.BufferGeometry; fronds: THREE.BufferGeometry } | null = null;

function getPalmGeometry() {
  if (palmGeo) return palmGeo;

  // Tronc : cylindre legerement conique et courbe.
  const trunk = new THREE.CylinderGeometry(0.22, 0.42, 8, 8, 6);
  const tp = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tp.count; i++) {
    const y = tp.getY(i);
    const t = (y + 4) / 8;
    tp.setX(i, tp.getX(i) + Math.sin(t * 1.4) * 0.9);
  }
  trunk.computeVertexNormals();

  // Palmes : 9 feuilles aplaties rayonnant depuis le sommet.
  const leaves: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(0.55, 3.6, 1, 4);
    const lp = leaf.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < lp.count; v++) {
      const y = lp.getY(v);
      const t = (y + 1.8) / 3.6;
      // Courbure tombante.
      lp.setZ(v, -Math.pow(t, 2) * 1.5);
      lp.setX(v, lp.getX(v) * (1 - t * 0.75));
    }
    leaf.computeVertexNormals();
    leaf.rotateX(-Math.PI / 2.6);
    leaf.rotateY((i / 9) * Math.PI * 2);
    leaf.translate(0.9, 4.0, 0);
    leaves.push(leaf);
  }
  const fronds = mergeGeometries(leaves) ?? leaves[0];

  palmGeo = { trunk, fronds };
  return palmGeo;
}

export function createPalm(scale = 1): THREE.Mesh {
  const { trunk, fronds } = getPalmGeometry();
  const g = new THREE.Group();
  const t = new THREE.Mesh(trunk, standard("#7a6248", { rough: 0.95 }));
  t.castShadow = true;
  g.add(t);
  const f = new THREE.Mesh(fronds, standard("#3f6b32", { rough: 0.85 }));
  f.castShadow = true;
  g.add(f);
  // La geometrie reste a l'echelle 1 (partagee par l'InstancedMesh) : c'est le
  // mesh qui porte l'echelle, pas la geometrie.
  const mesh = mergeGroupByMaterial(g);
  mesh.scale.setScalar(scale);
  return mesh;
}

/* ------------------------------------------------------------------ */
/*  Chaises bleues & pergolas                                          */
/* ------------------------------------------------------------------ */

export function createBlueChair(): THREE.Mesh {
  const g = new THREE.Group();
  const blue = standard("#2f6fb0", { rough: 0.6, metal: 0.15 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.55), blue);
  seat.position.y = 0.45;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.07), blue);
  back.position.set(0, 0.76, -0.24);
  back.rotation.x = -0.16;
  g.add(back);
  for (const [dx, dz] of [
    [-0.26, -0.22],
    [0.26, -0.22],
    [-0.26, 0.22],
    [0.26, 0.22],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), blue);
    leg.position.set(dx, 0.22, dz);
    g.add(leg);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

export function createPergola(): THREE.Mesh {
  const g = new THREE.Group();
  const blue = standard("#2f6fb0", { rough: 0.55, metal: 0.2 });
  const white = standard("#e8e4da", { rough: 0.7 });
  for (const dx of [-1.6, 1.6]) {
    for (const dz of [-1.6, 1.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), white);
      post.position.set(dx, 1.3, dz);
      g.add(post);
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.1, 3.6), blue);
  roof.position.y = 2.62;
  g.add(roof);
  // Lattes.
  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 0.1), white);
    slat.position.set(0, 2.7, i * 0.5);
    g.add(slat);
  }
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/* ------------------------------------------------------------------ */
/*  Bateaux                                                            */
/* ------------------------------------------------------------------ */

/** Pointu niçois : coque ronde, proue haute, couleur vive. */
export function createPointu(color: string): THREE.Mesh {
  const g = new THREE.Group();
  const hullMat = standard(color, { rough: 0.55 });
  const woodMat = standard("#c9a06a", { rough: 0.8 });

  // Coque : demi-cylindre aplati.
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.55, 5.2, 12, 1, false, 0, Math.PI), hullMat);
  hull.rotation.z = Math.PI / 2;
  hull.rotation.y = Math.PI / 2;
  hull.position.y = 0.35;
  hull.scale.set(1, 1, 0.62);
  g.add(hull);

  // Proue relevee.
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.6, 8), hullMat);
  bow.rotation.x = -Math.PI / 2.4;
  bow.position.set(0, 0.75, 2.5);
  g.add(bow);

  // Plat-bord.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 16, Math.PI), woodMat);
  rim.rotation.x = Math.PI / 2;
  rim.rotation.z = Math.PI / 2;
  rim.position.y = 0.72;
  rim.scale.set(1, 1, 0.62);
  g.add(rim);

  // Mât.
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 6), woodMat);
  mast.position.set(0, 2.2, 0.4);
  g.add(mast);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

export function createYacht(): THREE.Mesh {
  const g = new THREE.Group();
  const white = standard("#f2f2ee", { rough: 0.35, metal: 0.1 });
  const glass = standard("#1e3a4a", { rough: 0.15, metal: 0.6 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.3, 11), white);
  hull.position.y = 0.5;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 4), white);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.5, 6.6);
  bow.scale.set(1, 1, 0.42);
  g.add(bow);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.1, 6), white);
  deck.position.set(0, 1.7, -0.6);
  g.add(deck);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.5, 5.4), glass);
  windows.position.set(0, 1.85, -0.6);
  g.add(windows);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 6), white);
  mast.position.set(0, 4.6, 0.5);
  g.add(mast);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

export function createFerry(): THREE.Mesh {
  const g = new THREE.Group();
  const white = standard("#eef0f2", { rough: 0.5 });
  const blue = standard("#1f4f8f", { rough: 0.5 });
  const glass = standard("#22333d", { rough: 0.2, metal: 0.5 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 34), blue);
  hull.position.y = 1.6;
  g.add(hull);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(4.5, 7, 4), blue);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 1.6, 20);
  bow.scale.set(1, 1, 0.5);
  g.add(bow);

  const super1 = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 22), white);
  super1.position.set(0, 5.6, -2);
  g.add(super1);
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(8.1, 1.2, 20), glass);
  win1.position.set(0, 6.2, -2);
  g.add(win1);

  const super2 = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 12), white);
  super2.position.set(0, 9, -4);
  g.add(super2);
  const win2 = new THREE.Mesh(new THREE.BoxGeometry(6.1, 1, 10), glass);
  win2.position.set(0, 9.4, -4);
  g.add(win2);

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.2, 4, 10), blue);
  funnel.position.set(0, 12, -8);
  g.add(funnel);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Grue historique du port : treillis rouille. */
export function createCrane(): THREE.Mesh {
  const g = new THREE.Group();
  const rust = standard("#8a4a2a", { rough: 0.9, metal: 0.3 });
  const dark = standard("#3a3a3a", { rough: 0.8, metal: 0.4 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 4), dark);
  base.position.y = 0.6;
  g.add(base);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 14, 1.6), rust);
  tower.position.y = 8;
  g.add(tower);

  // Treillis : croisillons.
  for (let i = 0; i < 7; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), rust);
    bar.position.set(0, 2 + i * 2, 0.85);
    bar.rotation.z = i % 2 === 0 ? 0.6 : -0.6;
    g.add(bar);
  }

  const jib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 12), rust);
  jib.position.set(0, 15, 4);
  g.add(jib);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.4), dark);
  counter.position.set(0, 15, -3);
  g.add(counter);

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6, 4), dark);
  cable.position.set(0, 12, 8);
  g.add(cable);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/* ------------------------------------------------------------------ */
/*  Monuments                                                          */
/* ------------------------------------------------------------------ */

/** Église Notre-Dame-du-Port : nef + deux clochers. */
export function createChurch(): THREE.Mesh {
  const g = new THREE.Group();
  const stone = standard("#e6dfd0", { rough: 0.9 });
  const roof = standard("#7a6a5a", { rough: 0.9 });

  const nave = new THREE.Mesh(new THREE.BoxGeometry(14, 12, 26), stone);
  nave.position.y = 6;
  g.add(nave);
  const naveRoof = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 26, 3), roof);
  naveRoof.rotation.x = Math.PI / 2;
  naveRoof.rotation.z = Math.PI / 6;
  naveRoof.position.y = 12.4;
  naveRoof.scale.set(1, 1, 0.5);
  g.add(naveRoof);

  for (const dx of [-5, 5]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(4, 20, 4), stone);
    tower.position.set(dx, 10, 12);
    g.add(tower);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), roof);
    dome.position.set(dx, 20, 12);
    g.add(dome);
  }

  // Portail.
  const door = new THREE.Mesh(new THREE.BoxGeometry(3, 5, 0.4), standard("#4a3524", { rough: 0.9 }));
  door.position.set(0, 2.5, 13.1);
  g.add(door);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Cathédrale Sainte-Réparate : baroque, clocher vert-de-gris. */
export function createCathedral(): THREE.Mesh {
  const g = new THREE.Group();
  const stone = standard("#d8c9a8", { rough: 0.9 });
  const domeMat = standard("#5f8a72", { rough: 0.7, metal: 0.2 });

  const nave = new THREE.Mesh(new THREE.BoxGeometry(16, 16, 30), stone);
  nave.position.y = 8;
  g.add(nave);

  const facade = new THREE.Mesh(new THREE.BoxGeometry(18, 20, 2), stone);
  facade.position.set(0, 10, 15);
  g.add(facade);

  // Fronton baroque.
  const pediment = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 2, 3), stone);
  pediment.rotation.x = Math.PI / 2;
  pediment.rotation.z = Math.PI / 6;
  pediment.position.set(0, 21, 15);
  pediment.scale.set(1, 1, 0.4);
  g.add(pediment);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.set(0, 16, -2);
  g.add(dome);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 4, 8), stone);
  lantern.position.set(0, 23, -2);
  g.add(lantern);

  const bellTower = new THREE.Mesh(new THREE.BoxGeometry(4, 26, 4), stone);
  bellTower.position.set(-9, 13, 12);
  g.add(bellTower);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5, 8), domeMat);
  spire.position.set(-9, 28.5, 12);
  g.add(spire);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Statue sur socle (Garibaldi, Fontaine du Soleil…). */
export function createStatue(height = 4, color = "#5a6b5a"): THREE.Mesh {
  const g = new THREE.Group();
  const bronze = standard(color, { rough: 0.6, metal: 0.5 });
  const stone = standard("#c8c0b0", { rough: 0.9 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3, 1.6, 3), stone);
  base.position.y = 0.8;
  g.add(base);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 2), stone);
  plinth.position.y = 2.2;
  g.add(plinth);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, height * 0.5, 6, 10), bronze);
  body.position.y = 2.8 + height * 0.35;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), bronze);
  head.position.y = 2.8 + height * 0.72;
  g.add(head);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.2, 4, 8), bronze);
  arm.position.set(0.6, 2.8 + height * 0.5, 0);
  arm.rotation.z = -0.9;
  g.add(arm);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Fontaine du Soleil : vasque circulaire + statue centrale. */
export function createSunFountain(): THREE.Mesh {
  const g = new THREE.Group();
  const stone = standard("#cfc7b6", { rough: 0.85 });
  const water = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#3f8fa8"),
    roughness: 0.1,
    metalness: 0.4,
    transparent: true,
    opacity: 0.85,
  });

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(9, 9.4, 1.1, 32), stone);
  basin.position.y = 0.55;
  g.add(basin);
  const waterDisc = new THREE.Mesh(new THREE.CylinderGeometry(8.4, 8.4, 0.12, 32), water);
  waterDisc.position.y = 1.05;
  g.add(waterDisc);

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3, 2.4, 16), stone);
  pedestal.position.y = 2.2;
  g.add(pedestal);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 20, 14),
    standard("#c9a227", { rough: 0.35, metal: 0.7, emissive: "#6a5210", emissiveIntensity: 0.3 })
  );
  sun.position.y = 5.4;
  g.add(sun);

  // Rayons.
  for (let i = 0; i < 12; i++) {
    const ray = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 0.22), standard("#c9a227", { metal: 0.7, rough: 0.4 }));
    const a = (i / 12) * Math.PI * 2;
    ray.position.set(Math.cos(a) * 2.6, 5.4, Math.sin(a) * 2.6);
    ray.rotation.z = Math.cos(a) * 0.5;
    ray.rotation.x = Math.sin(a) * 0.5;
    g.add(ray);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Tour Bellanda : tour ronde sur éperon. */
export function createBellandaTower(): THREE.Mesh {
  const g = new THREE.Group();
  const stone = standard("#c9bda4", { rough: 0.92 });
  const roof = standard("#6a5a4a", { rough: 0.9 });

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.8, 14, 20), stone);
  tower.position.y = 7;
  g.add(tower);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 1, 20), stone);
  crown.position.y = 14.4;
  g.add(crown);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(5, 4, 20), roof);
  cone.position.y = 16.8;
  g.add(cone);

  // Meurtrières.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.3), standard("#2a2a2a", { rough: 0.9 }));
    slit.position.set(Math.cos(a) * 4.4, 9, Math.sin(a) * 4.4);
    slit.rotation.y = -a;
    g.add(slit);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Panneau #ILoveNice. */
export function createILoveNiceSign(): THREE.Mesh {
  const g = new THREE.Group();
  const tex = iLoveNiceTexture();
  const mat = standardMaterial({
    color: tex ? 0xffffff : new THREE.Color("#f4f1ea"),
    roughness: 0.7,
    side: THREE.DoubleSide,
    map: tex ?? undefined,
  });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.3), mat);
  panel.position.y = 2.2;
  panel.castShadow = true;
  g.add(panel);

  const legMat = standard("#8a8a8a", { rough: 0.6, metal: 0.5 });
  for (const dx of [-2.4, 2.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), legMat);
    leg.position.set(dx, 0.7, 0);
    g.add(leg);
  }
  return mergeGroupByMaterial(g);
}

/** Panneau de rue sur poteau. */
export function createStreetSign(name: string): THREE.Mesh {
  const g = new THREE.Group();
  const tex = streetSignTexture(name);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 3, 6),
    standard("#5a5a5a", { rough: 0.6, metal: 0.6 })
  );
  pole.position.y = 1.5;
  g.add(pole);

  const plateMat = standardMaterial({
    color: tex ? 0xffffff : new THREE.Color("#f2efe6"),
    roughness: 0.7,
    side: THREE.DoubleSide,
    map: tex ?? undefined,
  });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 0.06), plateMat);
  plate.position.y = 2.9;
  g.add(plate);
  return mergeGroupByMaterial(g);
}

/* ------------------------------------------------------------------ */
/*  Mobilier urbain                                                    */
/* ------------------------------------------------------------------ */

/**
 * Lampadaire.
 *
 * `bulbMaterial` permet de partager un unique materiau d'ampoule entre tous
 * les lampadaires : le moteur anime son `emissiveIntensity` la nuit pour les
 * allumer tous d'un coup (un seul materiau a mettre a jour).
 */
export function createLampPost(bulbMaterial?: THREE.MeshStandardMaterial): THREE.Mesh {
  const g = new THREE.Group();
  const iron = standard("#2a2a2e", { rough: 0.5, metal: 0.7 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 5, 8), iron);
  pole.position.y = 2.5;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2, 6), iron);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.5, 5, 0);
  g.add(arm);
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 8),
    bulbMaterial ?? standard("#ffe9b0", { rough: 0.3, emissive: "#ffd27a", emissiveIntensity: 0 })
  );
  lantern.position.set(1.05, 4.9, 0);
  lantern.name = "lamp-bulb";
  g.add(lantern);
  return mergeGroupByMaterial(g);
}

export function createCafeSet(): THREE.Mesh {
  const g = new THREE.Group();
  const metal = standard("#3a3a3a", { rough: 0.5, metal: 0.6 });
  const top = standard("#d8d2c4", { rough: 0.7 });

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 14), top);
  tableTop.position.y = 0.72;
  g.add(tableTop);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 6), metal);
  stem.position.y = 0.36;
  g.add(stem);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10), metal);
  foot.position.y = 0.02;
  g.add(foot);

  for (const a of [0.6, 2.4, 4.2]) {
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), metal);
    seat.position.y = 0.45;
    chair.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.45, 0.05), metal);
    back.position.set(0, 0.68, -0.19);
    chair.add(back);
    chair.position.set(Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85);
    chair.rotation.y = -a + Math.PI / 2;
    g.add(chair);
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

export function createParasol(color = "#e8e0cc"): THREE.Mesh {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6),
    standard("#8a8a8a", { rough: 0.6, metal: 0.5 })
  );
  pole.position.y = 1.3;
  g.add(pole);
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.7, 8), standard(color, { rough: 0.85 }));
  canopy.position.y = 2.6;
  g.add(canopy);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Étale de marché : auvent + cagettes de fleurs / primeurs. */
export function createMarketStall(awning: string, produce: string[]): THREE.Mesh {
  const g = new THREE.Group();
  const wood = standard("#8a6a48", { rough: 0.9 });
  const cloth = standard(awning, { rough: 0.9 });

  const table = new THREE.Mesh(new THREE.BoxGeometry(3, 0.12, 1.4), wood);
  table.position.y = 0.85;
  g.add(table);
  for (const dx of [-1.4, 1.4]) {
    for (const dz of [-0.6, 0.6]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, 0.1), wood);
      leg.position.set(dx, 0.42, dz);
      g.add(leg);
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 2), cloth);
  roof.position.y = 2.3;
  roof.rotation.x = 0.12;
  g.add(roof);
  for (const dx of [-1.6, 1.6]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), wood);
    post.position.set(dx, 1.15, 0.9);
    g.add(post);
  }

  // Cagettes de produits.
  produce.forEach((color, i) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.55), wood);
    crate.position.set(-1 + i * 0.85, 1.05, 0);
    g.add(crate);
    const heap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), standard(color, { rough: 0.8 }));
    heap.position.set(-1 + i * 0.85, 1.28, 0);
    heap.scale.y = 0.6;
    g.add(heap);
  });

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Rame de tramway (ligne 1 / 2). */
export function createTram(): THREE.Mesh {
  const g = new THREE.Group();
  const silver = standard("#c8ccd0", { rough: 0.35, metal: 0.6 });
  const glass = standard("#1c2a33", { rough: 0.15, metal: 0.5 });
  const accent = standard("#e0b23a", { rough: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3, 22), silver);
  body.position.y = 2;
  g.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.35, 22), accent);
  stripe.position.y = 1.4;
  g.add(stripe);
  const windows = new THREE.Mesh(new THREE.BoxGeometry(2.68, 1.1, 20), glass);
  windows.position.y = 2.6;
  g.add(windows);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 1.6), silver);
  nose.position.set(0, 1.9, 11.6);
  g.add(nose);

  // Pantographe.
  const panto = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.1), standard("#3a3a3a", { metal: 0.7, rough: 0.5 }));
  panto.position.set(0, 4, -4);
  g.add(panto);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/* ------------------------------------------------------------------ */
/*  Nature & ambiance                                                  */
/* ------------------------------------------------------------------ */

/**
 * Cascade du Château : rideau d'eau + particules.
 *
 * `particleCount` permet au preset de qualite « bas » de reduire fortement le
 * nombre de particules animees (420 -> 90), ce qui allege legerement le CPU
 * (mise a jour d'un BufferAttribute par frame) et le fill rate.
 */
export function createCascade(
  particleCount = 420
): { group: THREE.Group; update: (t: number) => void } {
  const group = new THREE.Group();

  // Falaise artificielle.
  const rock = new THREE.Mesh(
    new THREE.BoxGeometry(16, 14, 6),
    standard("#8a8175", { rough: 0.95 })
  );
  rock.position.y = 7;
  rock.castShadow = true;
  rock.receiveShadow = true;
  group.add(rock);

  // Rideau d'eau (plan incline, materiau translucide anime).
  const sheetMat = standardMaterial({
    color: new THREE.Color("#bcd8e0"),
    transparent: true,
    opacity: 0.55,
    roughness: 0.1,
    metalness: 0.3,
    side: THREE.DoubleSide,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(9, 13, 1, 1), sheetMat);
  sheet.position.set(0, 6.5, 3.1);
  sheet.rotation.x = -0.06;
  group.add(sheet);

  // Bassin.
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(6, 6, 0.6, 24),
    standard("#9a938a", { rough: 0.9 })
  );
  basin.position.y = 0.3;
  group.add(basin);
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(5.4, 5.4, 0.1, 24),
    standardMaterial({
      color: new THREE.Color("#4a8fa0"),
      roughness: 0.08,
      metalness: 0.4,
      transparent: true,
      opacity: 0.85,
    })
  );
  pool.position.y = 0.62;
  group.add(pool);

  // Particules d'eau.
  const COUNT = Math.max(0, Math.round(particleCount));
  const positions = new Float32Array(COUNT * 3);
  const speeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 1] = Math.random() * 13;
    positions[i * 3 + 2] = 3.2 + Math.random() * 0.6;
    speeds[i] = 2.5 + Math.random() * 3.5;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xdff2f8,
    size: 0.16,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(pGeo, pMat);
  group.add(points);

  const update = (t: number) => {
    const arr = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < COUNT; i++) {
      let y = arr.getY(i) - speeds[i] * 0.016;
      if (y < 0) {
        y = 13;
        arr.setX(i, (Math.random() - 0.5) * 9);
      }
      arr.setY(i, y);
    }
    arr.needsUpdate = true;
    sheetMat.opacity = 0.5 + Math.sin(t * 3) * 0.06;
  };

  return { group, update };
}

/** Mouette : corps + ailes battantes. */
export function createSeagull(): { group: THREE.Group; update: (t: number, phase: number) => void } {
  const group = new THREE.Group();
  const white = standard("#f4f4f0", { rough: 0.7 });
  const grey = standard("#b8bcc0", { rough: 0.7 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 8), white);
  body.rotation.z = Math.PI / 2;
  group.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), white);
  head.position.set(0.34, 0.06, 0);
  group.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 5), standard("#e0a020", { rough: 0.6 }));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.5, 0.05, 0);
  group.add(beak);

  const wingGeo = new THREE.PlaneGeometry(0.9, 0.34);
  const wingL = new THREE.Mesh(wingGeo, grey);
  wingL.position.set(0, 0.05, 0.28);
  wingL.rotation.x = -Math.PI / 2;
  group.add(wingL);
  const wingR = new THREE.Mesh(wingGeo, grey);
  wingR.position.set(0, 0.05, -0.28);
  wingR.rotation.x = -Math.PI / 2;
  group.add(wingR);

  const update = (t: number, phase: number) => {
    const flap = Math.sin(t * 6 + phase) * 0.55;
    wingL.rotation.z = flap;
    wingR.rotation.z = -flap;
  };

  return { group, update };
}

/** Passant / PNJ simple, palette de vêtements. */
export function createPerson(shirt: string, pants: string, skin = "#d8a882"): THREE.Mesh {
  const g = new THREE.Group();
  const shirtMat = standard(shirt, { rough: 0.85 });
  const pantsMat = standard(pants, { rough: 0.85 });
  const skinMat = standard(skin, { rough: 0.75 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 4, 8), shirtMat);
  torso.position.y = 1.15;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), skinMat);
  head.position.y = 1.62;
  g.add(head);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.55, 4, 6), pantsMat);
  legL.position.set(-0.11, 0.45, 0);
  g.add(legL);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.55, 4, 6), pantsMat);
  legR.position.set(0.11, 0.45, 0);
  g.add(legR);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.45, 4, 6), shirtMat);
  armL.position.set(-0.3, 1.15, 0);
  g.add(armL);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.45, 4, 6), shirtMat);
  armR.position.set(0.3, 1.15, 0);
  g.add(armR);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return mergeGroupByMaterial(g);
}

/** Quai / trottoir : dalle de pierre. */
export function createQuaySlab(w: number, d: number, color = "#b8b0a2"): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.4, d),
    standard(color, { rough: 0.95 })
  );
  mesh.position.y = 0.2;
  mesh.receiveShadow = true;
  return mesh;
}

/** Escalier droit (marches empilees). */
export function createStairs(steps: number, width: number, rise: number, run: number): THREE.Mesh {
  const g = new THREE.Group();
  const mat = standard("#b0a898", { rough: 0.95 });
  for (let i = 0; i < steps; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(width, rise, run), mat);
    step.position.set(0, rise / 2 + i * rise, -i * run);
    step.receiveShadow = true;
    step.castShadow = true;
    g.add(step);
  }
  return mergeGroupByMaterial(g);
}

/** Garde-corps métallique (belvédère, quais). */
export function createRailing(length: number, color = "#2a2a2e"): THREE.Mesh {
  const g = new THREE.Group();
  const mat = standard(color, { rough: 0.5, metal: 0.7 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, 0.06), mat);
  top.position.y = 1.05;
  g.add(top);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(length, 0.04, 0.04), mat);
  mid.position.y = 0.6;
  g.add(mid);
  const n = Math.max(2, Math.round(length / 1.6));
  for (let i = 0; i <= n; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.06), mat);
    post.position.set(-length / 2 + (i / n) * length, 0.52, 0);
    g.add(post);
  }
  return mergeGroupByMaterial(g);
}

/** Arcades : portique à colonnes (Place Garibaldi, Masséna). */
export function createArcade(length: number, height: number, color: string): THREE.Mesh {
  const g = new THREE.Group();
  const mat = standard(color, { rough: 0.9 });
  const n = Math.max(2, Math.round(length / 4));
  for (let i = 0; i <= n; i++) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, height, 0.7), mat);
    col.position.set(-length / 2 + (i / n) * length, height / 2, 0);
    col.castShadow = true;
    g.add(col);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(length, 0.8, 1), mat);
  beam.position.y = height + 0.4;
  g.add(beam);
  return mergeGroupByMaterial(g);
}
