import * as THREE from "three";

/**
 * Textures procedurales (canvas 2D) pour le monde de Nice.
 *
 * Aucune ressource externe : tout est dessine au chargement, ce qui garde le
 * fragment autonome et evite les requetes reseau.
 */

const cache = new Map<string, THREE.Texture>();

function makeCanvas(w: number, h: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  return { canvas, ctx };
}

function finish(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.Texture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function cached(key: string, build: () => THREE.Texture | null): THREE.Texture | null {
  const hit = cache.get(key);
  if (hit) return hit;
  const tex = build();
  if (tex) cache.set(key, tex);
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Facades niçoises                                                   */
/* ------------------------------------------------------------------ */

export interface FacadeOptions {
  wall: string;
  shutter: string;
  floors?: number;
  cols?: number;
  balcony?: boolean;
  /** 0 = pas d'enseigne, sinon couleur de l'auvent. */
  awning?: string | null;
}

/**
 * Facade ocre / rouge a volets verts, avec fenetres, corniches et balcons.
 * Le motif se repete horizontalement et verticalement.
 */
export function facadeTexture(opts: FacadeOptions): THREE.Texture | null {
  const key = `facade:${opts.wall}:${opts.shutter}:${opts.floors ?? 4}:${
    opts.cols ?? 4
  }:${opts.balcony ? 1 : 0}:${opts.awning ?? "-"}`;
  return cached(key, () => {
    const floors = opts.floors ?? 4;
    const cols = opts.cols ?? 4;
    const cell = 64;
    const W = cols * cell;
    const H = floors * cell;
    const made = makeCanvas(W, H);
    if (!made) return null;
    const { canvas, ctx } = made;

    // Mur : degrade vertical leger + grain.
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, opts.wall);
    grad.addColorStop(1, shade(opts.wall, -0.12));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Grain / patine.
    for (let i = 0; i < W * H * 0.02; i++) {
      const x = Math.random() * W;
      const y = Math.random() * H;
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
      ctx.fillRect(x, y, 2, 2);
    }

    for (let f = 0; f < floors; f++) {
      const y0 = f * cell;

      // Corniche entre etages.
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(0, y0, W, 3);
      ctx.fillStyle = "rgba(0,0,0,0.10)";
      ctx.fillRect(0, y0 + 3, W, 2);

      for (let c = 0; c < cols; c++) {
        const x0 = c * cell;
        const winW = 22;
        const winH = 34;
        const wx = x0 + (cell - winW) / 2;
        const wy = y0 + 16;

        // Encadrement clair.
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.fillRect(wx - 3, wy - 3, winW + 6, winH + 6);

        // Vitre sombre.
        const glass = ctx.createLinearGradient(wx, wy, wx + winW, wy + winH);
        glass.addColorStop(0, "#2b3a44");
        glass.addColorStop(0.5, "#4a5f6b");
        glass.addColorStop(1, "#1d2830");
        ctx.fillStyle = glass;
        ctx.fillRect(wx, wy, winW, winH);

        // Reflet.
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.moveTo(wx, wy + winH);
        ctx.lineTo(wx + winW * 0.55, wy);
        ctx.lineTo(wx + winW, wy);
        ctx.lineTo(wx + winW * 0.45, wy + winH);
        ctx.closePath();
        ctx.fill();

        // Volets verts, ouverts de part et d'autre.
        ctx.fillStyle = opts.shutter;
        ctx.fillRect(wx - 11, wy - 2, 9, winH + 4);
        ctx.fillRect(wx + winW + 2, wy - 2, 9, winH + 4);
        // Lames des volets.
        ctx.fillStyle = "rgba(0,0,0,0.22)";
        for (let l = 0; l < winH; l += 4) {
          ctx.fillRect(wx - 11, wy + l, 9, 1);
          ctx.fillRect(wx + winW + 2, wy + l, 9, 1);
        }

        // Balcon en fer forge.
        if (opts.balcony && f > 0) {
          ctx.strokeStyle = "rgba(30,30,30,0.75)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wx - 14, wy + winH + 6);
          ctx.lineTo(wx + winW + 14, wy + winH + 6);
          ctx.stroke();
          for (let b = wx - 14; b <= wx + winW + 14; b += 5) {
            ctx.beginPath();
            ctx.moveTo(b, wy + winH + 6);
            ctx.lineTo(b, wy + winH - 2);
            ctx.stroke();
          }
        }
      }
    }

    // Rez-de-chaussee : auvent / commerce.
    if (opts.awning) {
      const y0 = H - cell;
      ctx.fillStyle = "rgba(20,20,20,0.55)";
      ctx.fillRect(0, y0 + 8, W, cell - 8);
      ctx.fillStyle = opts.awning;
      for (let x = 0; x < W; x += 24) {
        ctx.fillRect(x, y0 + 4, 12, 10);
      }
      ctx.fillStyle = "rgba(255,240,200,0.35)";
      ctx.fillRect(0, y0 + 26, W, 2);
    }

    return finish(canvas);
  });
}

/* ------------------------------------------------------------------ */
/*  Sols                                                               */
/* ------------------------------------------------------------------ */

export function cobbleTexture(): THREE.Texture | null {
  return cached("cobble", () => {
    const made = makeCanvas(256, 256);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#8d8579";
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) {
      for (let x = 0; x < 256; x += 16) {
        const off = (y / 16) % 2 === 0 ? 0 : 8;
        const g = 130 + Math.random() * 45;
        ctx.fillStyle = `rgb(${g},${g - 6},${g - 16})`;
        ctx.beginPath();
        ctx.roundRect(x + off + 1, y + 1, 13, 13, 3);
        ctx.fill();
      }
    }
    return finish(canvas, 40, 40);
  });
}

