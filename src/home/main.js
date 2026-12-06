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

/**
 * Aperçu « Un soir à Nice » : une scène nocturne stylisée (mer, promenade,
 * palmiers, lune) dessinée en canvas 2D, avec un léger défilement parallaxe.
 * Volontairement légère : aucun import de three.js sur la page d'accueil.
 */
function mountDateNicePreview(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let rafId = 0;
  let lastMs = 0;
  let elapsed = 0;
  let isVisible = true;

  // Étoiles générées une fois, en coordonnées relatives.
  const stars = Array.from({ length: 46 }, (_, i) => {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((i * 4523 + 7919) % 104729) / 104729;
    return { x: r1, y: r2 * 0.55, r: 0.4 + r1 * 1.1, tw: r2 * Math.PI * 2 };
  });

  function setupSize() {
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, Math.round(rect.width));
    cssH = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawPalm(x, baseY, height, sway) {
    ctx.strokeStyle = "rgba(12, 20, 30, 0.95)";
    ctx.lineWidth = Math.max(1.4, height * 0.035);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.5, baseY - height * 0.55, x + sway, baseY - height);
    ctx.stroke();

    const tipX = x + sway;
    const tipY = baseY - height;
    ctx.lineWidth = Math.max(1, height * 0.022);
    for (let i = 0; i < 6; i += 1) {
      const angle = -Math.PI * 0.92 + (i / 5) * Math.PI * 0.84;
      const len = height * (0.34 + (i % 2) * 0.1);
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(
        tipX + Math.cos(angle) * len * 0.6,
        tipY + Math.sin(angle) * len * 0.6 - len * 0.16,
        tipX + Math.cos(angle) * len,
        tipY + Math.sin(angle) * len + len * 0.22
      );
      ctx.stroke();
    }
  }

  function drawFrame(t) {
    if (cssW <= 0 || cssH <= 0) return;

    const horizon = cssH * 0.52;

    // Ciel nocturne.
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#070d16");
    sky.addColorStop(0.55, "#0d1a2b");
    sky.addColorStop(1, "#1b3350");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cssW, horizon);

    // Étoiles scintillantes.
    for (const star of stars) {
      const alpha = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.6 + star.tw));
      ctx.fillStyle = `rgba(226, 238, 252, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x * cssW, star.y * horizon, star.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lune et son halo.
    const moonX = cssW * 0.78;
    const moonY = horizon * 0.34;
    const moonR = Math.max(6, Math.min(cssW, cssH) * 0.055);
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 4.2);
    halo.addColorStop(0, "rgba(226, 238, 252, 0.34)");
    halo.addColorStop(1, "rgba(226, 238, 252, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eef4fb";
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Mer avec reflets animés.
    const sea = ctx.createLinearGradient(0, horizon, 0, cssH);
    sea.addColorStop(0, "#16324f");
    sea.addColorStop(1, "#0a1622");
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizon, cssW, cssH - horizon);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizon, cssW, cssH - horizon);
    ctx.clip();
    for (let i = 0; i < 16; i += 1) {
      const y = horizon + ((i + 1) / 17) * (cssH - horizon);
      const amp = 1.2 + (i / 16) * 3.4;
      const phase = t * (0.7 + i * 0.06) + i * 0.9;
      ctx.strokeStyle = `rgba(150, 196, 236, ${(0.05 + (i / 16) * 0.16).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= cssW; x += 6) {
        const yy = y + Math.sin(x * 0.035 + phase) * amp;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    // Reflet de la lune sur l'eau.
    const glint = ctx.createLinearGradient(moonX, horizon, moonX, cssH);
    glint.addColorStop(0, "rgba(238, 244, 251, 0.30)");
    glint.addColorStop(1, "rgba(238, 244, 251, 0)");
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.moveTo(moonX - moonR * 0.9, horizon);
    ctx.lineTo(moonX + moonR * 0.9, horizon);
    ctx.lineTo(moonX + moonR * 2.6, cssH);
    ctx.lineTo(moonX - moonR * 2.6, cssH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Promenade des Anglais (bande claire en avant-plan).
    const promY = cssH * 0.82;
    const prom = ctx.createLinearGradient(0, promY, 0, cssH);
    prom.addColorStop(0, "#243447");
    prom.addColorStop(1, "#101a26");
    ctx.fillStyle = prom;
    ctx.beginPath();
    ctx.moveTo(0, promY + 4);
    ctx.lineTo(cssW, promY - 2);
    ctx.lineTo(cssW, cssH);
    ctx.lineTo(0, cssH);
    ctx.closePath();
    ctx.fill();

    // Lampadaires de la promenade.
    const lampCount = Math.max(3, Math.round(cssW / 78));
    for (let i = 0; i < lampCount; i += 1) {
      const x = ((i + 0.5) / lampCount) * cssW;
      const baseY = promY + 6 + (i % 2) * 3;
      const h = cssH * 0.13;
      ctx.strokeStyle = "rgba(180, 205, 230, 0.5)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY - h);
      ctx.stroke();

      const glow = ctx.createRadialGradient(x, baseY - h, 0, x, baseY - h, h * 0.85);
      glow.addColorStop(0, "rgba(255, 226, 168, 0.55)");
      glow.addColorStop(1, "rgba(255, 226, 168, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, baseY - h, h * 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 236, 190, 0.92)";
      ctx.beginPath();
      ctx.arc(x, baseY - h, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Palmiers qui se balancent doucement.
    const sway = Math.sin(t * 0.9) * cssW * 0.012;
    drawPalm(cssW * 0.12, promY + 10, cssH * 0.34, sway);
    drawPalm(cssW * 0.9, promY + 8, cssH * 0.28, -sway * 0.8);
  }

  function shouldAnimate() {
    return isVisible && !document.hidden && !reducedMotionQuery.matches;
  }

  function tick(now) {
    rafId = 0;
    if (!shouldAnimate()) return;
    if (lastMs === 0) lastMs = now;
    const dt = Math.min(0.1, (now - lastMs) / 1000);
    lastMs = now;
    elapsed += dt;
    drawFrame(elapsed);
    rafId = requestAnimationFrame(tick);
  }

  function syncAnimation() {
    if (shouldAnimate()) {
      if (!rafId) {
        lastMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  setupSize();
  drawFrame(0);

  if (typeof ResizeObserver !== "undefined") {
    const resizeObserver = new ResizeObserver(() => {
      setupSize();
      drawFrame(elapsed);
    });
    resizeObserver.observe(canvas);
  } else {
    window.addEventListener(
      "resize",
      () => {
        setupSize();
        drawFrame(elapsed);
      },
      { passive: true }
    );
  }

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

updateFlowersDescription();

mountDateNicePreview(document.getElementById("preview-date-nice"));

const flowersCanvas = document.getElementById("preview-flowers");
if (flowersCanvas) {
  mountBouquetPreview(flowersCanvas, new AsciiBouquetRenderer(weeklyBouquet), {
    animate: true,
    wilt: computeWilt(weeklyBouquet.generatedAt),
    initialAngle: 0.15,
  });
}
