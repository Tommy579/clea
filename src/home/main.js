import { AsciiBouquetRenderer, DEPLOY_DURATION } from "../flowers/bouquet.js";
import weeklyBouquet from "../flowers/weekly-bouquet.json";

const FONT_FAMILY =
  "'SFMono-Regular', 'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

function computeWilt(generatedAt) {
  const generatedMs = Date.parse(generatedAt);
  if (Number.isNaN(generatedMs)) return 0;
  const ageDays = (Date.now() - generatedMs) / 86400000;
  return Math.max(0, Math.min(1, ageDays / 6.5));
}

function updateFlowersDescription() {
  const desc = document.getElementById("flowers-desc");
  if (!desc || !weeklyBouquet) return;

  const parts = [weeklyBouquet.species, weeklyBouquet.style].filter(Boolean);
  if (parts.length === 0) return;

  const summary = parts.join(", ");
  const theme = weeklyBouquet.colorTheme ? ` (${weeklyBouquet.colorTheme})` : "";
  desc.textContent = `Bouquet de la semaine : ${summary}${theme}. Renouvelé chaque samedi.`;
}

function mountBouquetPreview(canvas, renderer, { animate = false, wilt = 0, initialAngle = 0 } = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  let cssW = 0;
  let cssH = 0;
  let cellW = 3;
  let cellH = 5;
  let fontSize = 4;
  let offsetX = 0;
  let offsetY = 0;

  let angleY = initialAngle;
  let isVisible = true;
  let rafId = 0;
  let lastFrameMs = 0;
  let lastDrawMs = 0;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function setupSize() {
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, Math.round(rect.width));
    cssH = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const minDim = Math.min(cssW, cssH);
    fontSize = Math.max(3.2, Math.min(5.2, minDim / 52));

    ctx.font = `600 ${fontSize}px ${FONT_FAMILY}`;
    cellW = Math.max(2.1, ctx.measureText("M").width);
    cellH = Math.max(3.8, fontSize * 1.15);

    const cols = Math.max(40, Math.floor(cssW / cellW));
    const rows = Math.max(28, Math.floor(cssH / cellH));

    offsetX = (cssW - cols * cellW) * 0.5;
    offsetY = (cssH - rows * cellH) * 0.5;

    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    renderer.resize(cols, rows);
  }

  function drawFrame() {
    if (cssW <= 0 || cssH <= 0) return;

    renderer.renderFrame(DEPLOY_DURATION + 2, 0, 0, angleY, wilt);

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, cssW, cssH);

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.font = `600 ${fontSize}px ${FONT_FAMILY}`;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    renderer.paintToCanvas(ctx, cellW, cellH);
    ctx.restore();
  }

  function shouldAnimate() {
    return animate && isVisible && !document.hidden && !reducedMotionQuery.matches;
  }

  function tick(now) {
    rafId = 0;
    if (!shouldAnimate()) return;

    if (lastFrameMs === 0) {
      lastFrameMs = now;
      lastDrawMs = now;
    }

    const elapsedSinceDraw = now - lastDrawMs;
    if (elapsedSinceDraw >= 1000 / 24) {
      const dt = Math.min(0.1, (now - lastFrameMs) / 1000);
      lastFrameMs = now;
      lastDrawMs = now;
      angleY += dt * 0.32;
      drawFrame();
    }

    rafId = requestAnimationFrame(tick);
  }

  function syncAnimation() {
    if (shouldAnimate()) {
      if (!rafId) {
        lastFrameMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  setupSize();
  drawFrame();

  if (typeof ResizeObserver !== "undefined") {
    const resizeObserver = new ResizeObserver(() => {
      setupSize();
      drawFrame();
    });
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener(
      "resize",
      () => {
        setupSize();
        drawFrame();
      },
      { passive: true }
    );
  }

  if (animate) {
    if (typeof IntersectionObserver !== "undefined") {
      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
          syncAnimation();
        },
        { threshold: 0.05 }
      );
      observer.observe(canvas);
    }

    document.addEventListener("visibilitychange", syncAnimation);
    reducedMotionQuery.addEventListener("change", syncAnimation);
    syncAnimation();
  }
}

updateFlowersDescription();

const flowersCanvas = document.getElementById("preview-flowers");
if (flowersCanvas) {
  mountBouquetPreview(flowersCanvas, new AsciiBouquetRenderer(weeklyBouquet), {
    animate: true,
    wilt: computeWilt(weeklyBouquet.generatedAt),
    initialAngle: 0.15,
  });
}
