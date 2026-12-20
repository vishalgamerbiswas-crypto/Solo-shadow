import React, { useRef, useState } from 'react';
import { Vector2Input } from '../game/types';

interface VirtualJoystickProps {
  onChange: (vec: Vector2Input) => void;
}

const OUTER_RADIUS = 58;
const KNOB_MAX_OFFSET = 38;

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({ onChange }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [active, setActive] = useState(false);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const updateFromClient = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > KNOB_MAX_OFFSET) {
      dx = (dx / dist) * KNOB_MAX_OFFSET;
      dy = (dy / dist) * KNOB_MAX_OFFSET;
    }
    setKnobOffset({ x: dx, y: dy });
    onChange({
      x: dx / KNOB_MAX_OFFSET,
      y: dy / KNOB_MAX_OFFSET,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    setActive(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange({ x: 0, y: 0 });
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerRelease}
      onPointerCancel={handlePointerRelease}
      role="application"
      aria-label="Movement joystick"
      style={{
        width: OUTER_RADIUS * 2,
        height: OUTER_RADIUS * 2,
      }}
      className={`pointer-events-auto relative rounded-full hud-panel flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing transition-colors ${
        active ? 'border-violet-400/80 shadow-[0_0_22px_rgba(139,92,246,0.35)]' : ''
      }`}
    >
      {/* Inner directional ring */}
      <div className="w-[74px] h-[74px] rounded-full border border-white/12 pointer-events-none" />

      {/* Cardinal direction ticks */}
      <span aria-hidden="true" className="absolute top-2 left-1/2 -translate-x-1/2 text-[9px] text-slate-300/65 pointer-events-none">▲</span>
      <span aria-hidden="true" className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] text-slate-300/65 pointer-events-none">▼</span>
      <span aria-hidden="true" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-300/65 pointer-events-none">◀</span>
      <span aria-hidden="true" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-300/65 pointer-events-none">▶</span>

      {/* Thumb knob */}
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`absolute w-12 h-12 rounded-full border pointer-events-none transition-shadow ${
          active
            ? 'bg-violet-500/95 border-purple-100 shadow-[0_0_20px_rgba(167,139,250,0.8)]'
            : 'bg-violet-600/80 border-purple-200/80 shadow-[0_0_14px_rgba(139,92,246,0.5)]'
        }`}
      />
    </div>
  );
};
