import React, { useRef, useState } from 'react';
import { ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';

interface LobbyTouchPadProps {
  onMove: (x: number, y: number) => void;
}

/**
 * Glowing electric-blue ring analog joystick matching the royal plaza lobby design.
 * Supports both touch and mouse drag so desktop & mobile users can walk seamlessly.
 */
export const LobbyTouchPad: React.FC<LobbyTouchPadProps> = ({ onMove }) => {
  const joyRef = useRef<HTMLDivElement>(null);
  const activeJoyId = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const updateJoy = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = joyRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const handleStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    activeJoyId.current = e.pointerId;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoy(e);
  };

  const handleEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeJoyId.current !== e.pointerId) return;
    activeJoyId.current = null;
    setDragging(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      ref={joyRef}
      onPointerDown={handleStart}
      onPointerMove={(e) => {
        if (activeJoyId.current === e.pointerId) {
          e.stopPropagation();
          updateJoy(e);
        }
      }}
      onPointerUp={handleEnd}
      onPointerCancel={handleEnd}
      className="pointer-events-auto relative w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] rounded-full bg-[radial-gradient(circle_at_50%_50%,rgba(12,24,52,0.72),rgba(7,14,32,0.9))] border-[2.5px] border-[#38bdf8] shadow-[0_0_24px_rgba(56,189,248,0.5),inset_0_0_22px_rgba(37,99,235,0.45)] touch-none select-none flex items-center justify-center cursor-grab active:cursor-grabbing"
      aria-label="Move Joystick"
    >
      {/* Subtle inner glowing guide ring */}
      <div className="pointer-events-none absolute inset-[9px] rounded-full border border-[#60a5fa]/45" />

      {/* 4 directional chevron notches */}
      <ChevronUp className="pointer-events-none absolute top-[6px] w-3.5 h-3.5 text-sky-200/80" />
      <ChevronDown className="pointer-events-none absolute bottom-[6px] w-3.5 h-3.5 text-sky-200/80" />
      <ChevronLeft className="pointer-events-none absolute left-[6px] w-3.5 h-3.5 text-sky-200/80" />
      <ChevronRight className="pointer-events-none absolute right-[6px] w-3.5 h-3.5 text-sky-200/80" />

      {/* Inner beveled thumb knob */}
      <div
        className={`pointer-events-none w-[44px] h-[44px] sm:w-[50px] sm:h-[50px] rounded-full border-[2px] flex items-center justify-center transition-colors ${
          dragging
            ? 'bg-[radial-gradient(circle_at_35%_30%,#e2e8f0,#64748b_65%,#1e293b)] border-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.75)]'
            : 'bg-[radial-gradient(circle_at_35%_30%,#94a3b8,#475569_62%,#0f172a)] border-slate-300/80 shadow-[0_6px_14px_rgba(0,0,0,0.65)]'
        }`}
        style={{ transform: `translate3d(${knob.x}px, ${knob.y}px, 0)` }}
      >
        <div className="w-[62%] h-[62%] rounded-full border border-white/25 bg-[radial-gradient(circle_at_40%_30%,rgba(255,255,255,0.22),transparent)]" />
      </div>
    </div>
  );
};

interface LobbyJumpButtonProps {
  onJump: () => void;
}

/**
 * Glowing electric-blue circular Jump button matching the bottom-right lobby design.
 */
export const LobbyJumpButton: React.FC<LobbyJumpButtonProps> = ({ onJump }) => (
  <button
    type="button"
    onPointerDown={(e) => {
      e.stopPropagation();
      onJump();
    }}
    className="pointer-events-auto relative w-[92px] h-[92px] sm:w-[106px] sm:h-[106px] rounded-full bg-[radial-gradient(circle_at_50%_38%,rgba(22,58,128,0.92),rgba(8,18,46,0.95))] border-[2.5px] border-[#38bdf8] shadow-[0_0_26px_rgba(56,189,248,0.6),inset_0_0_22px_rgba(56,189,248,0.32)] flex flex-col items-center justify-center gap-0.5 text-white cursor-pointer touch-none select-none transition-transform active:scale-92 hover:border-sky-200"
    aria-label="Jump"
  >
    <div className="pointer-events-none absolute inset-[6px] rounded-full border border-sky-300/40" />
    <ArrowUp className="w-8 h-8 sm:w-9 sm:h-9 text-cyan-200 stroke-[3.2] drop-shadow-[0_0_10px_rgba(56,189,248,0.9)]" />
    <span className="font-display text-[13px] sm:text-sm font-black uppercase tracking-[0.14em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] leading-none">
      JUMP
    </span>
  </button>
);
