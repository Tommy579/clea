// Renders a still of the weekly ASCII bouquet to public/flowers/bouquet.png (+ bouquet.json),
// with the same renderer and glyph painting as the /flowers page, for the iPhone widget.
// Needs @napi-rs/canvas (installed in the deploy workflow, not a project dependency).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts } from "@napi-rs/canvas";
import { AsciiBouquetRenderer } from "../src/flowers/bouquet.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bouquet = JSON.parse(readFileSync(resolve(root, "src/flowers/weekly-bouquet.json"), "utf8"));
const outDir = resolve(root, "public/flowers");

// Same look as the page: monospace at 600 weight, cell = width of "M" x round(1.15 x font size).
const FONT_SIZE = 8;
const COLS = 120;
const ROWS = 92;
const SCALE = 1; // pixels per CSS pixel; keeps the PNG small for the widget

const monoFont = ["DejaVu Sans Mono", "Liberation Mono", "Noto Sans Mono", "monospace"].find((f) =>
  GlobalFonts.has ? GlobalFonts.has(f) : true
) || "monospace";

const probe = createCanvas(10, 10).getContext("2d");
probe.font = `600 ${FONT_SIZE}px "${monoFont}"`;
const cellW = Math.max(3.0, probe.measureText("M").width);
const cellH = Math.max(5.5, Math.round(FONT_SIZE * 1.15));

const width = Math.ceil(COLS * cellW);
const height = Math.ceil(ROWS * cellH);
const canvas = createCanvas(width * SCALE, height * SCALE);
const ctx = canvas.getContext("2d");
ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

// Wilt by age, as computeWilt() in main.js does.
const generatedMs = Date.parse(bouquet.generatedAt);
const ageDays = Number.isNaN(generatedMs) ? 0 : (Date.now() - generatedMs) / 86400000;
const wilt = Math.max(0, Math.min(1, ageDays / 6.5));

const renderer = new AsciiBouquetRenderer(bouquet);
renderer.resize(COLS, ROWS);
// Fully bloomed (t = 30 s), facing front (auto rotation 0), no drag.
renderer.renderFrame(30, 0, 0, 0, wilt);

ctx.font = `600 ${FONT_SIZE}px "${monoFont}"`;
ctx.textBaseline = "top";
ctx.textAlign = "left";
renderer.paintToCanvas(ctx, cellW, cellH);

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "bouquet.png"), canvas.toBuffer("image/png"));
writeFileSync(
  resolve(outDir, "bouquet.json"),
  JSON.stringify({
    renderedAt: new Date().toISOString(),
    wilt: Math.round(wilt * 100) / 100,
    generatedAt: bouquet.generatedAt,
    species: bouquet.species,
    style: bouquet.style,
    colorTheme: bouquet.colorTheme,
    message: bouquet.message,
    image: "bouquet.png",
    width: width * SCALE,
    height: height * SCALE,
  })
);
console.log(`bouquet.png ${width * SCALE}x${height * SCALE}, font ${monoFont}, wilt ${wilt.toFixed(2)}`);
