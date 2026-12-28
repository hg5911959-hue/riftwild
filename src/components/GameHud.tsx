import React, { useRef, useState } from 'react';
import {
  Camera,
  CloudFog,
  CloudLightning,
  CloudRain,
  Coins,
  Moon,
  Pause,
  RotateCcw,
  Skull,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import { WEAPON_MAP } from '../game/catalog';
import type { CameraMode, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  equippedWeaponId: string;
  mapLabel: string;
  cameraMode: CameraMode;
  onSetCameraMode: (mode: CameraMode) => void;
  onCycleWeather: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onReload: () => void;
  onDash: () => void;
  onJump: () => void;
  onTouchMove: (x: number, y: number) => void;
  onTouchFire: (firing: boolean) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  equippedWeaponId,
  mapLabel,
  cameraMode,
  onSetCameraMode,
  onCycleWeather,
  muted,
  onToggleMute,
  onPause,
  onReload,
  onDash,
  onJump,
  onTouchMove,
  onTouchFire,
}) => {
  const WeatherIcon =
    hud.weather === 'storm'
      ? CloudLightning
      : hud.weather === 'rain'
        ? CloudRain
        : hud.weather === 'fog'
          ? CloudFog
          : hud.timeOfDay === 'night'
            ? Moon
            : hud.timeOfDay === 'dawn'
              ? Sunrise
              : hud.timeOfDay === 'dusk'
                ? Sunset
                : Sun;
  const weatherAccent =
    hud.weather === 'storm'
      ? '#60a5fa'
      : hud.weather === 'rain'
        ? '#7dd3fc'
        : hud.weather === 'fog'
          ? '#cbd5e1'
          : hud.timeOfDay === 'night'
            ? '#a5b4fc'
            : '#fbbf24';
  const weapon = WEAPON_MAP[equippedWeaponId] || WEAPON_MAP.patrol_pistol;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));

  const joyRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const activeJoyId = useRef<number | null>(null);

  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    activeJoyId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoy(e);
  };

  const updateJoy = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = joyRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onTouchMove(dx / maxR, dy / maxR);
  };

  const handleJoyEnd = () => {
    activeJoyId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {hud.damageFlash > 0.05 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 90px rgba(225, 29, 72, ${hud.damageFlash * 0.65})`,
          }}
        />
      )}
      {hud.isInfected && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 70px rgba(132, 204, 22, 0.38)' }}
        />
      )}
      {hud.toxicWarning && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{ boxShadow: 'inset 0 0 60px rgba(163, 230, 53, 0.4)' }}
        />
      )}

      {/* Center Tactical Crosshair (1st & 3rd person aiming) */}
      {(cameraMode === 'first' || cameraMode === 'third') && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative w-8 h-8">
            <span
              className="absolute left-1/2 top-0 -translate-x-1/2 w-[2px] h-2"
              style={{ backgroundColor: hud.isInfected ? '#a3e635' : 'rgba(255,255,255,0.88)' }}
            />
            <span
              className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[2px] h-2"
              style={{ backgroundColor: hud.isInfected ? '#a3e635' : 'rgba(255,255,255,0.88)' }}
            />
            <span
              className="absolute top-1/2 left-0 -translate-y-1/2 h-[2px] w-2"
              style={{ backgroundColor: hud.isInfected ? '#a3e635' : 'rgba(255,255,255,0.88)' }}
            />
            <span
              className="absolute top-1/2 right-0 -translate-y-1/2 h-[2px] w-2"
              style={{ backgroundColor: hud.isInfected ? '#a3e635' : 'rgba(255,255,255,0.88)' }}
            />
            <span
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[3px] h-[3px]"
              style={{ backgroundColor: hud.isInfected ? '#a3e635' : '#f5b82e' }}
            />
          </div>
        </div>
      )}

      {/* TOP PERIMETER ROW (Landscape LTR) */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Wave, Map, Weather & Squad */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="clip-bs-sm relative flex items-center gap-3 bg-tactical-surface border border-slate-600/80 pl-4 pr-3 py-1.5 text-xs sm:text-sm shadow-lg">
              <span className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400" />
              <span className="font-display font-bold text-amber-300 uppercase tracking-wide tabular-nums">
                Wave {hud.wave}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                {mapLabel}
              </span>
              <span className="text-slate-600">·</span>
              <span title="Beasts remaining" aria-label={`Beasts remaining: ${hud.zombiesRemaining}`} className="flex items-center gap-1 text-slate-100 font-bold tabular-nums">
                <Skull className="w-3.5 h-3.5 text-rose-400" />
                {hud.zombiesRemaining}
              </span>
              <span className="text-slate-600">·</span>
              <span className="flex items-center gap-1 text-amber-300 font-bold tabular-nums">
                <Coins className="w-3.5 h-3.5" />
                +{hud.coinsEarned}
              </span>
              <span className="flex items-center gap-1 text-sky-300 font-bold tabular-nums">
                <Sparkles className="w-3.5 h-3.5" />
                +{hud.xpEarned} XP
              </span>
            </div>

            <button
              type="button"
              onClick={onCycleWeather}
              title="Click to cycle weather: Auto / Clear / Dense Fog / Rain / Thunderstorm"
              className="pointer-events-auto clip-bs-sm relative flex items-center gap-1.5 bg-tactical-surface border border-slate-600/80 hover:border-amber-400/70 pl-3 pr-2.5 py-1.5 text-[11px] font-display font-bold uppercase tracking-wider text-slate-100 cursor-pointer shadow-lg transition-colors"
            >
              <span
                className="absolute left-0 top-0 bottom-0 w-[3px]"
                style={{ backgroundColor: weatherAccent }}
              />
              <WeatherIcon className="w-3.5 h-3.5 shrink-0" style={{ color: weatherAccent }} />
              <span>{hud.weatherLabel}</span>
            </button>
          </div>

          {hud.squad.length > 1 && (
            <div className="flex items-center gap-1.5">
              {hud.squad.map((m) => (
                <div
                  key={m.id}
                  className="clip-bs-sm flex items-center gap-1.5 bg-tactical-surface border border-slate-700/70 px-2.5 py-1 text-[11px]"
                >
                  <span
                    className="w-2 h-2 shrink-0"
                    style={{ backgroundColor: m.infected ? '#84cc16' : m.color }}
                  />
                  <span className={m.infected ? 'text-lime-300 font-bold' : 'text-slate-200 font-semibold'}>
                    {m.name}
                  </span>
                  <span className="font-mono-num text-[10px] text-slate-400">
                    {m.infected ? 'INF' : `${m.hp}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Center Boss Bar (if active in future event) */}
        {hud.bossActive && (
          <div className="clip-bs-sm flex flex-col items-center w-72 lg:w-96 bg-tactical-surface border border-amber-400/70 px-3.5 py-1.5 shadow-xl">
            <div className="w-full flex items-center justify-between text-xs mb-1">
              <span className="font-display font-bold text-amber-200 uppercase">{hud.bossNameAr}</span>
              <span className="font-mono-num text-amber-300 font-bold">
                {hud.bossHp} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-transform duration-100 origin-left"
                style={{ transform: `scaleX(${bossPct / 100})` }}
              />
            </div>
          </div>
        )}

        {/* Top-Right: 3-Mode Camera Switcher & Utilities */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2">
            <div
              className="clip-bs-sm flex items-center bg-tactical-surface border border-slate-600/80 shadow-lg"
              role="group"
              aria-label="Camera perspective"
              title="Camera perspective (Press C to cycle, or 1 / 2 / 3)"
            >
              <span className="pl-2.5 pr-1.5 text-slate-400 hidden sm:inline-flex">
                <Camera className="w-3.5 h-3.5" />
              </span>
              {(
                [
                  { id: 'first' as CameraMode, label: '1ST', title: 'First-Person (Key 1)' },
                  { id: 'second' as CameraMode, label: '2ND', title: 'Second-Person Reverse (Key 2)' },
                  { id: 'third' as CameraMode, label: '3RD', title: 'Third-Person Shoulder (Key 3)' },
                ]
              ).map((cam) => {
                const active = cameraMode === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => onSetCameraMode(cam.id)}
                    title={cam.title}
                    className={`relative px-2.5 h-9 text-[11px] font-display font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      active
                        ? 'bg-amber-400/20 text-amber-200'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {cam.label}
                    {active && (
                      <span className="absolute bottom-0 inset-x-0 h-[2px] bg-amber-400" />
                    )}
                  </button>
                );
              })}
            </div>
            <button
              onClick={onToggleMute}
              className="clip-bs-sm w-9 h-9 bg-tactical-surface border border-slate-600/80 flex items-center justify-center text-slate-200 hover:border-amber-400/70 cursor-pointer"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onPause}
              className="clip-bs-sm w-9 h-9 bg-tactical-surface border border-slate-600/80 flex items-center justify-center text-slate-200 hover:border-amber-400/70 cursor-pointer"
              aria-label="Pause"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300/80 pr-0.5 hidden sm:inline">
            {cameraMode === 'first'
              ? '1st-Person · C to cycle'
              : cameraMode === 'second'
                ? '2nd-Person Reverse · C to cycle'
                : '3rd-Person · C to cycle'}
          </span>
        </div>
      </div>

      {/* Transient Wave / Infection banner */}
      {hud.waveBanner && (
        <div className="self-center clip-bs-sm bg-[#0b0f17]/90 border border-amber-400/55 px-5 py-1.5 text-center animate-modal-pop">
          <span className="font-display text-lg font-bold uppercase tracking-wider text-amber-200">
            {hud.waveBanner}
          </span>
        </div>
      )}

      {/* BOTTOM LANDSCAPE ROW + TOUCH CONTROLS */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Touch Move Joystick (all coarse/touch landscape screens) */}
        <div className="pointer-events-auto hidden [@media(pointer:coarse)]:flex items-center">
          <div
            ref={joyRef}
            onPointerDown={handleJoyStart}
            onPointerMove={(e) => activeJoyId.current === e.pointerId && updateJoy(e)}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="relative w-20 h-20 rounded-full bg-[#0b0f17]/65 border border-slate-500/40 touch-none flex items-center justify-center"
          >
            <div
              className="w-9 h-9 rounded-full bg-amber-300/75 border border-amber-100/80"
              style={{ transform: `translate3d(${joyKnob.x}px, ${joyKnob.y}px, 0)` }}
            />
          </div>
        </div>

        {/* Center Compact Status Bar */}
        <div className="clip-bs-sm relative mx-auto flex flex-col gap-1 bg-tactical-surface border border-slate-600/80 px-4 py-2 min-w-[270px] sm:min-w-[330px] shadow-xl">
          <span
            className="absolute bottom-0 inset-x-0 h-[2px]"
            style={{ backgroundColor: hud.isInfected ? '#84cc16' : hpPct > 35 ? '#10b981' : '#ef4444' }}
          />
          <div className="flex items-center justify-between text-xs gap-3">
            <span className={hud.isInfected ? 'text-lime-300 font-bold uppercase' : 'text-white font-display font-bold uppercase truncate'}>
              {hud.isInfected ? 'INFECTED (Hunt Survivors)' : weapon.nameEn}
            </span>
            <span className="font-mono-num text-slate-200 font-bold shrink-0">
              {hud.hp} / {hud.maxHp} HP
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 overflow-hidden">
            <div
              className="h-full origin-left transition-transform duration-100"
              style={{
                backgroundColor: hud.isInfected ? '#84cc16' : hpPct > 35 ? '#10b981' : '#ef4444',
                transform: `scaleX(${hpPct / 100})`,
              }}
            />
          </div>
          {!hud.isInfected && (
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-mono-num text-amber-200 font-bold">
                {hud.reloading ? 'RELOADING...' : `${hud.ammo} / ${hud.maxAmmo} AMMO`}
              </span>
              <span className="text-slate-300">
                {hud.dashReady ? 'DASH READY (E)' : `DASH ${hud.dashCooldown.toFixed(1)}s`}
              </span>
            </div>
          )}
        </div>

        {/* Bottom-Right: Touch Action Cluster */}
        <div className="pointer-events-auto hidden [@media(pointer:coarse)]:flex items-center gap-2">
          <button
            type="button"
            onClick={onJump}
            className="w-11 h-11 rounded-full bg-[#0b0f17]/80 border border-sky-400/60 flex items-center justify-center text-[10px] font-display font-bold uppercase text-sky-200 active:scale-95 touch-none"
            aria-label="Jump"
          >
            JMP
          </button>
          <button
            type="button"
            onClick={onReload}
            className="w-11 h-11 rounded-full bg-[#0b0f17]/80 border border-slate-600/70 flex items-center justify-center text-slate-200 active:scale-95"
            aria-label="Reload"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onDash}
            className={`w-11 h-11 rounded-full border flex items-center justify-center active:scale-95 ${
              hud.dashReady
                ? 'bg-amber-400/20 border-amber-300/70 text-amber-200'
                : 'bg-[#0b0f17]/60 border-slate-700 text-slate-500'
            }`}
            aria-label="Dash"
          >
            <Wind className="w-4 h-4" />
          </button>
          <button
            type="button"
            onPointerDown={() => onTouchFire(true)}
            onPointerUp={() => onTouchFire(false)}
            onPointerCancel={() => onTouchFire(false)}
            onPointerLeave={() => onTouchFire(false)}
            className="w-14 h-14 rounded-full bg-rose-600/85 border-2 border-rose-300/80 flex items-center justify-center text-white active:scale-95 touch-none"
            aria-label="Fire"
          >
            <Zap className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
