import { useEffect, useRef, useState } from "react";
import { OBJECTIVES, POIS, POI_BY_ID } from "./data";
import type { GameState, Poi } from "./types";

/**
 * Grande carte interactive de Nice Centre & Port Lympia.
 *
 * Rendu canvas : fond stylise (mer, colline, quartiers), marqueurs d'objectifs
 * principaux et points d'interet secondaires, position du joueur et de Cléa.
 * Le clic sur un marqueur affiche son detail.
 */

const WORLD = 1200; // metres
const PAD = 40;

export function BigMap({
  state,
  player,
  clea,
  onClose,
}: {
  state: GameState;
  player: { x: number; z: number; yaw: number };
  clea: { x: number; z: number };
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selected, setSelected] = useState<Poi | null>(null);
  const [size, setSize] = useState({ w: 720, h: 720 });

  useEffect(() => {
    const onResize = () => {
      const maxW = Math.min(window.innerWidth - 120, 820);
      const maxH = Math.min(window.innerHeight - 200, 820);
      const s = Math.max(320, Math.min(maxW, maxH));
      setSize({ w: s, h: s });
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const toScreen = (x: number, z: number) => {
    const inner = size.w - PAD * 2;
    return {
      px: PAD + ((x + WORLD / 2) / WORLD) * inner,
      py: PAD + ((z + WORLD / 2) / WORLD) * inner,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio, 2);
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const inner = size.w - PAD * 2;
    const scale = inner / WORLD;

    ctx.clearRect(0, 0, size.w, size.h);

    // Fond.
    ctx.fillStyle = "#0d1622";
    ctx.fillRect(0, 0, size.w, size.h);

    // Terre.
    ctx.fillStyle = "#1c2a38";
    ctx.fillRect(PAD, PAD, inner, inner);

    // Mer (z > 300).
    const seaY = PAD + ((300 + WORLD / 2) / WORLD) * inner;
    const seaGrad = ctx.createLinearGradient(0, seaY, 0, PAD + inner);
    seaGrad.addColorStop(0, "#1a4a68");
    seaGrad.addColorStop(1, "#0e2a40");
    ctx.fillStyle = seaGrad;
    ctx.fillRect(PAD, seaY, inner, PAD + inner - seaY);

    // Colline du Château.
    const hill = toScreen(215, 175);
    const hillR = 110 * scale;
    const hillGrad = ctx.createRadialGradient(hill.px, hill.py, 0, hill.px, hill.py, hillR);
    hillGrad.addColorStop(0, "rgba(90,130,70,0.75)");
    hillGrad.addColorStop(1, "rgba(60,90,50,0.15)");
    ctx.fillStyle = hillGrad;
    ctx.beginPath();
    ctx.arc(hill.px, hill.py, hillR, 0, Math.PI * 2);
    ctx.fill();

    // Bassin du port.
    const b0 = toScreen(345, 135);
    const b1 = toScreen(575, 315);
    ctx.fillStyle = "rgba(30,90,130,0.85)";
    ctx.fillRect(b0.px, b0.py, b1.px - b0.px, b1.py - b0.py);
    ctx.strokeStyle = "rgba(140,200,240,0.5)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b0.px, b0.py, b1.px - b0.px, b1.py - b0.py);

    // Coulée Verte.
    const cv0 = toScreen(-210, -190);
    const cv1 = toScreen(-150, 30);
    ctx.fillStyle = "rgba(70,120,60,0.6)";
    ctx.fillRect(cv0.px, cv0.py, cv1.px - cv0.px, cv1.py - cv0.py);

    // Place Masséna (damier).
    const m0 = toScreen(-328, -8);
    const m1 = toScreen(-232, 88);
    ctx.fillStyle = "rgba(230,230,230,0.18)";
    ctx.fillRect(m0.px, m0.py, m1.px - m0.px, m1.py - m0.py);

    // Promenade des Anglais.
    const p0 = toScreen(-600, 283);
    const p1 = toScreen(90, 301);
    ctx.fillStyle = "rgba(200,190,170,0.35)";
    ctx.fillRect(p0.px, p0.py, p1.px - p0.px, p1.py - p0.py);

    // Grille.
    ctx.strokeStyle = "rgba(120,160,200,0.08)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) {
      const p = PAD + (inner / 8) * i;
      ctx.beginPath();
      ctx.moveTo(p, PAD);
      ctx.lineTo(p, PAD + inner);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(PAD, p);
      ctx.lineTo(PAD + inner, p);
      ctx.stroke();
    }

    // Cadre.
    ctx.strokeStyle = "rgba(120,190,240,0.4)";
    ctx.lineWidth = 2;
    ctx.strokeRect(PAD, PAD, inner, inner);

    // POI.
    for (const poi of POIS) {
      const { px, py } = toScreen(poi.x, poi.z);
      const visited = state.visited.includes(poi.id);
      const isObjective = OBJECTIVES[state.objectiveIndex] === poi.id;
      const isSelected = selected?.id === poi.id;
      const r = poi.kind === "principal" ? 7 : 4.5;

      if (isObjective) {
        ctx.beginPath();
        ctx.arc(px, py, r + 7, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,210,120,0.9)";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Halo pulsant.
        ctx.beginPath();
        ctx.arc(px, py, r + 12, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255,210,120,0.3)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = visited
        ? "#6ac88a"
        : isObjective
          ? "#ffd27a"
          : poi.kind === "principal"
            ? "#e8a04a"
            : "#8aa8c0";
      ctx.fill();
      ctx.strokeStyle = isSelected ? "#ffffff" : "rgba(0,0,0,0.5)";
      ctx.lineWidth = isSelected ? 2.5 : 1;
      ctx.stroke();

      // Libelle pour les objectifs principaux.
      if (poi.kind === "principal" || isSelected) {
        ctx.font = isSelected ? "bold 12px system-ui, sans-serif" : "11px system-ui, sans-serif";
        ctx.fillStyle = isSelected ? "#ffffff" : "rgba(220,235,250,0.85)";
        ctx.textAlign = "center";
        ctx.fillText(poi.name, px, py - r - 8);
      }
    }

    // Cléa.
    const c = toScreen(clea.x, clea.z);
    ctx.beginPath();
    ctx.arc(c.px, c.py, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ff8ab0";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Joueur.
    const p = toScreen(player.x, player.z);
    ctx.save();
    ctx.translate(p.px, p.py);
    ctx.rotate(-player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fillStyle = "#7fd4ff";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Rose des vents.
    ctx.fillStyle = "rgba(200,220,240,0.85)";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", size.w / 2, PAD - 14);
    ctx.fillText("S", size.w / 2, size.h - PAD + 22);
    ctx.fillText("O", PAD - 20, size.h / 2);
    ctx.fillText("E", size.w - PAD + 20, size.h / 2);
  }, [size, player, clea, state.visited, state.objectiveIndex, selected]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let best: Poi | null = null;
    let bestDist = 22;
    for (const poi of POIS) {
      const { px, py } = toScreen(poi.x, poi.z);
      const d = Math.hypot(px - x, py - y);
      if (d < bestDist) {
        bestDist = d;
        best = poi;
      }
    }
    setSelected(best);
  };

  const objectiveId = OBJECTIVES[state.objectiveIndex];
  const objective = objectiveId ? POI_BY_ID[objectiveId] : null;

  return (
    <div className="dn-modal" role="dialog" aria-label="Carte de Nice">
      <div className="dn-modal__panel dn-map-panel">
        <header className="dn-modal__head">
          <div>
            <h2>Nice — Centre &amp; Port Lympia</h2>
            <p className="dn-modal__sub">
              {state.visited.length} / {POIS.length} lieux découverts
            </p>
          </div>
          <button type="button" className="dn-btn dn-btn--close" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <div className="dn-map-body">
          <canvas
            ref={canvasRef}
            style={{ width: size.w, height: size.h, cursor: "crosshair" }}
            onClick={handleClick}
            aria-label="Carte interactive"
          />

          <aside className="dn-map-side">
            {objective && (
              <div className="dn-map-card dn-map-card--objective">
                <span className="dn-map-card__tag">Objectif principal</span>
                <strong>{objective.name}</strong>
                <span className="dn-map-card__district">{objective.district}</span>
                <p>{objective.description}</p>
              </div>
            )}

            {selected ? (
              <div className="dn-map-card">
                <span className="dn-map-card__tag">
                  {selected.kind === "principal" ? "Lieu principal" : "Point d'intérêt"}
                </span>
                <strong>{selected.name}</strong>
                <span className="dn-map-card__district">{selected.district}</span>
                <p>{selected.description}</p>
                <span className="dn-map-card__state">
                  {state.visited.includes(selected.id) ? "✓ Déjà visité" : "À découvrir"}
                </span>
              </div>
            ) : (
              <div className="dn-map-card dn-map-card--hint">
                <p>Clique sur un marqueur pour voir le détail du lieu.</p>
                <ul className="dn-map-legend">
                  <li><span className="dn-dot dn-dot--objective" /> Objectif en cours</li>
                  <li><span className="dn-dot dn-dot--main" /> Lieu principal</li>
                  <li><span className="dn-dot dn-dot--secondary" /> Point d'intérêt</li>
                  <li><span className="dn-dot dn-dot--visited" /> Déjà visité</li>
                  <li><span className="dn-dot dn-dot--clea" /> Cléa</li>
                </ul>
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
