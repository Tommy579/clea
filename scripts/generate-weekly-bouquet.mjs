import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOUQUET_PATH = resolve(root, "src/flowers/weekly-bouquet.json");
const HISTORY_PATH = resolve(root, "src/flowers/history.json");

const API_KEY = process.env.GEMINI_API_KEY;

function clamp(v, min, max) {
  const n = Number(v);
  if (Number.isNaN(n)) return min;
  return n < min ? min : n > max ? max : n;
}

function clampRgb(rgb, minFloor = 110) {
  if (!Array.isArray(rgb) || rgb.length < 3) return [220, 160, 140];
  return [
    Math.round(clamp(rgb[0], minFloor, 255)),
    Math.round(clamp(rgb[1], minFloor, 255)),
    Math.round(clamp(rgb[2], minFloor, 255)),
  ];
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

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  required: ["species", "message", "flowerSpec"],
  properties: {
    species: { type: "STRING" },
    message: { type: "STRING" },
    flowerSpec: {
      type: "OBJECT",
      required: [
        "petalCount",
        "layers",
        "petalLength",
        "petalWidth",
        "flareAngle",
        "recurve",
        "cupDepth",
        "tipPointiness",
        "centerType",
        "stamenCount",
        "diskRadius",
        "hasSpeckles",
        "palettes",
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
        centerType: { type: "STRING", enum: ["stamens", "disk"] },
        stamenCount: { type: "INTEGER" },
        diskRadius: { type: "NUMBER" },
        hasSpeckles: { type: "BOOLEAN" },
        palettes: {
          type: "OBJECT",
          required: ["primary", "secondary"],
          properties: {
            primary: {
              type: "OBJECT",
              required: ["shadow", "mid", "bright", "throat", "spot"],
              properties: {
                shadow: { type: "ARRAY", items: { type: "INTEGER" } },
                mid: { type: "ARRAY", items: { type: "INTEGER" } },
                bright: { type: "ARRAY", items: { type: "INTEGER" } },
                throat: { type: "ARRAY", items: { type: "INTEGER" } },
                spot: { type: "ARRAY", items: { type: "INTEGER" } },
              },
            },
            secondary: {
              type: "OBJECT",
              required: ["shadow", "mid", "bright", "throat", "spot"],
              properties: {
                shadow: { type: "ARRAY", items: { type: "INTEGER" } },
                mid: { type: "ARRAY", items: { type: "INTEGER" } },
                bright: { type: "ARRAY", items: { type: "INTEGER" } },
                throat: { type: "ARRAY", items: { type: "INTEGER" } },
                spot: { type: "ARRAY", items: { type: "INTEGER" } },
              },
            },
          },
        },
      },
    },
  },
};

