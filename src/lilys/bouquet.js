export const DEPLOY_DURATION = 15.0;

const RAMP = " .,:;-=+*#%@";
const RAMP_LEN = RAMP.length;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeOutBack(t, s = 1.35) {
  const x = clamp(t, 0, 1) - 1;
  return 1 + (s + 1) * x * x * x + s * x * x;
}

function mixRgb(c1, c2, t) {
  const u = clamp(t, 0, 1);
  const r = Math.min(255, Math.round((c1[0] + (c2[0] - c1[0]) * u) * 0.25) * 4);
  const g = Math.min(255, Math.round((c1[1] + (c2[1] - c1[1]) * u) * 0.25) * 4);
  const b = Math.min(255, Math.round((c1[2] + (c2[2] - c1[2]) * u) * 0.25) * 4);
  return (r << 16) | (g << 8) | b;
}

function mixPackedRgb(packed, c2, t) {
  const u = clamp(t, 0, 1);
  const r1 = (packed >> 16) & 255;
  const g1 = (packed >> 8) & 255;
  const b1 = packed & 255;
  const r = Math.min(255, Math.round((r1 + (c2[0] - r1) * u) * 0.25) * 4);
  const g = Math.min(255, Math.round((g1 + (c2[1] - g1) * u) * 0.25) * 4);
  const b = Math.min(255, Math.round((b1 + (c2[2] - b1) * u) * 0.25) * 4);
  return (r << 16) | (g << 8) | b;
}

const colorCssCache = new Map();
function rgbToCss(packed) {
  let css = colorCssCache.get(packed);
  if (css === undefined) {
    const r = (packed >> 16) & 255;
    const g = (packed >> 8) & 255;
    const b = packed & 255;
    css = `rgb(${r},${g},${b})`;
    colorCssCache.set(packed, css);
  }
  return css;
}

// Default botanical & dried-wilted tones
const STEM_DARK = [58, 122, 64];
const STEM_MID = [96, 178, 98];
const STEM_LIGHT = [176, 232, 146];

const LEAF_DARK = [52, 114, 58];
const LEAF_MID = [90, 172, 92];
const LEAF_LIGHT = [184, 236, 152];

const DRIED_PETAL = [204, 156, 102];
const DRIED_FOLIAGE = [132, 124, 68];

const ANTHER_DARK = [235, 130, 24];
const ANTHER_BRIGHT = [255, 232, 112];
const FILAMENT_COLOR = [255, 242, 200];

const DISK_DARK = [116, 68, 28];
const DISK_MID = [184, 116, 42];
const DISK_BRIGHT = [242, 186, 72];

// Default Lilys configuration (used when no custom config is passed)
export const DEFAULT_LILY_CONFIG = {
  species: "Lys",
  flowerSpec: {
    petalCount: 6,
    layers: 1,
    petalLength: 0.34,
    petalWidth: 0.082,
    flareAngle: 1.2,
    recurve: 0.52,
    cupDepth: 0.022,
    tipPointiness: 0.72,
    centerType: "stamens",
    stamenCount: 6,
    diskRadius: 0.06,
    hasSpeckles: true,
    palettes: {
      primary: {
        shadow: [226, 128, 128],
        mid: [255, 192, 178],
        bright: [255, 244, 234],
        throat: [252, 206, 120],
        spot: [242, 86, 102],
      },
      secondary: {
        shadow: [218, 182, 152],
        mid: [255, 240, 216],
        bright: [255, 253, 244],
        throat: [252, 206, 120],
        spot: [232, 168, 118],
      },
    },
  },
  bouquetLayout: [
    { az: 1.57, tilt: 0.28, height: 0.68, scale: 1.18, variant: "primary", roll: 0.35, faceUser: 1.0 },
    { az: 1.02, tilt: 0.56, height: 0.94, scale: 1.12, variant: "secondary", roll: 1.05, faceUser: 0.8 },
    { az: 2.14, tilt: 0.54, height: 0.9, scale: 1.12, variant: "secondary", roll: 2.15, faceUser: 0.8 },
    { az: 0.42, tilt: 0.72, height: 0.52, scale: 1.06, variant: "primary", roll: 0.75, faceUser: 0.7 },
    { az: 2.74, tilt: 0.7, height: 0.5, scale: 1.06, variant: "primary", roll: 1.85, faceUser: 0.7 },
    { az: 4.15, tilt: 0.52, height: 0.82, scale: 1.08, variant: "secondary", roll: 2.6, faceUser: 0.15 },
    { az: 5.28, tilt: 0.52, height: 0.8, scale: 1.08, variant: "primary", roll: 0.55, faceUser: 0.15 },
  ],
};