export function asphaltTexture(): THREE.Texture | null {
  return cached("asphalt", () => {
    const made = makeCanvas(128, 128);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#4a4a4c";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 4000; i++) {
      const g = 60 + Math.random() * 60;
      ctx.fillStyle = `rgba(${g},${g},${g},0.5)`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
    }
    return finish(canvas, 60, 60);
  });
}

/** Damier noir et blanc de la Place Masséna. */
export function damierTexture(): THREE.Texture | null {
  return cached("damier", () => {
    const made = makeCanvas(256, 256);
    if (!made) return null;
    const { canvas, ctx } = made;
    const n = 8;
    const s = 256 / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#e8e4dc" : "#2a2a2e";
        ctx.fillRect(x * s, y * s, s, s);
      }
    }
    return finish(canvas, 6, 6);
  });
}

export function galetsTexture(): THREE.Texture | null {
  return cached("galets", () => {
    const made = makeCanvas(256, 256);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#9a938a";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const r = 3 + Math.random() * 5;
      const g = 120 + Math.random() * 70;
      ctx.fillStyle = `rgb(${g},${g - 5},${g - 14})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.75, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    return finish(canvas, 30, 30);
  });
}

export function grassTexture(): THREE.Texture | null {
  return cached("grass", () => {
    const made = makeCanvas(128, 128);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#5c7a3f";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 3000; i++) {
      const g = 70 + Math.random() * 70;
      ctx.fillStyle = `rgba(${g * 0.6},${g},${g * 0.45},0.6)`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    return finish(canvas, 24, 24);
  });
}

/**
 * Texture de detail pour le sol : bruit doux en niveaux de gris, utilisee en
 * `map` sur le heightfield pour casser l'aplat des grandes surfaces.
 * Le motif est volontairement neutre (autour de 0.5) pour ne pas teinter.
 */
export function groundDetailTexture(): THREE.Texture | null {
  return cached("groundDetail", () => {
    const size = 256;
    const made = makeCanvas(size, size);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);

    // Taches larges (usure, poussiere).
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 6 + Math.random() * 26;
      const g = 110 + Math.random() * 60;
      const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${g},${g},${g},0.30)`);
      grad.addColorStop(1, `rgba(${g},${g},${g},0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grain fin.
    for (let i = 0; i < 9000; i++) {
      const g = 90 + Math.random() * 80;
      ctx.fillStyle = `rgba(${g},${g},${g},0.35)`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
    }

    // Joints de dallage discrets.
    ctx.strokeStyle = "rgba(70,70,70,0.22)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= size; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }

    return finish(canvas, 90, 90);
  });
}

/* ------------------------------------------------------------------ */
/*  Eau                                                                */
/* ------------------------------------------------------------------ */

/**
 * Carte de normales approximative pour l'eau (bruit doux).
 *
 * `colorSpace` reste en `NoColorSpace` : une normal map encode des vecteurs,
 * pas des couleurs. La passer en sRGB ferait convertir les valeurs par le GPU
 * a l'echantillonnage et fausserait les normales.
 */
export function waterNormalTexture(): THREE.Texture | null {
  return cached("waterNormal", () => {
    const size = 256;
    const made = makeCanvas(size, size);
    if (!made) return null;
    const { canvas, ctx } = made;
    const img = ctx.createImageData(size, size);
    const wave = (x: number, y: number) =>
      Math.sin(x * 0.11) * 0.5 +
      Math.sin(y * 0.17 + 1.3) * 0.35 +
      Math.sin((x + y) * 0.07) * 0.25;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = wave(x + 1, y) - wave(x - 1, y);
        const dy = wave(x, y + 1) - wave(x, y - 1);
        const nx = -dx * 0.5;
        const ny = -dy * 0.5;
        const nz = 1;
        const len = Math.hypot(nx, ny, nz);
        const i = (y * size + x) * 4;
        img.data[i] = ((nx / len) * 0.5 + 0.5) * 255;
        img.data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
        img.data[i + 2] = ((nz / len) * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  });
}

/**
 * Normal map neutre (1x1, normale +Y) servant de repli quand la carte
 * procedurale n'a pas pu etre generee (pas de canvas 2D). Evite d'echantillonner
 * un sampler non lie dans le shader de l'eau.
 */
export function flatNormalTexture(): THREE.DataTexture {
  const data = new Uint8Array([128, 128, 255, 255]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ */
/*  Panneaux de rue                                                    */
/* ------------------------------------------------------------------ */

export function streetSignTexture(name: string): THREE.Texture | null {
  return cached(`sign:${name}`, () => {
    const made = makeCanvas(512, 128);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#f2efe6";
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = "#1f4f8f";
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = "#1f4f8f";
    ctx.font = "bold 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, 256, 52);
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillStyle = "#3a3a3a";
    ctx.fillText("NICE", 256, 98);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

/** Panneau « #ILoveNice ». */
export function iLoveNiceTexture(): THREE.Texture | null {
  return cached("ilovenice", () => {
    const made = makeCanvas(512, 256);
    if (!made) return null;
    const { canvas, ctx } = made;
    ctx.fillStyle = "#f4f1ea";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#1b1b1b";
    ctx.font = "bold 96px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("#I", 110, 128);
    ctx.fillStyle = "#d92b3a";
    ctx.font = "bold 110px system-ui, sans-serif";
    ctx.fillText("♥", 200, 128);
    ctx.fillStyle = "#1b1b1b";
    ctx.font = "bold 96px system-ui, sans-serif";
    ctx.fillText("NICE", 360, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

/* ------------------------------------------------------------------ */
/*  Utilitaires couleur                                                */
/* ------------------------------------------------------------------ */

/** Eclaircit (amount > 0) ou assombrit (amount < 0) une couleur hex. */
export function shade(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  if (amount >= 0) {
    c.lerp(new THREE.Color(0xffffff), amount);
  } else {
    c.lerp(new THREE.Color(0x000000), -amount);
  }
  return `#${c.getHexString()}`;
}

export function disposeTextureCache(): void {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
}
