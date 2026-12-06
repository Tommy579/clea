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
  const mainSpec = config?.flowerSpec || DEFAULT_LILY_CONFIG.flowerSpec;
  const companionSpec = config?.companionSpec || mainSpec?.companionSpec || null;

  const originY = -0.78;
  const waistY = -0.28;
  const totalFlowers = layout.length;

  return layout.map((s, idx) => {
    const scale = clamp(s.scale ?? 1.0, 0.55, 1.45);
    const isCompanion = Boolean(
      companionSpec && (s.companion || s.isCompanion || s.variant === "companion")
    );
    const activeSpec = isCompanion ? companionSpec : mainSpec;
    const droop = clamp(s.droop ?? activeSpec?.droop ?? 0, 0, 1.5);
    const stemClusterCount = clamp(
      Math.round(s.stemClusterCount ?? activeSpec?.stemClusterCount ?? 1),
      1,
      5
    );

    const sinT = Math.sin(s.tilt);
    const cosT = Math.cos(s.tilt);
    const dirX = Math.cos(s.az) * sinT;
    const dirZ = Math.sin(s.az) * sinT;
    const dirY = cosT;

    const tipX = dirX * (0.28 + s.tilt * 0.48);
    const tipZ = dirZ * (0.28 + s.tilt * 0.48);
    const tipY = s.height - droop * 0.03;

    const waistX = dirX * 0.04;
    const waistZ = dirZ * 0.04;

    const p0 = [-dirX * 0.1, originY, -dirZ * 0.1];
    const p1 = [waistX, waistY, waistZ];
    const p2 = [
      lerp(waistX, tipX, 0.55),
      lerp(waistY, tipY, 0.68) + droop * 0.05,
      lerp(waistZ, tipZ, 0.55),
    ];
    const p3 = [tipX, tipY, tipZ];

    const flowerAxis = normalize(
      dirX * 1.05,
      dirY * 0.7 - droop * 0.85,
      dirZ * 1.05 + (s.faceUser ?? 0.5) * 0.92
    );

    const leaves = [];
    for (let l = 0; l < 2; l++) {
      const stemT = 0.68 + l * 0.14;
      const leafAz = s.az + (l === 0 ? -1.2 : 1.2);
      leaves.push({
        stemT,
        az: leafAz,
        length: (0.26 + (idx % 2) * 0.04) * scale,
        width: 0.048 * scale,
        arch: 0.45 + l * 0.12,
        startOffset: 0.5 + l * 0.3,
      });
    }

    // Stagger starts smoothly across 0.25s .. 9.6s so all finish deploying by 15s
    const start = totalFlowers > 1 ? 0.25 + (idx / (totalFlowers - 1)) * 9.3 : 0.25;

    return {
      ...s,
      scale,
      isCompanion,
      droop,
      stemClusterCount,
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
    this.companionSpec = config.companionSpec || this.spec?.companionSpec || null;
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
        const activeSpec = flower.isCompanion && this.companionSpec ? this.companionSpec : this.spec;
        const clusterCount = flower.stemClusterCount || 1;

        if (clusterCount <= 1) {
          const tipPos = cubicBezier(flower.p0, flower.p1, p2, p3, stemP);
          this.drawParametricFlower(
            flower, tipPos, swellP, openP, wiltAmt,
            rotSin, rotCos, scalePx, centerX, centerY, charAspect,
            activeSpec, 1.0
          );
        } else {
          for (let c = 0; c < clusterCount; c++) {
            const frac = c / (clusterCount - 1);
            const tOnStem = stemP * (0.64 + 0.36 * frac);
            const basePos = cubicBezier(flower.p0, flower.p1, p2, p3, tOnStem);
            const tang = cubicBezierTangent(flower.p0, flower.p1, p2, p3, tOnStem);
            const sideAz = flower.az + (c % 2 === 0 ? 0.55 : -0.55) + c * 0.35;
            const outR = (1 - frac * 0.45) * 0.032 * flower.scale;
            const floretPos = [
              basePos[0] + Math.cos(sideAz) * outR,
              basePos[1] - tang[1] * 0.01,
              basePos[2] + Math.sin(sideAz) * outR,
            ];
            const cSwell = clamp(swellP * (1.15 - (1 - frac) * 0.25), 0.15, 1);
            const cOpen = clamp(openP * (1.05 - (1 - frac) * 0.18), 0, 1.08);
            const cScale = 0.72 + 0.28 * frac;
            const floretFlower = {
              ...flower,
              roll: (flower.roll ?? 0) + c * 1.1,
              flowerAxis: normalize(
                flower.flowerAxis[0] * 0.65 + Math.cos(sideAz) * 0.45,
                flower.flowerAxis[1] - 0.18 * (1 - frac),
                flower.flowerAxis[2] * 0.65 + Math.sin(sideAz) * 0.45
              ),
            };
            this.drawParametricFlower(
              floretFlower, floretPos, cSwell, cOpen, wiltAmt,
              rotSin, rotCos, scalePx, centerX, centerY, charAspect,
              activeSpec, cScale
            );
          }
        }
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

  drawParametricFlower(flower, origin, swellP, openP, wiltAmt, rotSin, rotCos, scalePx, centerX, centerY, charAspect, specOverride = null, clusterScale = 1) {
    const spec = specOverride || this.spec;
    // Gentle downward head droop as the flower wilts
    const axis = normalize(
      flower.flowerAxis[0],
      flower.flowerAxis[1] - wiltAmt * 0.22,
      flower.flowerAxis[2] + wiltAmt * 0.08
    );
    const ref = Math.abs(axis[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const t1 = normalize(...cross(axis[0], axis[1], axis[2], ref[0], ref[1], ref[2]));
    const t2 = cross(axis[0], axis[1], axis[2], t1[0], t1[1], t1[2]);

    const flowerScale = flower.scale * clusterScale * (0.28 + 0.72 * swellP);
    const petalLen = clamp(spec.petalLength ?? 0.34, 0.12, 0.44) * flowerScale;
    const basePetalW = clamp(spec.petalWidth ?? 0.082, 0.018, 0.16);
    const layers = clamp(spec.layers ?? 1, 1, 6);
    const petalCount = clamp(spec.petalCount ?? 6, 3, 28);
    const baseFlare = Math.max(0.25, spec.flareAngle ?? 1.2);
    const baseRecurve = Math.max(-0.55, spec.recurve ?? 0.52);
    const innerFlareScale = spec.innerFlareScale ?? null;
    const tipRoll = spec.tipRoll ?? 0;
    const cupDepth = spec.cupDepth ?? 0.022;
    const tipPow = spec.tipPointiness ?? 0.72;
    const petalShape = spec.petalShape || "tapered";
    const petalStyle = spec.petalStyle || "standard";
    const ruffleAmp = spec.ruffleAmp ?? 0;
    const ruffleFreq = spec.ruffleFreq ?? 5;
    const hasSpeckles = Boolean(spec.hasSpeckles);

    const palettes = spec.palettes || DEFAULT_LILY_CONFIG.flowerSpec.palettes;
    const pal = palettes[flower.variant]
      || (flower.variant === "secondary" ? DEFAULT_LILY_CONFIG.flowerSpec.palettes.secondary : null)
      || palettes.primary
      || DEFAULT_LILY_CONFIG.flowerSpec.palettes.primary;

    // Adaptive sampling density so high petalCount, layers, or stem clusters stay fast at 60fps
    const totalPetals = petalCount * layers;
    const clusterCount = flower.stemClusterCount || 1;
    let uSteps = 32;
    let vSteps = 10;
    if (clusterCount > 1 || totalPetals > 36) {
      uSteps = 14;
      vSteps = 4;
    } else if (totalPetals > 20) {
      uSteps = 18;
      vSteps = 5;
    } else if (totalPetals > 12) {
      uSteps = 22;
      vSteps = 6;
    }

    for (let layer = 0; layer < layers; layer++) {
      const layerRatio = layers > 1 ? layer / (layers - 1) : 0;
      const layerLen = petalLen * (1 - layerRatio * 0.24);
      const layerFlare = innerFlareScale !== null
        ? baseFlare * lerp(1, innerFlareScale, layerRatio) + wiltAmt * 0.24
        : baseFlare * (1 - layerRatio * 0.28) + wiltAmt * 0.24;
      const layerAngleOffset = layer * (Math.PI / petalCount);

      for (let p = 0; p < petalCount; p++) {
        const isInner = layers === 1 && petalCount === 6 ? p % 2 === 1 : layer > 0;
        const petalAngle = flower.roll + layerAngleOffset + (p * Math.PI * 2) / petalCount;
        const radX = t1[0] * Math.cos(petalAngle) + t2[0] * Math.sin(petalAngle);
        const radY = t1[1] * Math.cos(petalAngle) + t2[1] * Math.sin(petalAngle);
        const radZ = t1[2] * Math.cos(petalAngle) + t2[2] * Math.sin(petalAngle);

        const lat = cross(axis[0], axis[1], axis[2], radX, radY, radZ);

        const petalOpen = isInner ? clamp(openP * 1.05 - 0.08, 0, 1.08) : openP;

        // Petal style modifiers (standard, iris, orchid)
        const isIrisFall = petalStyle === "iris" && p % 2 === 0;
        const isIrisStandard = petalStyle === "iris" && p % 2 === 1;
        const isOrchidLip = petalStyle === "orchid" && p === 0;
        const isOrchidLateral = petalStyle === "orchid" && (p === 1 || p === petalCount - 1);

        let styleFlareMul = isInner && innerFlareScale === null ? 0.92 : (isInner && layers === 1 ? innerFlareScale : 1.0);
        let styleLenMul = 1.0;
        let styleWidthMul = 1.0;
        let styleRecurve = baseRecurve;

        if (isIrisFall) {
          styleFlareMul *= 1.18;
          styleRecurve = Math.max(baseRecurve, 0.58);
          styleWidthMul = 1.12;
        } else if (isIrisStandard) {
          styleFlareMul *= 0.42;
          styleRecurve = Math.min(baseRecurve, -0.22);
          styleLenMul = 0.92;
        } else if (isOrchidLip) {
          styleFlareMul *= 1.15;
          styleWidthMul = 1.48;
          styleLenMul = 0.95;
          styleRecurve = Math.max(baseRecurve, 0.32);
        } else if (isOrchidLateral) {
          styleWidthMul = 1.18;
        }

        const flareAngle = lerp(0.18, layerFlare * styleFlareMul, petalOpen);
        const pLen = layerLen * styleLenMul;
        const maxHalfW = basePetalW * styleWidthMul * flowerScale * (1 - layerRatio * 0.16);

        for (let iu = 0; iu <= uSteps; iu++) {
          const u = iu / uSteps;
          const recurve = petalOpen * (styleRecurve + wiltAmt * 0.16) * Math.pow(Math.max(0, u - 0.35) / 0.65, 2);
          const rollTerm = tipRoll !== 0 && u > 0.72
            ? petalOpen * tipRoll * Math.pow((u - 0.72) / 0.28, 2)
            : 0;
          const localAngle = flareAngle * Math.pow(u, 0.82) + recurve + rollTerm;

          const rDist = Math.sin(localAngle) * u * pLen * 1.16;
          const aDist = Math.cos(localAngle * 0.72) * u * pLen;

          let widthProfile;
          if (petalShape === "rounded") {
            widthProfile = Math.sin(Math.pow(u, 0.52) * Math.PI) * (0.85 + 0.25 * Math.sin(u * Math.PI));
          } else if (petalShape === "fan") {
            widthProfile = (0.22 + 0.78 * Math.pow(u, 0.62)) * Math.sin(Math.min(1, u * 1.05) * Math.PI * 0.88);
          } else {
            widthProfile = Math.sin(Math.pow(u, tipPow) * Math.PI) * (1 - 0.12 * u);
          }
          const halfW = maxHalfW * widthProfile;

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
            const ruffle = (ruffleAmp > 0 || isOrchidLip)
              ? Math.sin(u * Math.PI * ruffleFreq + v * 2.5)
                * (ruffleAmp > 0 ? ruffleAmp : 0.012)
                * flowerScale
                * Math.pow(Math.abs(v), 0.7) * u
              : 0;

            const axDisp = aDist + cup + ruffle;
            const wx = origin[0] + axis[0] * axDisp + radX * rDist + lat[0] * (v * halfW);
            const wy = origin[1] + axis[1] * axDisp + radY * rDist + lat[1] * (v * halfW) + sagY;
            const wz = origin[2] + axis[2] * axDisp + radZ * rDist + lat[2] * (v * halfW);

            const edgeShade = 1.0 - 0.16 * Math.pow(Math.abs(v), 2.4);
            const throatShade = u < 0.18 ? 0.78 + 0.22 * (u / 0.18) : 1.0;
            const shadeMul = edgeShade * throatShade;

            const isSpeckle = hasSpeckles && u > 0.18 && u < 0.56 && Math.abs(v) < 0.55 && ((iu * 7 + Math.abs(iv) * 13 + p) % 19 === 0);
            const isSignal = (isIrisFall || isOrchidLip) && u > 0.14 && u < 0.44 && Math.abs(v) < 0.36;

            this.plot(
              wx, wy, wz,
              nx, ny, nz,
              (lum) => {
                let packed;
                if (u < 0.2 || isSignal) {
                  packed = mixRgb(pal.throat, pal.mid, isSignal ? 0.25 : u / 0.2);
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

    // Optional trumpet/cup corona (e.g., daffodil / narcissus)
    if (spec.hasCorona && openP > 0.15) {
      const cLen = (spec.coronaLength ?? 0.12) * flowerScale * clamp((openP - 0.12) / 0.72, 0.2, 1);
      const cRad = (spec.coronaRadius ?? 0.052) * flowerScale;
      const cFlare = spec.coronaFlare ?? 0.45;
      const cRuffle = spec.coronaRuffle ?? 0.012;
      const cPal = spec.coronaPalette || pal;
      const cStepsU = 12;
      const cStepsT = 22;

      for (let iu = 0; iu <= cStepsU; iu++) {
        const u = iu / cStepsU;
        const baseR = cRad * (0.65 + u * (0.35 + cFlare));
        const along = u * cLen;
        for (let it = 0; it < cStepsT; it++) {
          const theta = (it / cStepsT) * Math.PI * 2;
          const ruffleR = cRuffle * flowerScale * Math.pow(u, 1.5) * Math.sin(theta * 9);
          const r = baseR + ruffleR;
          const dx = t1[0] * Math.cos(theta) + t2[0] * Math.sin(theta);
          const dy = t1[1] * Math.cos(theta) + t2[1] * Math.sin(theta);
          const dz = t1[2] * Math.cos(theta) + t2[2] * Math.sin(theta);

          this.plot(
            origin[0] + axis[0] * along + dx * r,
            origin[1] + axis[1] * along + dy * r,
            origin[2] + axis[2] * along + dz * r,
            dx * 0.85 + axis[0] * 0.35,
            dy * 0.85 + axis[1] * 0.35,
            dz * 0.85 + axis[2] * 0.35,
            (lum) => {
              const base = lum < 0.5
                ? mixRgb(cPal.shadow || pal.shadow, cPal.mid || pal.mid, lum * 2)
                : mixRgb(cPal.mid || pal.mid, cPal.bright || pal.bright, (lum - 0.5) * 2);
              const rimMix = u > 0.78 && cPal.spot ? mixPackedRgb(base, cPal.spot, (u - 0.78) * 3.5) : base;
              return wiltAmt > 0 ? mixPackedRgb(rimMix, DRIED_PETAL, wiltAmt * 0.4) : rimMix;
            },
            null,
            0.95,
            rotSin, rotCos, scalePx, centerX, centerY, charAspect
          );
        }
      }
    }

    // Center: "none", "disk" (textured floral disk), or "stamens" (default)
    const centerType = spec.centerType || "stamens";
    if (openP > 0.18 && centerType !== "none") {
      if (centerType === "disk") {
        const diskR = clamp(spec.diskRadius ?? 0.085, 0.03, 0.15) * flowerScale * clamp((openP - 0.15) / 0.7, 0.2, 1);
        const dPal = spec.diskPalette || {};
        const dDark = dPal.dark || DISK_DARK;
        const dMid = dPal.mid || DISK_MID;
        const dBright = dPal.bright || DISK_BRIGHT;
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
                const c = lum < 0.5 ? mixRgb(dDark, dMid, lum * 2) : mixRgb(dMid, dBright, (lum - 0.5) * 2);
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
