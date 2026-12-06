import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOUQUET_PATH = resolve(root, "src/flowers/weekly-bouquet.json");
const HISTORY_PATH = resolve(root, "src/flowers/history.json");

const API_KEY = process.env.GEMINI_API_KEY;

function clamp(v, min, max) {
  const n = Number(v);
  if (Number.isNaN(n)) return min;
  return n < min ? min : n > max ? max : n;
}

export function clampRgb(rgb, minMaxChannel = 115) {
  if (!Array.isArray(rgb) || rgb.length < 3) return [220, 120, 100];
  let r = clamp(rgb[0], 0, 255);
  let g = clamp(rgb[1], 0, 255);
  let b = clamp(rgb[2], 0, 255);
  const peak = Math.max(r, g, b);
  if (peak <= 0) return [minMaxChannel, minMaxChannel, minMaxChannel];
  if (peak < minMaxChannel) {
    const scale = minMaxChannel / peak;
    r = Math.min(255, r * scale);
    g = Math.min(255, g * scale);
    b = Math.min(255, b * scale);
  }
  return [Math.round(r), Math.round(g), Math.round(b)];
}

export function clampDarkRgb(rgb, maxChannel = 120) {
  if (!Array.isArray(rgb) || rgb.length < 3) return [36, 20, 18];
  let r = clamp(rgb[0], 0, 255);
  let g = clamp(rgb[1], 0, 255);
  let b = clamp(rgb[2], 0, 255);
  const peak = Math.max(r, g, b);
  if (peak > maxChannel && peak > 0) {
    const scale = maxChannel / peak;
    r *= scale;
    g *= scale;
    b *= scale;
  }
  return [Math.round(r), Math.round(g), Math.round(b)];
}

/**
 * Enforce emoji policy:
 * - Only ❤️ or 🥰 are allowed (never any other emoji)
 * - At most 1 emoji total in the entire message
 */
export function sanitizeMessage(raw) {
  let text = String(raw || "").trim();
  const hasHeart = text.includes("❤️") || text.includes("❤");
  const hasSmilingHearts = text.includes("🥰");

  // Strip all Extended_Pictographic / variation selectors / ZWJ
  text = text
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (hasSmilingHearts && !hasHeart) {
    text = `${text} 🥰`;
  } else if (hasHeart) {
    text = `${text} ❤️`;
  }
  return text;
}

const GEMINI_MODELS = [
  process.env.GEMINI_MODEL || "gemini-3.8-flash",
  "gemini-2.5-flash",
].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);

const RGB_SCHEMA = { type: "ARRAY", items: { type: "INTEGER" } };
const PALETTE_SCHEMA = {
  type: "OBJECT",
  required: ["shadow", "mid", "bright", "throat", "spot"],
  properties: {
    shadow: RGB_SCHEMA,
    mid: RGB_SCHEMA,
    bright: RGB_SCHEMA,
    throat: RGB_SCHEMA,
    spot: RGB_SCHEMA,
  },
};
const DISK_PALETTE_SCHEMA = {
  type: "OBJECT",
  required: ["dark", "mid", "bright"],
  properties: { dark: RGB_SCHEMA, mid: RGB_SCHEMA, bright: RGB_SCHEMA },
};