function normalize(x, y, z) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function cross(ax, ay, az, bx, by, bz) {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function cubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
    uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
  ];
}

function cubicBezierTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return normalize(
    3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
    3 * u * u * (p1[2] - p0[2]) + 6 * u * t * (p2[2] - p1[2]) + 3 * t * t * (p3[2] - p2[2])
  );
}

function buildBouquet(config) {
  const layout = config?.bouquetLayout?.length
    ? config.bouquetLayout
    : DEFAULT_LILY_CONFIG.bouquetLayout;

  const originY = -0.78;
  const waistY = -0.28;
  const totalFlowers = layout.length;

  return layout.map((s, idx) => {
    const sinT = Math.sin(s.tilt);
    const cosT = Math.cos(s.tilt);
    const dirX = Math.cos(s.az) * sinT;
    const dirZ = Math.sin(s.az) * sinT;
    const dirY = cosT;

    const tipX = dirX * (0.28 + s.tilt * 0.48);
    const tipZ = dirZ * (0.28 + s.tilt * 0.48);
    const tipY = s.height;

    const waistX = dirX * 0.04;
    const waistZ = dirZ * 0.04;

    const p0 = [-dirX * 0.1, originY, -dirZ * 0.1];
    const p1 = [waistX, waistY, waistZ];
    const p2 = [
      lerp(waistX, tipX, 0.55),
      lerp(waistY, tipY, 0.68),
      lerp(waistZ, tipZ, 0.55),
    ];
    const p3 = [tipX, tipY, tipZ];

    const flowerAxis = normalize(
      dirX * 1.05,
      dirY * 0.7,
      dirZ * 1.05 + (s.faceUser ?? 0.5) * 0.92
    );

    const leaves = [];
    for (let l = 0; l < 2; l++) {
      const stemT = 0.68 + l * 0.14;
      const leafAz = s.az + (l === 0 ? -1.2 : 1.2);
      leaves.push({
        stemT,
        az: leafAz,
        length: (0.26 + (idx % 2) * 0.04) * s.scale,
        width: 0.048 * s.scale,
        arch: 0.45 + l * 0.12,
        startOffset: 0.5 + l * 0.3,
      });
    }

    // Stagger starts smoothly across 0.25s .. 9.6s so all finish deploying by 15s
    const start = totalFlowers > 1 ? 0.25 + (idx / (totalFlowers - 1)) * 9.3 : 0.25;

    return {
      ...s,
      start,
      p0,
      p1,
      p2,
      p3,
      flowerAxis,
      leaves,
      stemDuration: 2.0,
      bloomOffset: 1.2,
      bloomDuration: 3.15,
    };
  });
}

export class AsciiBouquetRenderer {
  constructor(config = DEFAULT_LILY_CONFIG) {
    this.config = config;
    this.spec = config.flowerSpec || DEFAULT_LILY_CONFIG.flowerSpec;
    this.bouquet = buildBouquet(config);

    this.cols = 0;
    this.rows = 0;
    this.zBuf = new Float32Array(0);
    this.charBuf = new Uint8Array(0);
    this.colorBuf = new Int32Array(0);

    this.camTiltX = 0.12;
    this.cosCamX = Math.cos(this.camTiltX);
    this.sinCamX = Math.sin(this.camTiltX);
    this.targetY = 0.68;
    this.lightDir = normalize(-0.38, 0.68, 0.62);
  }

