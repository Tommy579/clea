import * as THREE from "three";
import { groundDetailTexture } from "./textures";

/**
 * Relief et collisions du monde « Nice Centre & Port Lympia ».
 *
 * Le monde couvre 1200 m x 1200 m (x et z dans [-600, 600]).
 *   +X = est (le port), -X = ouest (Masséna, Promenade),
 *   +Z = sud (la mer), -Z = nord (Garibaldi, Coulée Verte).
 *
 * Le sol est un heightfield unique : la Colline du Château est un bombement
 * doux, le bassin du port et la mer sont des cuvettes sous le niveau de l'eau.
 */

export const WORLD_HALF = 600;
export const SEA_LEVEL = -1.2;

/** Bassin du port Lympia (rectangle d'eau). */
export const BASIN = { x0: 345, x1: 575, z0: 135, z1: 315 };

/** Jetée du port (dalle praticable qui avance dans la mer). */
export const JETTY = { x0: 388, x1: 408, z0: 314, z1: 352 };
export const JETTY_DECK_Y = 0.4;

/** Colline du Château. */
export const HILL = { cx: 215, cz: 175, radius: 110, height: 65 };

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/** Hauteur de la colline seule (0 hors emprise). */
export function hillHeight(x: number, z: number): number {
  const dx = x - HILL.cx;
  const dz = z - HILL.cz;
  const r = Math.hypot(dx, dz);
  if (r >= HILL.radius) return 0;
  const t = 1 - r / HILL.radius;
  // Profil : pente reguliere puis plateau au sommet.
  const climb = Math.min(1, t / 0.62);
  return HILL.height * smoothstep(climb);
}

export function inBasin(x: number, z: number): boolean {
  return x > BASIN.x0 && x < BASIN.x1 && z > BASIN.z0 && z < BASIN.z1;
}

export function onJetty(x: number, z: number): boolean {
  return x > JETTY.x0 && x < JETTY.x1 && z >= JETTY.z0 && z < JETTY.z1;
}

/**
 * Hauteur du terrain naturel en (x, z), sans les ouvrages (jetée).
 * Negatif = sous le niveau de la mer (eau).
 */
export function heightAtTerrain(x: number, z: number): number {
  if (inBasin(x, z)) return -3.6;

  // Plage de galets : pente douce vers la mer a partir de z = 300.
  if (z > 300) {
    const t = clamp((z - 300) / 45, 0, 1);
    return -1.6 * smoothstep(t);
  }

  return hillHeight(x, z);
}

/**
 * Hauteur pratiquable en (x, z) : terrain naturel, sauf sur la jetée ou la
 * dalle est posee au-dessus de l'eau.
 */
export function heightAt(x: number, z: number): number {
  if (onJetty(x, z)) return JETTY_DECK_Y;
  return heightAtTerrain(x, z);
}

/** Vrai si le point est praticable a pied. */
export function isWalkable(x: number, z: number): boolean {
  if (Math.abs(x) > WORLD_HALF - 6 || Math.abs(z) > WORLD_HALF - 6) return false;
  return heightAt(x, z) > -0.55;
}

/* ------------------------------------------------------------------ */
/*  Boites de collision (bâtiments, props)                             */
/* ------------------------------------------------------------------ */

export interface CollisionBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Hauteur du sommet (pour ignorer les obstacles bas qu'on peut enjamber). */
  top: number;
}

export class CollisionWorld {
  private boxes: CollisionBox[] = [];
  /** Grille spatiale grossiere pour eviter de tester 400 boites par frame. */
  private cell = 40;
  private grid = new Map<string, CollisionBox[]>();