const FLOWER_SPEC_SCHEMA = {
  type: "OBJECT",
  required: [
    "petalCount", "layers", "petalLength", "petalWidth", "flareAngle", "recurve",
    "cupDepth", "tipPointiness", "petalShape", "petalStyle", "centerType",
    "stamenCount", "diskRadius", "hasSpeckles", "palettes",
  ],
  properties: {
    petalCount: { type: "INTEGER" },
    layers: { type: "INTEGER" },
    petalLength: { type: "NUMBER" },
    petalWidth: { type: "NUMBER" },
    flareAngle: { type: "NUMBER" },
    recurve: { type: "NUMBER" },
    cupDepth: { type: "NUMBER" },
    tipPointiness: { type: "NUMBER" },
    petalShape: { type: "STRING", enum: ["tapered", "rounded", "fan"] },
    petalStyle: { type: "STRING", enum: ["standard", "iris", "orchid"] },
    innerFlareScale: { type: "NUMBER" },
    tipRoll: { type: "NUMBER" },
    ruffleAmp: { type: "NUMBER" },
    ruffleFreq: { type: "NUMBER" },
    droop: { type: "NUMBER" },
    stemClusterCount: { type: "INTEGER" },
    hasCorona: { type: "BOOLEAN" },
    coronaLength: { type: "NUMBER" },
    coronaRadius: { type: "NUMBER" },
    coronaFlare: { type: "NUMBER" },
    coronaRuffle: { type: "NUMBER" },
    coronaPalette: PALETTE_SCHEMA,
    centerType: { type: "STRING", enum: ["stamens", "disk", "none"] },
    stamenCount: { type: "INTEGER" },
    diskRadius: { type: "NUMBER" },
    diskPalette: DISK_PALETTE_SCHEMA,
    hasSpeckles: { type: "BOOLEAN" },
    palettes: {
      type: "OBJECT",
      required: ["primary", "secondary"],
      properties: {
        primary: PALETTE_SCHEMA,
        secondary: PALETTE_SCHEMA,
        accent: PALETTE_SCHEMA,
        quaternary: PALETTE_SCHEMA,
      },
    },
  },
};

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["species", "style", "colorTheme", "message", "flowerSpec", "bouquetLayout"],
  properties: {
    species: { type: "STRING" },
    style: { type: "STRING" },
    colorTheme: { type: "STRING" },
    message: { type: "STRING" },
    flowerSpec: FLOWER_SPEC_SCHEMA,
    companionSpec: FLOWER_SPEC_SCHEMA,
    bouquetLayout: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["az", "tilt", "height", "scale", "variant", "roll", "faceUser", "companion"],
        properties: {
          az: { type: "NUMBER" },
          tilt: { type: "NUMBER" },
          height: { type: "NUMBER" },
          scale: { type: "NUMBER" },
          variant: { type: "STRING", enum: ["primary", "secondary", "accent", "quaternary", "companion"] },
          roll: { type: "NUMBER" },
          faceUser: { type: "NUMBER" },
          companion: { type: "BOOLEAN" },
        },
      },
    },
  },
};

export function buildPrompt(history = {}) {
  const recentSpecies = JSON.stringify(history.recentSpecies || []);
  const recentMessages = JSON.stringify(history.recentMessages || []);
  const recentStyles = JSON.stringify(history.recentStyles || []);
  const recentColorThemes = JSON.stringify(history.recentColorThemes || []);
  return `Tu es botaniste et poète pour un petit site privé destiné à Cléa.
Chaque samedi, tu crées un bouquet 3D ASCII radicalement différent sur fond noir pur (#000000).

Règle d'or — CHANGEMENT RADICAL chaque semaine :
- Espèce nouvelle (en français) absente de : ${recentSpecies}
- Style nouveau (ex: champêtre, sculptural, japonais, solaire, bohème, nocturne, rococo) absent de : ${recentStyles}
- Thème couleur neuf (ex: vermillon & or, cobalt & crème, magenta & abricot, jaune vif & cuivre) absent de : ${recentColorThemes}

Paramètres 3D riches :
- flowerSpec : petalCount (3..28), layers (1..6), petalLength (0.12..0.44), petalWidth (0.018..0.16), flareAngle (0.25..1.45), recurve (-0.55..0.65), cupDepth (0.008..0.055), tipPointiness (0.35..1.2), petalShape ("tapered"|"rounded"|"fan"), petalStyle ("standard"|"iris"|"orchid"), innerFlareScale (0.25..1.25), tipRoll (-0.3..0.45), ruffleAmp (0..0.03), ruffleFreq (2..10), droop (0..1.2), stemClusterCount (1..5).
- Jonquille/Narcisse : hasCorona=true, coronaLength (0.07..0.18), coronaRadius (0.03..0.085), coronaFlare (0.2..0.8), coronaRuffle (0..0.025), coronaPalette.
- Centre : centerType ("stamens"|"disk"|"none"), stamenCount (4..12), diskRadius (0.03..0.15), diskPalette (dark sombre pour cœur noir/brun/violet, mid, bright).
- Palettes (primary, secondary, optionnellement accent & quaternary) : couleurs SATURÉES et VIBRANTES (évite le pastel fade, garde les teintes pures comme rouge profond [210,25,35], bleu roi [45,95,235], jaune or [255,215,35]).
- companionSpec (optionnel) : fleurettes secondaires (ex: gypsophile, muguet, myosotis, boutons) pour les tiges avec companion=true.
- bouquetLayout : 4 à 11 tiges variées (az 0..6.28, tilt 0.12..0.95, height 0.36..1.05, scale 0.55..1.45, variant, roll 0..6.28, faceUser 0..1, companion).

Message français (8 à 16 mots), sincère, naturel, différent de : ${recentMessages}.
Emojis : 0 ou 1 maximum, UNIQUEMENT ❤️ ou 🥰.`;
}

