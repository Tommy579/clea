import { useEffect, useRef } from "react";
import { DAY_END_MINUTES, DAY_START_MINUTES, formatClock, POIS, POI_BY_ID, OBJECTIVES } from "./data";
import type { GameState, Poi } from "./types";

/* ------------------------------------------------------------------ */
/*  Jauge                                                              */
/* ------------------------------------------------------------------ */

function Gauge({
  label,
  value,
  max = 100,
  color,
  icon,
  suffix,
}: {
  label: string;
  value: number;
  max?: number;
  color: string;
  icon: string;
  suffix?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="dn-gauge" title={`${label} : ${Math.round(value)}${suffix ?? ""}`}>
      <span className="dn-gauge__icon" aria-hidden="true">
        {icon}
      </span>
      <div className="dn-gauge__body">
        <div className="dn-gauge__label">
          <span>{label}</span>
          <span className="dn-gauge__value">
            {Math.round(value)}
            {suffix ?? ""}
          </span>
        </div>
        <div className="dn-gauge__track">
          <div
            className="dn-gauge__fill"
            style={{ width: `${pct}%`, background: color }}
          />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Minimap radar                                                      */
/* ------------------------------------------------------------------ */

const MINIMAP_RANGE = 150; // metres visibles autour du joueur

export function Minimap({
  player,
  clea,
  state,
}: {
  player: { x: number; z: number; yaw: number };
  clea: { x: number; z: number };
  state: GameState;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const scale = size / (MINIMAP_RANGE * 2);

    ctx.clearRect(0, 0, size, size);

    // Fond radial.
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size / 2);
    grad.addColorStop(0, "rgba(12,22,34,0.92)");
    grad.addColorStop(1, "rgba(6,12,20,0.55)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    ctx.fill();

    // Cercle de portee.
    ctx.strokeStyle = "rgba(120,190,240,0.35)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2 - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Anneaux de distance.
    ctx.strokeStyle = "rgba(120,190,240,0.14)";
    for (const r of [0.33, 0.66]) {
      ctx.beginPath();
      ctx.arc(cx, cy, (size / 2) * r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mer (au sud = bas de la carte).
    const seaTop = cy + (300 - player.z) * scale;
    if (seaTop < size) {
      ctx.fillStyle = "rgba(30,90,130,0.35)";
      ctx.fillRect(0, Math.max(0, seaTop), size, size - Math.max(0, seaTop));
    }

    // POI.
    for (const poi of POIS) {
      const dx = (poi.x - player.x) * scale;
      const dz = (poi.z - player.z) * scale;
      const px = cx + dx;
      const py = cy + dz;
      if (px < 4 || px > size - 4 || py < 4 || py > size - 4) continue;

      const visited = state.visited.includes(poi.id);
      const isObjective = OBJECTIVES[state.objectiveIndex] === poi.id;
      const r = poi.kind === "principal" ? 4 : 2.6;

      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = visited
        ? "rgba(120,200,140,0.85)"
        : isObjective
          ? "rgba(255,210,120,1)"
          : poi.kind === "principal"
            ? "rgba(240,180,90,0.75)"
            : "rgba(180,200,220,0.6)";
      ctx.fill();

      if (isObjective) {
        ctx.strokeStyle = "rgba(255,210,120,0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Cléa.
    const cdx = (clea.x - player.x) * scale;
    const cdz = (clea.z - player.z) * scale;
    const cpx = cx + cdx;
    const cpy = cy + cdz;
    if (cpx > 3 && cpx < size - 3 && cpy > 3 && cpy < size - 3) {
      ctx.beginPath();
      ctx.arc(cpx, cpy, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = "#ff8ab0";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Joueur : triangle oriente.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fillStyle = "#7fd4ff";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Nord.
    ctx.fillStyle = "rgba(200,220,240,0.8)";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", cx, 12);
  }, [player, clea, state.visited, state.objectiveIndex]);

  return (
    <div className="dn-minimap">
      <canvas ref={canvasRef} width={168} height={168} aria-label="Minimap radar" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  HUD principal                                                      */
/* ------------------------------------------------------------------ */

export function Hud({
  state,
  player,
  clea,
  currentPoi,
  onOpenMap,
  onTalk,
  onInteract,
  onActivity,
  onSave,
  onPause,
  onMute,
  onAlbum,
  onStory,
  hasStory,
  hasActivity,
  muted,
}: {
  state: GameState;
  player: { x: number; z: number; yaw: number };
  clea: { x: number; z: number };
  currentPoi: Poi | null;
  onOpenMap: () => void;
  onTalk: () => void;
  onInteract: () => void;
  onActivity: () => void;
  onSave: () => void;
  onPause: () => void;
  onMute: () => void;
  onAlbum: () => void;
  onStory: () => void;
  hasStory: boolean;
  hasActivity: boolean;
  muted: boolean;
}) {
  const objectiveId = OBJECTIVES[state.objectiveIndex];
  const objective = objectiveId ? POI_BY_ID[objectiveId] : null;
  // Progression de la journee = temps ecoule, pas les objectifs visites.
  const dayProgress = Math.round(
    ((state.clockMinutes - DAY_START_MINUTES) / (DAY_END_MINUTES - DAY_START_MINUTES)) * 100
  );
  const dayPct = Math.max(0, Math.min(100, dayProgress));
  const objectivesDone = state.visited.filter((v) => OBJECTIVES.includes(v)).length;

  return (
    <>
      {/* Horloge + phase */}
      <div className="dn-clock">
        <div className="dn-clock__time">{formatClock(state.clockMinutes)}</div>
        <div className="dn-clock__phase">{phaseLabel(state.phase)}</div>
        <div className="dn-clock__bar">
          <div className="dn-clock__bar-fill" style={{ width: `${dayPct}%` }} />
        </div>
        <div className="dn-clock__progress">
          {dayPct}% de la journée · {objectivesDone}/{OBJECTIVES.length} objectifs
        </div>
      </div>

      {/* Jauges */}
      <div className="dn-gauges">
        <Gauge label="Affinité" value={state.affinity} color="linear-gradient(90deg,#ff6b9d,#ff9ec4)" icon="♥" />
        <Gauge label="Romantisme" value={state.romance} color="linear-gradient(90deg,#c86ad8,#e8a0f0)" icon="✿" />
        <Gauge label="Complicité" value={state.complicity} color="linear-gradient(90deg,#4ac8d8,#8ae8f0)" icon="✦" />
        <Gauge label="Énergie" value={state.energy} color="linear-gradient(90deg,#4ad87a,#9ae8a8)" icon="⚡" />
        <Gauge label="Satiété" value={state.hunger} color="linear-gradient(90deg,#e8a03a,#f0c86a)" icon="🍽" />
        <div className="dn-stats">
          <span title="Budget restant">💶 {state.budget} €</span>
          <span title="Souvenirs collectés">📷 {state.souvenirs}</span>
        </div>
      </div>

      {/* Minimap */}
      <Minimap player={player} clea={clea} state={state} />

      {/* Objectif courant */}
      {objective && (
        <div className="dn-objective">
          <span className="dn-objective__tag">Objectif</span>
          <strong>{objective.name}</strong>
          <span className="dn-objective__hint">{objective.hint}</span>
        </div>
      )}

      {/* Invite d'interaction */}
      {currentPoi && (
        <div className="dn-prompt">
          <kbd>E</kbd>
          <span>
            {state.visited.includes(currentPoi.id) ? "Revoir" : "Découvrir"} — {currentPoi.name}
          </span>
        </div>
      )}

      {/* Barre d'actions */}
      <div className="dn-actions">
        <button type="button" className="dn-btn" onClick={onTalk} title="Parler à Cléa (C)">
          💬 Parler
        </button>
        <button type="button" className="dn-btn" onClick={onInteract} title="Interagir (E)">
          ✋ Interagir
        </button>
        <button
          type="button"
          className="dn-btn"
          onClick={onActivity}
          title="Activité du lieu (A)"
          data-highlight={hasActivity ? "true" : "false"}
        >
          ✦ Activité
        </button>
        <button type="button" className="dn-btn" onClick={onOpenMap} title="Grande carte (M)">
          🗺 Carte
        </button>
        <button
          type="button"
          className="dn-btn"
          onClick={onStory}
          title="Décision d'acte (R)"
          data-highlight={hasStory ? "true" : "false"}
        >
          🎭 {hasStory ? "Décider" : "Actes"}
        </button>
        <button type="button" className="dn-btn" onClick={onAlbum} title="Album souvenir (P)">
          📷 Album{state.photos.length > 0 ? ` ${state.photos.length}` : ""}
        </button>
        <button type="button" className="dn-btn" onClick={onSave} title="Sauvegarder">
          💾 Sauver
        </button>
        <button type="button" className="dn-btn" onClick={onMute} title="Couper le son">
          {muted ? "🔇" : "🔊"}
        </button>
        <button type="button" className="dn-btn" onClick={onPause} title="Pause (Échap)">
          ⏸
        </button>
      </div>

      {/* Toast */}
      {state.toast && <div className="dn-toast">{state.toast}</div>}

      {/* Aide commandes */}
      <div className="dn-help">
        <span><kbd>ZQSD</kbd>/<kbd>WASD</kbd> marcher</span>
        <span><kbd>Maj</kbd> courir</span>
        <span><kbd>Espace</kbd> sauter</span>
        <span><kbd>E</kbd> interagir</span>
        <span><kbd>A</kbd> activité</span>
        <span><kbd>C</kbd> parler</span>
        <span><kbd>M</kbd> carte</span>
        <span><kbd>R</kbd> actes</span>
        <span><kbd>P</kbd> album</span>
      </div>
    </>
  );
}

function phaseLabel(phase: GameState["phase"]): string {
  switch (phase) {
    case "matin":
      return "Matin";
    case "midi":
      return "Midi";
    case "apresmidi":
      return "Après-midi";
    case "golden":
      return "Golden hour";
    case "crepuscule":
      return "Crépuscule";
    default:
      return "Nuit";
  }
}