  resize(cols, rows) {
    if (cols === this.cols && rows === this.rows) return;
    this.cols = cols;
    this.rows = rows;
    const size = cols * rows;
    this.zBuf = new Float32Array(size);
    this.charBuf = new Uint8Array(size);
    this.colorBuf = new Int32Array(size);
  }

  clear() {
    this.zBuf.fill(-1e9);
    this.charBuf.fill(0);
    this.colorBuf.fill(0);
  }

  plot(wx, wy, wz, nx, ny, nz, baseColorFn, charOverride, shadeMul, rotSin, rotCos, scalePx, centerX, centerY, charAspect) {
    const syWorld = wy - this.targetY;

    const rx = wx * rotCos + wz * rotSin;
    const rz = -wx * rotSin + wz * rotCos;
    const ry = syWorld;

    const rnx = nx * rotCos + nz * rotSin;
    const rnz = -nx * rotSin + nz * rotCos;
    const rny = ny;

    const cy = ry * this.cosCamX - rz * this.sinCamX;
    const cz = ry * this.sinCamX + rz * this.cosCamX;
    const cx = rx;

    const cny = rny * this.cosCamX - rnz * this.sinCamX;
    const cnz = rny * this.sinCamX + rnz * this.cosCamX;
    const cnx = rnx;

    const camDist = 2.75;
    const denom = camDist - cz;
    if (denom <= 0.4) return;
    const persp = camDist / denom;

    const sx = Math.round(centerX + cx * persp * scalePx);
    const sy = Math.round(centerY - cy * persp * scalePx * charAspect);

    if (sx < 0 || sx >= this.cols || sy < 0 || sy >= this.rows) return;

    const idx = sy * this.cols + sx;
    if (cz <= this.zBuf[idx]) return;

    this.zBuf[idx] = cz;

    const ndotl = Math.abs(cnx * this.lightDir[0] + cny * this.lightDir[1] + cnz * this.lightDir[2]);
    const rim = Math.pow(1 - Math.abs(cnz), 2) * 0.18;
    const lum = clamp((0.56 + ndotl * 0.48 + rim) * shadeMul, 0.44, 1.0);

    const charIdx = charOverride !== null
      ? charOverride
      : clamp(Math.floor(lum * (RAMP_LEN - 1)), 4, RAMP_LEN - 1);

    this.charBuf[idx] = charIdx;
    this.colorBuf[idx] = baseColorFn(lum);
  }

  renderFrame(elapsedSeconds, extraAngleY = 0, extraTiltX = 0, autoAngleOverride = null, wilt = 0) {
    this.clear();
    if (this.cols <= 0 || this.rows <= 0) return;

    const wiltAmt = clamp(wilt, 0, 1);
    const tiltX = clamp(this.camTiltX + extraTiltX, -0.35, 0.55);
    this.cosCamX = Math.cos(tiltX);
    this.sinCamX = Math.sin(tiltX);

    const charAspect = 0.52;
    const fitHeight = this.rows / (1.06 * charAspect);
    const fitWidth = this.cols / 1.34;
    const scalePx = Math.min(fitHeight, fitWidth);
    const centerX = this.cols * 0.5;
    const centerY = this.rows * 0.52;

    const baseSpeed = 0.46;
    let autoAngleY = 0;
    if (autoAngleOverride !== null) {
      autoAngleY = autoAngleOverride;
    } else if (elapsedSeconds > DEPLOY_DURATION) {
      const rotT = elapsedSeconds - DEPLOY_DURATION;
      const tau = 1.4;
      autoAngleY = baseSpeed * (rotT - tau * (1 - Math.exp(-rotT / tau)));
    }

    const angleY = autoAngleY + extraAngleY;
    const rotSin = Math.sin(angleY);
    const rotCos = Math.cos(angleY);

    for (let i = 0; i < this.bouquet.length; i++) {
      const flower = this.bouquet[i];
      const localT = elapsedSeconds - flower.start;
      if (localT <= 0) continue;

      // Subtle stem bow when wilting
      const p2 = [flower.p2[0], flower.p2[1] - wiltAmt * 0.06, flower.p2[2]];
      const p3 = [flower.p3[0], flower.p3[1] - wiltAmt * 0.08, flower.p3[2]];

      const stemP = easeOutCubic(localT / flower.stemDuration);
      this.drawStem(flower, p2, p3, stemP, wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect);

      for (let l = 0; l < flower.leaves.length; l++) {
        const leaf = flower.leaves[l];
        const leafT = localT - leaf.startOffset;
        if (leafT <= 0 || stemP < leaf.stemT) continue;
        const leafP = easeOutBack(leafT / 1.65, 1.15);
        this.drawLeaf(flower, p2, p3, leaf, clamp(leafP, 0, 1.06), wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect);
      }

      const bloomT = localT - flower.bloomOffset;
      if (bloomT > 0 && stemP > 0.72) {
        const rawBloom = clamp(bloomT / flower.bloomDuration, 0, 1);
        const swellP = easeOutCubic(clamp(rawBloom / 0.25, 0, 1));
        const openP = rawBloom > 0.22 ? easeOutBack((rawBloom - 0.22) / 0.78, 1.25) : 0;
        const tipPos = cubicBezier(flower.p0, flower.p1, p2, p3, stemP);
        this.drawParametricFlower(flower, tipPos, swellP, openP, wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect);
      }
    }
  }