async function generateWithGemini(prompt) {
  let lastErr;
  for (const model of GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.95,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (rawJson) return JSON.parse(rawJson);
      lastErr = new Error(`Empty Gemini response from ${model}`);
    } else {
      const errText = await res.text();
      lastErr = new Error(`Gemini API error (${model} ${res.status}): ${errText}`);
      if (res.status !== 404 && res.status !== 400) break;
    }
  }
  throw lastErr;
}
function sanitizePalette(pal, fallback) {
  const src = pal && typeof pal === "object" ? pal : fallback || {};
  return {
    shadow: clampRgb(src.shadow, 105),
    mid: clampRgb(src.mid, 155),
    bright: clampRgb(src.bright, 205),
    throat: clampRgb(src.throat, 110),
    spot: clampRgb(src.spot, 95),
  };
}

export function sanitizeFlowerSpec(rawSpec = {}) {
  const spec = rawSpec && typeof rawSpec === "object" ? rawSpec : {};
  const rawPal = spec.palettes && typeof spec.palettes === "object" ? spec.palettes : {};
  const primary = sanitizePalette(rawPal.primary);
  const secondary = sanitizePalette(rawPal.secondary, primary);
  const palettes = { primary, secondary };
  if (rawPal.accent) palettes.accent = sanitizePalette(rawPal.accent, secondary);
  if (rawPal.quaternary) palettes.quaternary = sanitizePalette(rawPal.quaternary, primary);

  const out = {
    petalCount: Math.round(clamp(spec.petalCount ?? 6, 3, 28)),
    layers: Math.round(clamp(spec.layers ?? 1, 1, 6)),
    petalLength: Number(clamp(spec.petalLength ?? 0.3, 0.12, 0.44).toFixed(3)),
    petalWidth: Number(clamp(spec.petalWidth ?? 0.08, 0.018, 0.16).toFixed(3)),
    flareAngle: Number(clamp(spec.flareAngle ?? 0.9, 0.25, 1.45).toFixed(3)),
    recurve: Number(clamp(spec.recurve ?? 0.15, -0.55, 0.65).toFixed(3)),
    cupDepth: Number(clamp(spec.cupDepth ?? 0.022, 0.008, 0.055).toFixed(3)),
    tipPointiness: Number(clamp(spec.tipPointiness ?? 0.7, 0.35, 1.2).toFixed(3)),
    petalShape: ["tapered", "rounded", "fan"].includes(spec.petalShape) ? spec.petalShape : "tapered",
    petalStyle: ["standard", "iris", "orchid"].includes(spec.petalStyle) ? spec.petalStyle : "standard",
    innerFlareScale: spec.innerFlareScale != null ? Number(clamp(spec.innerFlareScale, 0.2, 1.35).toFixed(3)) : null,
    tipRoll: Number(clamp(spec.tipRoll ?? 0, -0.35, 0.45).toFixed(3)),
    ruffleAmp: Number(clamp(spec.ruffleAmp ?? 0, 0, 0.035).toFixed(4)),
    ruffleFreq: Number(clamp(spec.ruffleFreq ?? 5, 1, 12).toFixed(2)),
    droop: Number(clamp(spec.droop ?? 0, 0, 1.2).toFixed(3)),
    stemClusterCount: Math.round(clamp(spec.stemClusterCount ?? 1, 1, 5)),
    hasCorona: Boolean(spec.hasCorona),
    centerType: ["stamens", "disk", "none"].includes(spec.centerType) ? spec.centerType : "stamens",
    stamenCount: Math.round(clamp(spec.stamenCount ?? 6, 0, 14)),
    diskRadius: Number(clamp(spec.diskRadius ?? 0.06, 0.03, 0.15).toFixed(3)),
    hasSpeckles: Boolean(spec.hasSpeckles),
    palettes,
  };
  if (out.hasCorona) {
    out.coronaLength = Number(clamp(spec.coronaLength ?? 0.11, 0.06, 0.2).toFixed(3));
    out.coronaRadius = Number(clamp(spec.coronaRadius ?? 0.05, 0.025, 0.095).toFixed(3));
    out.coronaFlare = Number(clamp(spec.coronaFlare ?? 0.45, 0.1, 0.9).toFixed(3));
    out.coronaRuffle = Number(clamp(spec.coronaRuffle ?? 0.012, 0, 0.03).toFixed(4));
    if (spec.coronaPalette) out.coronaPalette = sanitizePalette(spec.coronaPalette, primary);
  }
  if (spec.diskPalette && typeof spec.diskPalette === "object") {
    out.diskPalette = {
      dark: clampDarkRgb(spec.diskPalette.dark, 110),
      mid: clampRgb(spec.diskPalette.mid, 120),
      bright: clampRgb(spec.diskPalette.bright, 175),
    };
  }
  return out;
}

