import { AsciiBouquetRenderer, DEPLOY_DURATION } from "../lilys/bouquet.js";
import weeklyBouquet from "./weekly-bouquet.json";

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d", { alpha: false });
const renderer = new AsciiBouquetRenderer(weeklyBouquet);

const FONT_FAMILY =
  "'SFMono-Regular', 'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

const MESSAGE =
  weeklyBouquet.message ||
  "Un petit bouquet pour toi cette semaine ❤️";
const SCRAMBLE_CHARS = "@#%&*+=-~:;?/\\^<>[]{}01$!";
const PER_CHAR_DELAY = 0.085;
const SCRAMBLE_DURATION = 0.55;

const segmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter("fr", { granularity: "grapheme" })
    : null;

function splitGraphemes(str) {
  if (segmenter) {
    return Array.from(segmenter.segment(str), (s) => s.segment);
  }
  return Array.from(str);
}

const MESSAGE_GRAPHEME_COUNT = splitGraphemes(MESSAGE).length;
const REVEAL_START = Math.max(
  0,
  DEPLOY_DURATION - ((MESSAGE_GRAPHEME_COUNT - 1) * PER_CHAR_DELAY + SCRAMBLE_DURATION)
);

function computeWilt() {
  const params = new URLSearchParams(window.location.search);
  const override = params.get("wilt");
  if (override !== null && override !== "") {
    const val = Number(override);
    if (!Number.isNaN(val)) {
      return Math.max(0, Math.min(1, val));
    }
  }
  const generatedMs = Date.parse(weeklyBouquet.generatedAt);
  if (Number.isNaN(generatedMs)) return 0;
  const ageDays = (Date.now() - generatedMs) / 86400000;
  return Math.max(0, Math.min(1, ageDays / 6.5));
}

const currentWilt = computeWilt();

let cellW = 4;
let cellH = 7;
let fontSize = 6;
let vw = window.innerWidth;
let vh = window.innerHeight;

function setupGrid() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const minDim = Math.min(vw, vh);
  fontSize = Math.max(5, Math.min(8, Math.round(minDim / 130)));

  ctx.font = `600 ${fontSize}px ${FONT_FAMILY}`;
  const measuredW = ctx.measureText("M").width;
  cellW = Math.max(3.0, measuredW);
  cellH = Math.max(5.5, Math.round(fontSize * 1.15));

  const cols = Math.max(72, Math.floor(vw / cellW));
  const rows = Math.max(48, Math.floor(vh / cellH));

  canvas.width = Math.floor(vw * dpr);
  canvas.height = Math.floor(vh * dpr);
  canvas.style.width = `${vw}px`;
  canvas.style.height = `${vh}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  renderer.resize(cols, rows);
}

function layoutMessageLines(text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) {
    return [{ text, offset: 0 }];
  }

  const words = text.split(" ");
  const lines = [];
  let currentLine = "";
  let lineOffset = 0;
  let cursor = 0;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (currentLine && ctx.measureText(candidate).width > maxWidth) {
      lines.push({ text: currentLine, offset: lineOffset });
      lineOffset = cursor;
      currentLine = word;
    } else {
      currentLine = candidate;
    }
    cursor += word.length + 1;
  }

  if (currentLine) {
    lines.push({ text: currentLine, offset: lineOffset });
  }

  return lines;
}

function drawAsciiScrambleText(elapsedSeconds) {
  if (elapsedSeconds < REVEAL_START) return;

  const textSize = Math.max(13, Math.min(22, Math.round(vw / 46)));
  ctx.save();
  ctx.font = `600 ${textSize}px ${FONT_FAMILY}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  const maxWidth = vw * 0.88;
  const lines = layoutMessageLines(MESSAGE, maxWidth);
  const lineHeight = textSize * 1.45;
  const baseY = Math.min(vh * 0.82, vh * 0.52 + Math.min(vw, vh) * 0.36);
  const startY = baseY - ((lines.length - 1) * lineHeight) / 2;

  const scrambleTick = Math.floor(elapsedSeconds * 22);

  ctx.shadowColor = "rgba(0, 0, 0, 0.95)";
  ctx.shadowBlur = 12;

  for (let l = 0; l < lines.length; l++) {
    const line = lines[l];
    const chars = splitGraphemes(line.text);
    const totalW = ctx.measureText(line.text).width;
    let cursorX = (vw - totalW) / 2;
    const py = startY + l * lineHeight;

    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      const charW = ctx.measureText(ch).width;
      const globalIdx = line.offset + i;

      if (ch === " ") {
        cursorX += charW;
        continue;
      }

      const charStart = REVEAL_START + globalIdx * PER_CHAR_DELAY;
      if (elapsedSeconds < charStart) {
        cursorX += charW;
        continue;
      }

      const charLock = charStart + SCRAMBLE_DURATION;
      if (elapsedSeconds < charLock) {
        const symIdx =
          (scrambleTick * 7 + globalIdx * 13 + l * 31) % SCRAMBLE_CHARS.length;
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.fillText(SCRAMBLE_CHARS[symIdx], cursorX, py);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.fillText(ch, cursorX, py);
      }

      cursorX += charW;
    }
  }

  ctx.restore();
}

setupGrid();
window.addEventListener("resize", setupGrid, { passive: true });

let startTime = null;
let lastFrameTime = null;
let autoAngleY = 0;
let userAngleY = 0;
let userTiltX = 0;
let velY = 0;
let isDragging = false;
let activePointerId = null;
let lastPointerX = 0;
let lastPointerY = 0;

canvas.addEventListener("pointerdown", (e) => {
  if (activePointerId !== null) return;
  activePointerId = e.pointerId;
  isDragging = true;
  velY = 0;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener("pointermove", (e) => {
  if (!isDragging || e.pointerId !== activePointerId) return;
  const dx = e.clientX - lastPointerX;
  const dy = e.clientY - lastPointerY;
  lastPointerX = e.clientX;
  lastPointerY = e.clientY;

  const sensitivity = 0.0085;
  const deltaY = dx * sensitivity;
  userAngleY += deltaY;
  userTiltX = Math.max(-0.35, Math.min(0.45, userTiltX + dy * 0.004));
  velY = deltaY * 45;
});

function endDrag(e) {
  if (e.pointerId !== activePointerId) return;
  isDragging = false;
  activePointerId = null;
}

canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);

function loop(now) {
  if (startTime === null) {
    startTime = now;
    lastFrameTime = now;
  }

  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  const elapsedSeconds = (now - startTime) / 1000;

  if (!isDragging) {
    if (Math.abs(velY) > 0.0005) {
      userAngleY += velY * dt;
      velY *= Math.exp(-dt * 4.5);
    } else {
      velY = 0;
    }

    if (elapsedSeconds > DEPLOY_DURATION) {
      const rotT = elapsedSeconds - DEPLOY_DURATION;
      const speed = 0.46 * (1 - Math.exp(-rotT / 1.4));
      autoAngleY += speed * dt;
    }
  }

  renderer.renderFrame(elapsedSeconds, userAngleY, userTiltX, autoAngleY, currentWilt);

  ctx.font = `600 ${fontSize}px ${FONT_FAMILY}`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";
  renderer.paintToCanvas(ctx, cellW, cellH);

  drawAsciiScrambleText(elapsedSeconds);

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