  drawStem(flower, p2, p3, stemP, wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect) {
    const steps = Math.max(12, Math.ceil(64 * stemP));
    const radius = 0.015 * flower.scale;

    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * stemP;
      const pos = cubicBezier(flower.p0, flower.p1, p2, p3, t);
      const tang = cubicBezierTangent(flower.p0, flower.p1, p2, p3, t);

      const upRef = Math.abs(tang[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const uAxis = normalize(...cross(tang[0], tang[1], tang[2], upRef[0], upRef[1], upRef[2]));
      const vAxis = cross(tang[0], tang[1], tang[2], uAxis[0], uAxis[1], uAxis[2]);

      const ringCount = 10;
      for (let r = 0; r < ringCount; r++) {
        const theta = (r / ringCount) * Math.PI * 2;
        const ct = Math.cos(theta);
        const st = Math.sin(theta);
        const nx = uAxis[0] * ct + vAxis[0] * st;
        const ny = uAxis[1] * ct + vAxis[1] * st;
        const nz = uAxis[2] * ct + vAxis[2] * st;

        this.plot(
          pos[0] + nx * radius,
          pos[1] + ny * radius,
          pos[2] + nz * radius,
          nx, ny, nz,
          (lum) => {
            const base = lum < 0.5 ? mixRgb(STEM_DARK, STEM_MID, lum * 2) : mixRgb(STEM_MID, STEM_LIGHT, (lum - 0.5) * 2);
            return wiltAmt > 0 ? mixPackedRgb(base, DRIED_FOLIAGE, wiltAmt * 0.45) : base;
          },
          null, 1.0,
          rotSin, rotCos, scalePx, centerX, centerY, charAspect
        );
      }
    }
  }

  drawLeaf(flower, p2, p3, leaf, progress, wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect) {
    const base = cubicBezier(flower.p0, flower.p1, p2, p3, leaf.stemT);
    const outX = Math.cos(leaf.az);
    const outZ = Math.sin(leaf.az);
    const sideX = -outZ;
    const sideZ = outX;

    const uSteps = 26;
    const vSteps = 7;
    const len = leaf.length * progress;

    for (let iu = 1; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const dist = u * len;
      const archY = Math.sin(u * Math.PI * 0.78) * 0.12 * leaf.arch - u * u * (0.09 + wiltAmt * 0.08) * leaf.arch;
      const halfW = leaf.width * Math.sin(Math.pow(u, 0.72) * Math.PI);

      const slopeY = 0.45 - u * 0.65;
      const nx = outX * 0.35;
      const ny = 0.85 + slopeY * 0.2;
      const nz = outZ * 0.35;

      for (let iv = -vSteps; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        const px = base[0] + outX * dist + sideX * (v * halfW);
        const py = base[1] + archY - Math.abs(v) * 0.01;
        const pz = base[2] + outZ * dist + sideZ * (v * halfW);

        this.plot(
          px, py, pz,
          nx, ny, nz,
          (lum) => {
            const c = lum < 0.5 ? mixRgb(LEAF_DARK, LEAF_MID, lum * 2) : mixRgb(LEAF_MID, LEAF_LIGHT, (lum - 0.5) * 2);
            return wiltAmt > 0 ? mixPackedRgb(c, DRIED_FOLIAGE, wiltAmt * 0.45) : c;
          },
          null, 1.0,
          rotSin, rotCos, scalePx, centerX, centerY, charAspect
        );
      }
    }
  }

  drawParametricFlower(flower, origin, swellP, openP, wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect) {
    const spec = this.spec;
    // Gentle downward head droop as the flower wilts
    const axis = normalize(
      flower.flowerAxis[0],
      flower.flowerAxis[1] - wiltAmt * 0.22,
      flower.flowerAxis[2] + wiltAmt * 0.08
    );
    const ref = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t1 = normalize(...cross(axis[0], axis[1], axis[2], ref[0], ref[1], ref[2]));
    const t2 = cross(axis[0], axis[1], axis[2], t1[0], t1[1], t1[2]);

    const flowerScale = flower.scale * (0.28 + 0.72 * swellP);
    const petalLen = (spec.petalLength ?? 0.34) * flowerScale;
    const layers = clamp(spec.layers ?? 1, 1, 3);
    const petalCount = clamp(spec.petalCount ?? 6, 4, 24);
    const baseFlare = spec.flareAngle ?? 1.2;
    const baseRecurve = spec.recurve ?? 0.52;
    const cupDepth = spec.cupDepth ?? 0.022;
    const tipPow = spec.tipPointiness ?? 0.72;
    const hasSpeckles = Boolean(spec.hasSpeckles);

    const pal = flower.variant === "secondary"
      ? (spec.palettes?.secondary || DEFAULT_LILY_CONFIG.flowerSpec.palettes.secondary)
      : (spec.palettes?.primary || DEFAULT_LILY_CONFIG.flowerSpec.palettes.primary);

    // Adjust sampling density so multi-petal flowers stay fast at 60fps
    const totalPetals = petalCount * layers;
    const uSteps = totalPetals > 12 ? 22 : 32;
    const vSteps = totalPetals > 12 ? 6 : 10;

    for (let layer = 0; layer < layers; layer++) {
      const layerRatio = layers > 1 ? layer / (layers - 1) : 0;
      const layerLen = petalLen * (1 - layerRatio * 0.24);
      const layerFlare = baseFlare * (1 - layerRatio * 0.28) + wiltAmt * 0.24;
      const layerAngleOffset = layer * (Math.PI / petalCount);

      for (let p = 0; p < petalCount; p++) {
        const isInner = layers === 1 && petalCount === 6 ? p % 2 === 1 : layer > 0;
        const petalAngle = flower.roll + layerAngleOffset + (p * Math.PI * 2) / petalCount;
        const radX = t1[0] * Math.cos(petalAngle) + t2[0] * Math.sin(petalAngle);
        const radY = t1[1] * Math.cos(petalAngle) + t2[1] * Math.sin(petalAngle);
        const radZ = t1[2] * Math.cos(petalAngle) + t2[2] * Math.sin(petalAngle);

        const lat = cross(axis[0], axis[1], axis[2], radX, radY, radZ);

        const petalOpen = isInner ? clamp(openP * 1.05 - 0.08, 0, 1.08) : openP;
        const flareAngle = lerp(0.18, isInner ? layerFlare * 0.92 : layerFlare, petalOpen);
        const maxHalfW = (spec.petalWidth ?? 0.08) * flowerScale * (1 - layerRatio * 0.16);

        for (let iu = 0; iu <= uSteps; iu++) {
          const u = iu / uSteps;
          const recurve = petalOpen * (baseRecurve + wiltAmt * 0.16) * Math.pow(Math.max(0, u - 0.35) / 0.65, 2);
          const localAngle = flareAngle * Math.pow(u, 0.82) + recurve;

          const rDist = Math.sin(localAngle) * u * layerLen * 1.16;
          const aDist = Math.cos(localAngle * 0.72) * u * layerLen;
          const halfW = maxHalfW * Math.sin(Math.pow(u, tipPow) * Math.PI) * (1 - 0.12 * u);

          const nOut = Math.cos(localAngle);
          const nAx = Math.sin(localAngle);
          const nx = radX * nOut + axis[0] * nAx;
          const ny = radY * nOut + axis[1] * nAx;
          const nz = radZ * nOut + axis[2] * nAx;

          // Subtle downward sag along petal length when wilting
          const sagY = -u * u * wiltAmt * 0.075 * flowerScale;

          for (let iv = -vSteps; iv <= vSteps; iv++) {
            const v = iv / vSteps;
            const cup = (1 - v * v) * cupDepth * flowerScale * Math.sin(u * Math.PI);
            const wx = origin[0] + axis[0] * (aDist + cup) + radX * rDist + lat[0] * (v * halfW);
            const wy = origin[1] + axis[1] * (aDist + cup) + radY * rDist + lat[1] * (v * halfW) + sagY;
            const wz = origin[2] + axis[2] * (aDist + cup) + radZ * rDist + lat[2] * (v * halfW);

            const edgeShade = 1.0 - 0.16 * Math.pow(Math.abs(v), 2.4);
            const throatShade = u < 0.18 ? 0.78 + 0.22 * (u / 0.18) : 1.0;
            const shadeMul = edgeShade * throatShade;

            const isSpeckle = hasSpeckles && u > 0.18 && u < 0.56 && Math.abs(v) < 0.55 && ((iu * 7 + Math.abs(iv) * 13 + p) % 19 === 0);

            this.plot(
              wx, wy, wz,
              nx, ny, nz,
              (lum) => {
                let packed;
                if (u < 0.2) {
                  packed = mixRgb(pal.throat, pal.mid, u / 0.2);
                } else if (isSpeckle && pal.spot) {
                  packed = mixRgb(pal.mid, pal.spot, 0.85);
                } else {
                  const edgeTint = Math.pow(Math.abs(v), 1.4) * 0.45 + u * 0.22;
                  const base = lum < 0.5
                    ? mixRgb(pal.shadow, pal.mid, lum * 2)
                    : mixRgb(pal.mid, pal.bright, (lum - 0.5) * 2);
                  packed = mixPackedRgb(base, pal.bright, edgeTint * 0.35);
                }
                return wiltAmt > 0 ? mixPackedRgb(packed, DRIED_PETAL, wiltAmt * 0.42) : packed;
              },
              isSpeckle ? 2 : null,
              shadeMul,
              rotSin, rotCos, scalePx, centerX, centerY, charAspect
            );
          }
        }
      }
    }

    // Center: either stamens+pistil or textured floral disk (sunflower/daisy/dahlia)
    if (openP > 0.18) {
      if (spec.centerType === "disk") {
        const diskR = (spec.diskRadius ?? 0.085) * flowerScale * clamp((openP - 0.15) / 0.7, 0.2, 1);
        const rSteps = 7;
        for (let ir = 0; ir <= rSteps; ir++) {
          const rFrac = ir / rSteps;
          const r = rFrac * diskR;
          const dome = Math.sqrt(Math.max(0, 1 - rFrac * rFrac)) * diskR * 0.45;
          const aSteps = Math.max(1, Math.round(rFrac * 24));
          for (let ia = 0; ia < aSteps; ia++) {
            const theta = (ia / aSteps) * Math.PI * 2;
            const dx = t1[0] * Math.cos(theta) + t2[0] * Math.sin(theta);
            const dy = t1[1] * Math.cos(theta) + t2[1] * Math.sin(theta);
            const dz = t1[2] * Math.cos(theta) + t2[2] * Math.sin(theta);
            this.plot(
              origin[0] + axis[0] * dome + dx * r,
              origin[1] + axis[1] * dome + dy * r,
              origin[2] + axis[2] * dome + dz * r,
              axis[0] + dx * rFrac * 0.4,
              axis[1] + dy * rFrac * 0.4,
              axis[2] + dz * rFrac * 0.4,
              (lum) => {
                const c = lum < 0.5 ? mixRgb(DISK_DARK, DISK_MID, lum * 2) : mixRgb(DISK_MID, DISK_BRIGHT, (lum - 0.5) * 2);
                return wiltAmt > 0 ? mixPackedRgb(c, DRIED_PETAL, wiltAmt * 0.35) : c;
              },
              (ir + ia) % 2 === 0 ? 10 : 8,
              1.0,
              rotSin, rotCos, scalePx, centerX, centerY, charAspect
            );
          }
        }
      } else {
        const stamenCount = clamp(spec.stamenCount ?? 6, 4, 12);
        const stamenP = clamp((openP - 0.18) / 0.65, 0, 1);
        const stamenLen = 0.24 * flowerScale * stamenP;

        for (let s = 0; s < stamenCount; s++) {
          const sAngle = flower.roll + (s * Math.PI * 2) / stamenCount + 0.26;
          const radX = t1[0] * Math.cos(sAngle) + t2[0] * Math.sin(sAngle);
          const radY = t1[1] * Math.cos(sAngle) + t2[1] * Math.sin(sAngle);
          const radZ = t1[2] * Math.cos(sAngle) + t2[2] * Math.sin(sAngle);

          const steps = 12;
          for (let k = 1; k <= steps; k++) {
            const u = k / steps;
            const spread = 0.34 * u * u;
            const along = u * stamenLen;
            const wx = origin[0] + axis[0] * along + radX * spread * stamenLen;
            const wy = origin[1] + axis[1] * along + radY * spread * stamenLen - u * wiltAmt * 0.04;
            const wz = origin[2] + axis[2] * along + radZ * spread * stamenLen;

            const isAnther = k >= steps - 1;
            this.plot(
              wx, wy, wz,
              radX, axis[1], radZ,
              (lum) => {
                const c = isAnther ? mixRgb(ANTHER_DARK, ANTHER_BRIGHT, lum) : mixRgb(pal.throat, FILAMENT_COLOR, lum);
                return wiltAmt > 0 ? mixPackedRgb(c, DRIED_PETAL, wiltAmt * 0.4) : c;
              },
              isAnther ? RAMP_LEN - 1 : 3,
              1.0,
              rotSin, rotCos, scalePx, centerX, centerY, charAspect
            );
          }
        }

        for (let k = 1; k <= 12; k++) {
          const u = k / 12;
          const along = u * stamenLen * 1.12;
          this.plot(
            origin[0] + axis[0] * along,
            origin[1] + axis[1] * along,
            origin[2] + axis[2] * along,
            axis[0], axis[1], axis[2],
            (lum) => mixRgb(STEM_MID, pal.throat, lum),
            k === 12 ? 8 : 4,
            1.0,
            rotSin, rotCos, scalePx, centerX, centerY, charAspect
          );
        }
      }
    }
  }

  paintToCanvas(ctx, cellW, cellH) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, this.cols * cellW, this.rows * cellH);

    let lastColor = -1;
    const cols = this.cols;
    const rows = this.rows;

    for (let y = 0; y < rows; y++) {
      const rowOffset = y * cols;
      const py = y * cellH;
      for (let x = 0; x < cols; x++) {
        const idx = rowOffset + x;
        const charIdx = this.charBuf[idx];
        if (charIdx === 0) continue;

        const packedColor = this.colorBuf[idx];
        if (packedColor !== lastColor) {
          ctx.fillStyle = rgbToCss(packedColor);
          lastColor = packedColor;
        }
        ctx.fillText(RAMP[charIdx], x * cellW, py);
      }
    }
  }
}