export function sanitizeBouquetLayout(rawLayout, availableVariants = ["primary", "secondary"], hasCompanion = false) {
  const list = Array.isArray(rawLayout) && rawLayout.length > 0 ? rawLayout.slice(0, 11) : [
    { az: 1.57, tilt: 0.28, height: 0.72, scale: 1.15, variant: "primary", roll: 0.35, faceUser: 0.95, companion: false },
    { az: 0.95, tilt: 0.55, height: 0.9, scale: 1.05, variant: "secondary", roll: 1.1, faceUser: 0.75, companion: false },
    { az: 2.2, tilt: 0.55, height: 0.88, scale: 1.05, variant: "secondary", roll: 2.1, faceUser: 0.75, companion: false },
    { az: 4.7, tilt: 0.5, height: 0.78, scale: 1.0, variant: "primary", roll: 0.8, faceUser: 0.2, companion: false },
  ];
  const initialLen = list.length;
  while (list.length < 4) {
    const base = list[list.length % initialLen];
    list.push({ ...base, az: (Number(base.az || 0) + 1.57 * list.length) % 6.283 });
  }
  return list.map((s, idx) => {
    const companion = Boolean(hasCompanion && (s?.companion || s?.variant === "companion"));
    const v = String(s?.variant || "primary");
    const variant = companion ? "companion" : (availableVariants.includes(v) ? v : availableVariants[idx % availableVariants.length]);
    return {
      az: Number(clamp(s?.az ?? idx * 0.9, 0, 6.283).toFixed(3)),
      tilt: Number(clamp(s?.tilt ?? 0.5, 0.12, 0.95).toFixed(3)),
      height: Number(clamp(s?.height ?? 0.72, 0.36, 1.05).toFixed(3)),
      scale: Number(clamp(s?.scale ?? 1.0, 0.55, 1.45).toFixed(3)),
      variant,
      roll: Number(clamp(s?.roll ?? 0.5, 0, 6.283).toFixed(3)),
      faceUser: Number(clamp(s?.faceUser ?? 0.5, 0, 1).toFixed(3)),
      companion,
    };
  });
}

export function sanitizeConfig(parsed = {}) {
  const flowerSpec = sanitizeFlowerSpec(parsed.flowerSpec);
  const rawCompanion = parsed.companionSpec || parsed.flowerSpec?.companionSpec || null;
  const companionSpec = rawCompanion ? sanitizeFlowerSpec(rawCompanion) : null;
  const variants = Object.keys(flowerSpec.palettes);
  const out = {
    generatedAt: new Date().toISOString(),
    species: String(parsed.species || "Fleur").trim(),
    style: String(parsed.style || "champêtre").trim(),
    colorTheme: String(parsed.colorTheme || "solaire & contrasté").trim(),
    message: sanitizeMessage(parsed.message),
    flowerSpec,
    bouquetLayout: sanitizeBouquetLayout(parsed.bouquetLayout, variants, Boolean(companionSpec)),
  };
  if (companionSpec) out.companionSpec = companionSpec;
  return out;
}

async function main() {
  if (!API_KEY) {
    console.error("Missing GEMINI_API_KEY environment variable.");
    process.exit(1);
  }
  const history = JSON.parse(readFileSync(HISTORY_PATH, "utf8"));
  const parsed = await generateWithGemini(buildPrompt(history));
  const validated = sanitizeConfig(parsed);

  writeFileSync(BOUQUET_PATH, `${JSON.stringify(validated, null, 2)}\n`);
  const updatedHistory = {
    recentSpecies: [...(history.recentSpecies || []), validated.species].slice(-12),
    recentMessages: [...(history.recentMessages || []), validated.message].slice(-12),
    recentStyles: [...(history.recentStyles || []), validated.style].slice(-12),
    recentColorThemes: [...(history.recentColorThemes || []), validated.colorTheme].slice(-12),
  };
  writeFileSync(HISTORY_PATH, `${JSON.stringify(updatedHistory, null, 2)}\n`);
  console.log(`Generated weekly bouquet: ${validated.species} (${validated.style}) — "${validated.message}"`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
