import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Contrôles tactiles mobiles : joystick virtuel (bas gauche) + boutons
 * d'action (bas droite).
 *
 * Le joystick utilise les Pointer Events avec **suivi d'identifiant**
 * (`setPointerCapture` + `pointerId`) : le doigt gauche pousse le joystick
 * pendant que le doigt droit fait tourner la caméra sur le canvas, sans
 * conflit. Le canvas du moteur ne reçoit donc que les pointeurs qui ne sont
 * pas capturés par ce composant.
 *
 * Le vecteur normalisé est poussé dans le moteur via `onMove(dx, dy)` :
 *   dx = axe latéral (droite positif), dy = axe avant (avant positif).
 */

export interface TouchControlsProps {
  /** Pousse l'entrée de déplacement dans le moteur (`engine.setMoveInput`). */
  onMove: (dx: number, dy: number) => void;
  /** Interagir avec le POI courant (`engine.interact`). */
  onInteract: () => void;
  /** Rappeler Cléa (`engine.recallClea`). */
  onRecall: () => void;
  /** Parler à Cléa (dialogue libre). */
  onTalk: () => void;
  /** Activité du lieu. */
  onActivity: () => void;
  /** Course maintenue (équivalent Maj). */
  onSprint?: (active: boolean) => void;
  /** Masque les contrôles (panneau ouvert, pause, écran d'accueil). */
  hidden?: boolean;
}

export function TouchControls({
  onMove,
  onInteract,
  onRecall,
  onTalk,
  onActivity,
  onSprint,
  hidden = false,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  /**
   * Les callbacks viennent de `DateNicePage` sous forme de fonctions inline :
   * leur identite change a chaque rendu. On les garde dans des refs pour que
   * les `useEffect` ci-dessous ne se rejouent pas (sinon le nettoyage
   * remettrait l'entree a zero a chaque rendu et le joystick serait mort).
   */
  const onMoveRef = useRef(onMove);
  const onSprintRef = useRef(onSprint);
  onMoveRef.current = onMove;
  onSprintRef.current = onSprint;

  /** Convertit une position écran en vecteur normalisé [-1, 1]. */
  const applyFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const max = rect.width / 2;
      if (dist > max && dist > 0) {
        dx = (dx / dist) * max;
        dy = (dy / dist) * max;
      }
      setKnob({ x: dx, y: dy });
      // Écran : +Y descend. Le moteur attend +dy = avant, donc on inverse.
      const nx = max > 0 ? dx / max : 0;
      const ny = max > 0 ? -dy / max : 0;
      onMoveRef.current(nx, ny);
    },
    []
  );

  const release = useCallback(() => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    setActive(false);
    onMoveRef.current(0, 0);
    onSprintRef.current?.(false);
  }, []);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Un seul doigt pilote le joystick : les autres restent à la caméra.
      if (pointerIdRef.current !== null) return;
      pointerIdRef.current = e.pointerId;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setActive(true);
      applyFromEvent(e.clientX, e.clientY);
    },
    [applyFromEvent]
  );

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      applyFromEvent(e.clientX, e.clientY);
    },
    [applyFromEvent]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      release();
    },
    [release]
  );

  // Si le composant disparaît (panneau ouvert), on relâche l'entrée moteur.
  useEffect(() => {
    if (hidden) release();
  }, [hidden, release]);

  useEffect(() => () => onMoveRef.current(0, 0), []);

  if (hidden) return null;

  return (
    <div className="dn-touch" aria-hidden={hidden}>
      {/* Joystick virtuel — bas gauche */}
      <div
        ref={padRef}
        className="dn-touch__pad"
        data-active={active ? "true" : "false"}
        role="application"
        aria-label="Joystick de déplacement"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={onPointerUp}
      >
        <div className="dn-touch__ring" />
        <div
          className="dn-touch__knob"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        />
      </div>

      {/* Actions — bas droite */}
      <div className="dn-touch__actions">
        <button
          type="button"
          className="dn-touch__btn dn-touch__btn--primary"
          onClick={onInteract}
          aria-label="Interagir"
        >
          ✋
        </button>
        <button
          type="button"
          className="dn-touch__btn"
          onClick={onRecall}
          aria-label="Rappeler Cléa"
        >
          📣
        </button>
        <button type="button" className="dn-touch__btn" onClick={onTalk} aria-label="Parler à Cléa">
          💬
        </button>
        <button
          type="button"
          className="dn-touch__btn"
          onClick={onActivity}
          aria-label="Activité du lieu"
        >
          ✦
        </button>
      </div>
    </div>
  );
}

export default TouchControls;
