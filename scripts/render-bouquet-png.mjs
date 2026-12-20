// Renders stills of the weekly ASCII bouquet for the iPhone widget, with the same renderer and
// glyph painting as the /flowers page:
//   public/flowers/bouquet.png            portrait, facing front
//   public/flowers/bouquet-0..7.png       square, turned by 45° each (the widget rotates through them)
//   public/flowers/bouquet.json           species, message, dates and image names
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
const SCALE = 1; // keeps each PNG small for the widget
const ANGLES = 8;

const monoFont =
  ["DejaVu Sans Mono", "Liberation Mono", "Noto Sans Mono"].find((f) => (GlobalFonts.has ? GlobalFonts.has(f) : true)) ||
  "monospace";

const probe = createCanvas(10, 10).getContext("2d");
probe.font = `600 ${FONT_SIZE}px "${monoFont}"`;
const cellW = Math.max(3.0, probe.measureText("M").width);
const cellH = Math.max(5.5, Math.round(FONT_SIZE * 1.15));

// Wilt by age, as computeWilt() in main.js does.
const generatedMs = Date.parse(bouquet.generatedAt);
const ageDays = Number.isNaN(generatedMs) ? 0 : (Date.now() - generatedMs) / 86400000;
const wilt = Math.max(0, Math.min(1, ageDays / 6.5));

const renderer = new AsciiBouquetRenderer(bouquet);

function still(rows, angle, crop = null) {
  const width = Math.ceil(COLS * cellW);
  const height = Math.ceil(rows * cellH);
  const canvas = createCanvas(Math.round(width * SCALE), Math.round(height * SCALE));
  const ctx = canvas.getContext("2d");
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  renderer.resize(COLS, rows);
  // Fully bloomed (t = 30 s), auto rotation fixed to `angle`, no drag.
  renderer.renderFrame(30, 0, 0, angle, wilt);
  ctx.font = `600 ${FONT_SIZE}px "${monoFont}"`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  renderer.paintToCanvas(ctx, cellW, cellH);
  if (!crop) return canvas.toBuffer("image/png");
  // A square cut of the portrait frame, a little below its top edge, so the tallest bloom stays whole.
  const side = canvas.width;
  const square = createCanvas(side, side);
  square.getContext("2d").drawImage(canvas, 0, -Math.round(crop * cellH * SCALE));
  return square.toBuffer("image/png");
}

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "bouquet.png"), still(92, 0));

const turns = [];
for (let i = 0; i < ANGLES; i++) {
  const name = `bouquet-${i}.png`;
  writeFileSync(resolve(outDir, name), still(92, (i * 2 * Math.PI) / ANGLES, 4));
  turns.push(name);
}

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
    turns,
  })
);
console.log(`bouquet.png + ${ANGLES} turns (square), font ${monoFont}, wilt ${wilt.toFixed(2)}`);