async function main() {
  if (!API_KEY) {
    console.error("Missing GEMINI_API_KEY environment variable.");
    process.exit(1);
  }
  const history = JSON.parse(readFileSync(HISTORY_PATH, "utf8"));
  const current = JSON.parse(readFileSync(BOUQUET_PATH, "utf8"));

  const prompt = `Tu es botaniste et poète pour un petit site privé destiné à Cléa.
Chaque samedi, tu conçois un nouveau bouquet de fleurs en 3D ASCII sur fond noir pur (#000000).

Contraintes strictes :
1. Choisis une NOUVELLE espèce de fleur (en français) qui n'est PAS dans cette liste récente : ${JSON.stringify(history.recentSpecies)}.
   Exemples : Tulipe, Tournesol, Dahlia, Marguerite, Orchidée, Camélia, Renoncule, Iris, Fleur de cerisier, Anémone, Lotus, Pavot.
2. Adapte les paramètres 3D à la silhouette réelle de cette fleur :
   - petalCount: 5..20 (ex: 5-6 pour tulipe/orchidée/cerisier, 10-16 pour pivoine/dahlia/marguerite/tournesol)
   - layers: 1..3 (1 pour fleurs simples, 2-3 pour fleurs doubles type pivoine/dahlia/renoncule)
   - petalLength: 0.22..0.38, petalWidth: 0.035..0.11
   - flareAngle: 0.55..1.35 (petit pour tulipe en coupe, grand pour tournesol/marguerite)
   - recurve: -0.1..0.55, cupDepth: 0.01..0.04, tipPointiness: 0.45..1.05
   - centerType: "disk" pour tournesol/marguerite/dahlia/anémone, "stamens" sinon
   - palettes: couleurs CHAUDES et LUMINEUSES sur fond noir (shadow >= 120 sur au moins 2 canaux, mid >= 180, bright >= 225).
3. Rédige "message" en français (8 à 16 mots) :
   - Mignon, sincère, naturel, PAS bateau ni cliché IA.
   - Ne répète pas les phrases récentes : ${JSON.stringify(history.recentMessages)}.
   - Emojis : 0 ou 1 emoji maximum, UNIQUEMENT parmi ❤️ ou 🥰 (jamais les deux, et pas obligatoire).`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.9,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rawJson = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawJson) {
    throw new Error("Empty Gemini response");
  }

  const parsed = JSON.parse(rawJson);
  const spec = parsed.flowerSpec;

  const validated = {
    generatedAt: new Date().toISOString(),
    species: String(parsed.species || "Fleur").trim(),
    message: sanitizeMessage(parsed.message),
    flowerSpec: {
      petalCount: Math.round(clamp(spec.petalCount, 5, 20)),
      layers: Math.round(clamp(spec.layers, 1, 3)),
      petalLength: Number(clamp(spec.petalLength, 0.22, 0.38).toFixed(3)),
      petalWidth: Number(clamp(spec.petalWidth, 0.035, 0.11).toFixed(3)),
      flareAngle: Number(clamp(spec.flareAngle, 0.55, 1.35).toFixed(3)),
      recurve: Number(clamp(spec.recurve, -0.1, 0.55).toFixed(3)),
      cupDepth: Number(clamp(spec.cupDepth, 0.01, 0.04).toFixed(3)),
      tipPointiness: Number(clamp(spec.tipPointiness, 0.45, 1.05).toFixed(3)),
      centerType: spec.centerType === "disk" ? "disk" : "stamens",
      stamenCount: Math.round(clamp(spec.stamenCount, 4, 10)),
      diskRadius: Number(clamp(spec.diskRadius, 0.045, 0.11).toFixed(3)),
      hasSpeckles: Boolean(spec.hasSpeckles),
      palettes: {
        primary: {
          shadow: clampRgb(spec.palettes.primary.shadow, 115),
          mid: clampRgb(spec.palettes.primary.mid, 150),
          bright: clampRgb(spec.palettes.primary.bright, 200),
          throat: clampRgb(spec.palettes.primary.throat, 120),
          spot: clampRgb(spec.palettes.primary.spot, 90),
        },
        secondary: {
          shadow: clampRgb(spec.palettes.secondary.shadow, 115),
          mid: clampRgb(spec.palettes.secondary.mid, 150),
          bright: clampRgb(spec.palettes.secondary.bright, 200),
          throat: clampRgb(spec.palettes.secondary.throat, 120),
          spot: clampRgb(spec.palettes.secondary.spot, 90),
        },
      },
    },
    bouquetLayout: current.bouquetLayout,
  };

  writeFileSync(BOUQUET_PATH, `${JSON.stringify(validated, null, 2)}\n`);

  const updatedHistory = {
    recentSpecies: [...history.recentSpecies, validated.species].slice(-12),
    recentMessages: [...history.recentMessages, validated.message].slice(-12),
  };
  writeFileSync(HISTORY_PATH, `${JSON.stringify(updatedHistory, null, 2)}\n`);

  console.log(`Generated weekly bouquet: ${validated.species} — "${validated.message}"`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