  add(box: CollisionBox): void {
    this.boxes.push(box);
    const gx0 = Math.floor(box.minX / this.cell);
    const gx1 = Math.floor(box.maxX / this.cell);
    const gz0 = Math.floor(box.minZ / this.cell);
    const gz1 = Math.floor(box.maxZ / this.cell);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx}:${gz}`;
        const list = this.grid.get(key);
        if (list) list.push(box);
        else this.grid.set(key, [box]);
      }
    }
  }

  addRect(cx: number, cz: number, w: number, d: number, top = 20): void {
    this.add({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      top,
    });
  }

  /** Vrai si le cercle (x, z, radius) touche un obstacle. */
  hits(x: number, z: number, radius: number, feetY: number): boolean {
    const gx0 = Math.floor((x - radius) / this.cell);
    const gx1 = Math.floor((x + radius) / this.cell);
    const gz0 = Math.floor((z - radius) / this.cell);
    const gz1 = Math.floor((z + radius) / this.cell);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const list = this.grid.get(`${gx}:${gz}`);
        if (!list) continue;
        for (const b of list) {
          if (b.top < feetY + 0.6) continue; // obstacle bas : on passe dessus
          const nx = clamp(x, b.minX, b.maxX);
          const nz = clamp(z, b.minZ, b.maxZ);
          const dx = x - nx;
          const dz = z - nz;
          if (dx * dx + dz * dz < radius * radius) return true;
        }
      }
    }
    return false;
  }

  get count(): number {
    return this.boxes.length;
  }

  clear(): void {
    this.boxes = [];
    this.grid.clear();
  }
}

/* ------------------------------------------------------------------ */
/*  Maillage du sol                                                    */
/* ------------------------------------------------------------------ */

const GROUND_COLORS = {
  city: new THREE.Color("#8f8779"),
  street: new THREE.Color("#6f6a63"),
  grass: new THREE.Color("#5f7d42"),
  rock: new THREE.Color("#9a8f7d"),
  sand: new THREE.Color("#a89e8e"),
  quay: new THREE.Color("#b8b0a2"),
};

/**
 * Construit le heightfield du sol avec des couleurs de sommet par zone
 * (ville, colline herbeuse, plage de galets, quais).
 */
export function buildGround(): THREE.Mesh {
  const segX = 200;
  const segZ = 190;
  const x0 = -WORLD_HALF;
  const x1 = WORLD_HALF;
  const z0 = -WORLD_HALF;
  const z1 = 340;

  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Le maillage du sol ignore la jetée : elle a sa propre dalle.
    const h = heightAtTerrain(x, z);
    pos.setY(i, h);

    // Couleur selon la zone.
    if (h < -0.6) {
      tmp.copy(GROUND_COLORS.sand);
    } else if (z > 296) {
      tmp.copy(GROUND_COLORS.sand);
    } else if (h > 1.2) {
      // Colline : herbe, roche sur les pentes fortes.
      const slope =
        Math.abs(heightAtTerrain(x + 3, z) - h) + Math.abs(heightAtTerrain(x, z + 3) - h);
      tmp.copy(GROUND_COLORS.grass).lerp(GROUND_COLORS.rock, clamp(slope * 0.9, 0, 0.7));
    } else if (inBasin(x, z)) {
      tmp.copy(GROUND_COLORS.quay);
    } else {
      tmp.copy(GROUND_COLORS.city);
    }

    // Bruit doux pour casser l'uniformite : deux frequences + taches.
    const n1 = Math.sin(x * 0.37) * Math.cos(z * 0.29);
    const n2 = Math.sin(x * 0.071 + 1.7) * Math.cos(z * 0.093 - 0.6);
    const n3 = Math.sin((x + z) * 0.017);
    const n = 0.86 + (n1 * 0.5 + 0.5) * 0.10 + (n2 * 0.5 + 0.5) * 0.10 + (n3 * 0.5 + 0.5) * 0.06;
    colors[i * 3] = tmp.r * n;
    colors[i * 3 + 1] = tmp.g * n;
    colors[i * 3 + 2] = tmp.b * n;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const detail = groundDetailTexture();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.02,
  });
  if (detail) mat.map = detail;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = "ground";
  return mesh;
}

/**
 * Eau : plan subdivise avec ondulation de sommets + shader de reflets.
 * Couvre tout le monde ; le sol masque l'eau partout ou il est au-dessus.
 */
export function buildWater(uniforms: {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uNight: { value: number };
  uNormalMap: { value: THREE.Texture | null };
}): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 96, 96);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vWave;

      void main() {
        vec3 p = position;
        float w1 = sin(p.x * 0.055 + uTime * 0.9) * 0.16;
        float w2 = sin(p.z * 0.071 - uTime * 0.7) * 0.13;
        float w3 = sin((p.x + p.z) * 0.033 + uTime * 1.3) * 0.09;
        p.y += w1 + w2 + w3;
        vWave = w1 + w2 + w3;

        // Normale approchee par derivees analytiques.
        float dx = cos(p.x * 0.055 + uTime * 0.9) * 0.16 * 0.055
                 + cos((p.x + p.z) * 0.033 + uTime * 1.3) * 0.09 * 0.033;
        float dz = cos(p.z * 0.071 - uTime * 0.7) * 0.13 * 0.071
                 + cos((p.x + p.z) * 0.033 + uTime * 1.3) * 0.09 * 0.033;
        vNormalW = normalize(vec3(-dx, 1.0, -dz));

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform float uNight;
      uniform sampler2D uNormalMap;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      varying float vWave;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorld);

        // Relief fin : deux echantillonnages de la carte de normales, derives
        // en sens inverse pour un clapotis qui ne se repete pas a l'oeil.
        vec2 uv1 = vWorld.xz * 0.055 + vec2(uTime * 0.021, uTime * 0.013);
        vec2 uv2 = vWorld.xz * 0.115 - vec2(uTime * 0.017, uTime * 0.026);
        vec3 n1 = texture2D(uNormalMap, uv1).xyz * 2.0 - 1.0;
        vec3 n2 = texture2D(uNormalMap, uv2).xyz * 2.0 - 1.0;
        N = normalize(N + vec3(n1.x + n2.x, 0.0, n1.y + n2.y) * 0.42);

        // Fresnel.
        float fres = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);

        // Couleur de base : profondeur + ciel.
        vec3 deep = mix(vec3(0.02, 0.13, 0.20), vec3(0.01, 0.05, 0.10), uNight);
        vec3 shallow = mix(vec3(0.10, 0.42, 0.48), vec3(0.03, 0.12, 0.20), uNight);
        vec3 base = mix(deep, shallow, clamp(vWave * 2.0 + 0.5, 0.0, 1.0));

        // Ciel reflechi.
        vec3 sky = mix(uSkyColor, vec3(0.02, 0.03, 0.08), uNight * 0.7);
        vec3 col = mix(base, sky, fres * 0.85);

        // Reflet speculaire du soleil / de la lune.
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 220.0);
        col += uSunColor * spec * (1.6 - uNight * 0.6);

        // Scintillement large (chemin de lumiere sur l'eau).
        float glint = pow(max(dot(N, H), 0.0), 24.0) * 0.35;
        col += uSunColor * glint;

        // Petites mousses sur les cretes.
        float foam = smoothstep(0.22, 0.34, vWave) * 0.10;
        col += vec3(foam);

        float alpha = mix(0.82, 0.97, fres);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SEA_LEVEL;
  mesh.name = "water";
  mesh.renderOrder = 1;
  return mesh;
}
