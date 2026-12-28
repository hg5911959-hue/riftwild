import React from 'react';
import { Award, Check, Crown, Sparkles } from 'lucide-react';
import { formatSerial, RARITIES } from '../game/catalog';
import type { WeaponDef } from '../game/types';
import { WeaponArtwork } from './WeaponArtwork';

interface ExclusiveRevealModalProps {
  weapon: WeaponDef;
  serialNumber: number;
  isFirstEventClaim?: boolean;
  onEquipAndClose: () => void;
  onClose: () => void;
}

export const ExclusiveRevealModal: React.FC<ExclusiveRevealModalProps> = ({
  weapon,
  serialNumber,
  isFirstEventClaim = false,
  onEquipAndClose,
  onClose,
}) => {
  const rarity = RARITIES[weapon.rarity];
  const isExclusive = weapon.rarity === 'exclusive';

  return (
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center overflow-hidden px-4 py-6 ${
        isExclusive ? 'dz-exclusive-stage' : 'bg-[#070A11]/95'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reveal-title"
    >
      {isExclusive && (
        <>
          <div className="dz-stage-vignette" />
          <div className="dz-stage-stars" />
          <div className="dz-stage-halo" />
          <div className="dz-stage-sigil" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="dz-stage-beam" />
          <div className="dz-stage-caption">A LEGACY IS BORN</div>
        </>
      )}

      <div
        className={`relative w-full ${
          isExclusive ? 'max-w-4xl dz-exclusive-card' : 'max-w-2xl'
        } border p-5 sm:p-8 flex flex-col md:flex-row items-center gap-6 md:gap-9 animate-modal-pop`}
        style={{
          background: isExclusive
            ? 'linear-gradient(145deg, rgba(28,24,19,.98), rgba(8,11,18,.99) 58%, rgba(25,18,12,.98))'
            : 'linear-gradient(165deg, rgba(20,29,46,.98), rgba(10,14,24,.98))',
          borderColor: isExclusive ? '#D7B66D' : rarity.border,
          boxShadow: isExclusive
            ? '0 0 0 1px rgba(245,208,118,.18), 0 28px 110px rgba(245,178,70,.24), 0 0 180px rgba(245,208,118,.12)'
            : `0 24px 80px ${rarity.glow}`,
        }}
      >
        {isExclusive && (
          <div className="absolute inset-[5px] border border-amber-200/15 pointer-events-none" />
        )}

        <div
          className={`relative shrink-0 flex items-center justify-center overflow-hidden border ${
            isExclusive ? 'w-full md:w-[48%] h-56 sm:h-72 dz-weapon-vault' : 'h-44 w-full md:w-64'
          }`}
          style={{
            borderColor: `${rarity.color}75`,
            background: isExclusive
              ? 'radial-gradient(ellipse at 50% 48%, rgba(245,208,118,.2), rgba(11,13,18,.1) 54%, rgba(4,6,10,.82))'
              : `radial-gradient(circle at 50% 50%, ${rarity.glow} 0%, rgba(9,13,22,.55) 70%)`,
          }}
        >
          {isExclusive && (
            <>
              <div className="dz-vault-ring" />
              <div className="dz-vault-floor" />
              <div className="absolute inset-0 dz-vault-sparks" />
            </>
          )}
          <div className={`relative z-10 w-[88%] h-[88%] ${isExclusive ? 'dz-weapon-ascend' : 'animate-weapon-float'}`}>
            <WeaponArtwork weapon={weapon} serialNumber={serialNumber} showSerialBadge={false} />
          </div>
          {isExclusive && (
            <div className="absolute bottom-3 left-0 right-0 text-center text-[9px] font-bold tracking-[.45em] text-amber-100/60">
              FIRST EVENT RELIC
            </div>
          )}
        </div>

        <div className="relative z-10 flex-1 min-w-0 w-full text-center md:text-left">
          <div
            className="flex items-center justify-center md:justify-start gap-2 text-[10px] sm:text-xs font-black uppercase tracking-[.24em] mb-3"
            style={{ color: rarity.color }}
          >
            {isExclusive ? <Crown className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            <span>
              {isFirstEventClaim
                ? 'First Event · Numbered Edition'
                : `${rarity.labelEn} Weapon Unlocked`}
            </span>
          </div>

          {isExclusive && (
            <div className="text-[9px] uppercase tracking-[.55em] text-amber-100/55 mb-2">
              The server has witnessed history
            </div>
          )}
          <h2
            id="reveal-title"
            className={`font-display font-black text-white tracking-[.04em] leading-none ${
              isExclusive ? 'text-3xl sm:text-5xl dz-title-metal' : 'text-3xl'
            }`}
          >
            {weapon.nameEn}
          </h2>

          {weapon.isNumbered && serialNumber > 0 && (
            <div className="inline-flex items-center gap-3 px-4 py-2 mt-4 border border-amber-200/50 bg-[#100d08]/90">
              <span className="text-[9px] uppercase tracking-[.28em] text-amber-100/65">Unique serial</span>
              <span className="font-mono-num text-lg sm:text-xl font-black text-amber-200">
                {formatSerial(serialNumber)} <span className="text-amber-100/45 text-sm">/ 1000</span>
              </span>
            </div>
          )}

          <p className="text-xs sm:text-sm text-slate-300/90 leading-relaxed mt-4 max-w-md mx-auto md:mx-0">
            {weapon.taglineAr}
          </p>

          {isExclusive && (
            <div className="mt-4 flex items-center justify-center md:justify-start gap-2 text-[10px] uppercase tracking-[.18em] text-amber-100/80">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_12px_#f5d076]" />
              Global announcement sent to connected players
            </div>
          )}

          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center md:justify-start gap-3">
            <button
              onClick={onEquipAndClose}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 font-display font-black text-sm uppercase tracking-wider text-[#171108] transition-transform hover:brightness-110 active:scale-95 cursor-pointer"
              style={{
                background: isExclusive
                  ? 'linear-gradient(110deg,#fff0b9,#d9ad58 55%,#9f702d)'
                  : rarity.color,
                boxShadow: isExclusive ? '0 5px 24px rgba(216,170,82,.28)' : undefined,
              }}
            >
              <Check className="w-4 h-4" />
              Equip Relic
            </button>
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-7 py-3 font-semibold text-sm text-slate-200/90 bg-slate-900/70 hover:bg-slate-800 border border-slate-600/70 transition-colors cursor-pointer"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


