import React from 'react';
import { formatSerial } from '../game/catalog';
import type { WeaponDef } from '../game/types';

interface WeaponArtworkProps {
  weapon: WeaponDef;
  serialNumber?: number;
  className?: string;
  showSerialBadge?: boolean;
}

/**
 * Handcrafted SVG silhouettes for every weapon archetype.
 * Zero recolors: each weapon possesses a distinct profile, layering, and personality.
 */
export const WeaponArtwork: React.FC<WeaponArtworkProps> = ({
  weapon,
  serialNumber = 0,
  className = 'w-full h-full',
  showSerialBadge = true,
}) => {
  const uid = `wp_${weapon.id}`;
  const serialText = serialNumber > 0 ? formatSerial(serialNumber) : '#0001';

  const renderShape = () => {
    switch (weapon.archetype) {
      case 'blade':
        return (
          <g transform="rotate(-32 100 60)">
            <defs>
              <linearGradient id={`${uid}_b`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#E2E8F0" />
                <stop offset="55%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>
            {/* Heavy cleaver blade */}
            <path
              d="M70 42 L152 38 L164 62 L148 74 L70 68 Z"
              fill={`url(#${uid}_b)`}
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />
            <path d="M74 62 L152 62 L146 71 L74 66 Z" fill="#F8FAFC" opacity="0.65" />
            <circle cx="144" cy="48" r="3.5" fill="#1E293B" />
            {/* Riveted guard */}
            <rect x="64" y="38" width="9" height="35" rx="2" fill="#334155" stroke="#64748B" />
            {/* Grip */}
            <rect x="30" y="48" width="34" height="14" rx="3" fill="#1E293B" stroke="#475569" />
            <path d="M38 48 L38 62 M46 48 L46 62 M54 48 L54 62" stroke="#64748B" strokeWidth="1.6" />
          </g>
        );

      case 'pistol':
        return (
          <g transform="translate(0 6)">
            <defs>
              <linearGradient id={`${uid}_p`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>
            <rect x="46" y="30" width="110" height="22" rx="3" fill={`url(#${uid}_p)`} stroke="#94A3B8" strokeWidth="1.2" />
            <rect x="52" y="34" width="30" height="6" rx="1" fill="#0F172A" opacity="0.55" />
            <path d="M138 30 L146 30 L146 25 L138 25 Z" fill="#CBD5E1" />
            <rect x="54" y="52" width="92" height="10" rx="2" fill="#334155" />
            <path d="M58 62 L84 62 L76 96 L48 92 Z" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
            <path d="M84 62 L106 62 L100 74 L82 74 Z" fill="none" stroke="#64748B" strokeWidth="3" />
          </g>
        );

      case 'baton':
        return (
          <g transform="rotate(-34 100 60)">
            <rect x="26" y="52" width="42" height="16" rx="4" fill="#18181B" stroke="#52525B" strokeWidth="1.5" />
            <rect x="68" y="47" width="12" height="26" rx="2" fill="#52525B" />
            <rect x="80" y="49" width="76" height="22" rx="4" fill="#71717A" stroke="#D4D4D8" strokeWidth="1.2" />
            <rect x="92" y="49" width="8" height="22" fill="#27272A" />
            <rect x="132" y="49" width="10" height="22" fill="#E4E4E7" opacity="0.7" />
            <rect x="154" y="45" width="14" height="30" rx="4" fill="#3F3F46" stroke="#A1A1AA" strokeWidth="1.5" />
          </g>
        );

      case 'carbine':
        return (
          <g transform="translate(0 8)">
            <path d="M22 44 L58 40 L58 68 L22 72 Z" fill="#1F2937" stroke="#6B7280" strokeWidth="1.5" />
            <rect x="58" y="36" width="84" height="24" rx="3" fill="#4B5563" stroke="#9CA3AF" strokeWidth="1.4" />
            <rect x="142" y="42" width="40" height="8" rx="2" fill="#9CA3AF" />
            <rect x="82" y="25" width="38" height="11" rx="2" fill="#111827" stroke="#9CA3AF" />
            <path d="M98 60 L114 60 L118 88 L104 90 Z" fill="#374151" stroke="#6B7280" />
            <path d="M68 60 L82 60 L76 86 L62 84 Z" fill="#1F2937" stroke="#4B5563" />
          </g>
        );

      case 'saw':
        return (
          <g transform="rotate(-18 100 62)">
            <circle cx="136" cy="56" r="27" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="2" />
            <path
              d="M136 24 L144 36 L158 31 L156 46 L169 52 L158 64 L166 77 L151 77 L146 90 L134 81 L122 89 L118 75 L104 75 L112 62 L103 50 L117 45 L117 31 L130 37 Z"
              fill="#60A5FA"
              opacity="0.9"
            />
            <circle cx="136" cy="56" r="10" fill="#0F172A" stroke="#93C5FD" strokeWidth="2.5" />
            <rect x="28" y="48" width="84" height="16" rx="4" fill="#1E293B" stroke="#3B82F6" strokeWidth="1.8" />
            <rect x="34" y="44" width="22" height="24" rx="3" fill="#0F172A" stroke="#60A5FA" />
          </g>
        );

      case 'crossbow':
        return (
          <g transform="translate(0 4)">
            <path
              d="M126 16 Q156 56 126 96"
              fill="none"
              stroke="#3B82F6"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M126 18 L66 56 L126 94"
              fill="none"
              stroke="#93C5FD"
              strokeWidth="1.8"
            />
            <rect x="28" y="48" width="128" height="16" rx="3" fill="#172554" stroke="#60A5FA" strokeWidth="1.5" />
            <line x1="74" y1="56" x2="174" y2="56" stroke="#E0F2FE" strokeWidth="3" />
            <polygon points="178,56 162,48 162,64" fill="#38BDF8" />
            <path d="M56 64 L74 64 L66 94 L46 90 Z" fill="#1E293B" stroke="#3B82F6" strokeWidth="1.5" />
          </g>
        );

      case 'smg':
        return (
          <g transform="translate(0 6)">
            <defs>
              <linearGradient id={`${uid}_smg`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#0F172A" />
                <stop offset="100%" stopColor="#1E3A8A" />
              </linearGradient>
            </defs>
            <rect x="34" y="34" width="114" height="28" rx="4" fill={`url(#${uid}_smg)`} stroke="#38BDF8" strokeWidth="1.6" />
            <rect x="148" y="41" width="30" height="10" rx="2" fill="#38BDF8" opacity="0.85" />
            <rect x="64" y="25" width="44" height="9" rx="2" fill="#0284C7" />
            <rect x="52" y="42" width="60" height="5" rx="1" fill="#7DD3FC" opacity="0.7" />
            <path d="M116 62 L134 62 L144 96 L124 96 Z" fill="#1E293B" stroke="#38BDF8" strokeWidth="1.4" />
            <path d="M56 62 L76 62 L68 92 L48 88 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.4" />
          </g>
        );

      case 'scythe':
        return (
          <g transform="rotate(-14 100 62)">
            <defs>
              <linearGradient id={`${uid}_sc`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="45%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#9A3412" />
              </linearGradient>
            </defs>
            {/* Curved shaft */}
            <path
              d="M28 84 Q78 58 142 36"
              fill="none"
              stroke="#451A03"
              strokeWidth="9"
              strokeLinecap="round"
            />
            <path
              d="M28 84 Q78 58 142 36"
              fill="none"
              stroke="#F59E0B"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Crescent blade */}
            <path
              d="M132 28 C168 18, 178 62, 146 92 C154 66, 146 46, 126 42 Z"
              fill={`url(#${uid}_sc)`}
              stroke="#FDE68A"
              strokeWidth="1.5"
            />
            <circle cx="136" cy="36" r="6" fill="#78350F" stroke="#FBBF24" strokeWidth="2" />
          </g>
        );

      case 'halberd':
        return (
          <g transform="rotate(-22 100 60)">
            <defs>
              <linearGradient id={`${uid}_hl`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFE4E6" />
                <stop offset="50%" stopColor="#F43F5E" />
                <stop offset="100%" stopColor="#881337" />
              </linearGradient>
            </defs>
            <line x1="22" y1="60" x2="148" y2="60" stroke="#4C0519" strokeWidth="8" strokeLinecap="round" />
            <circle cx="132" cy="60" r="18" fill="none" stroke="#FDA4AF" strokeWidth="1.6" strokeDasharray="6 4" />
            {/* Forked crystal head */}
            <polygon points="184,60 132,48 142,60 132,72" fill={`url(#${uid}_hl)`} stroke="#FFE4E6" strokeWidth="1.2" />
            <path d="M122 30 L146 48 L128 52 L114 40 Z" fill="#F43F5E" stroke="#FDA4AF" strokeWidth="1.2" />
            <path d="M122 90 L146 72 L128 68 L114 80 Z" fill="#F43F5E" stroke="#FDA4AF" strokeWidth="1.2" />
          </g>
        );

      case 'railgun':
        return (
          <g transform="translate(0 6)">
            <defs>
              <linearGradient id={`${uid}_rg`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#1E1B4B" />
                <stop offset="60%" stopColor="#7E22CE" />
                <stop offset="100%" stopColor="#E9D5FF" />
              </linearGradient>
            </defs>
            {/* Twin magnetic rails */}
            <rect x="64" y="28" width="114" height="10" rx="2" fill={`url(#${uid}_rg)`} stroke="#D8B4FE" strokeWidth="1.2" />
            <rect x="64" y="56" width="114" height="10" rx="2" fill={`url(#${uid}_rg)`} stroke="#D8B4FE" strokeWidth="1.2" />
            {/* Glowing energy core prism */}
            <polygon points="108,47 132,40 156,47 132,54" fill="#E9D5FF" stroke="#A855F7" strokeWidth="1.5" />
            <line x1="88" y1="47" x2="178" y2="47" stroke="#C084FC" strokeWidth="2.5" opacity="0.85" />
            {/* Stock & body */}
            <path d="M22 36 L68 32 L68 64 L22 68 Z" fill="#1E1B4B" stroke="#A855F7" strokeWidth="1.6" />
            <path d="M52 66 L74 66 L66 94 L44 92 Z" fill="#0F172A" stroke="#C084FC" strokeWidth="1.4" />
          </g>
        );

      case 'glaive':
        return (
          <g transform="rotate(-20 100 60)">
            <defs>
              <linearGradient id={`${uid}_gl`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#CCFBF1" />
                <stop offset="50%" stopColor="#2DD4BF" />
                <stop offset="100%" stopColor="#0F766E" />
              </linearGradient>
            </defs>
            <line x1="26" y1="60" x2="132" y2="60" stroke="#134E4A" strokeWidth="8" strokeLinecap="round" />
            <line x1="26" y1="60" x2="132" y2="60" stroke="#5EEAD4" strokeWidth="1.5" opacity="0.6" />
            {/* Layered solstice twin blade */}
            <path
              d="M114 48 L152 38 L184 60 L152 82 L114 72 L128 60 Z"
              fill={`url(#${uid}_gl)`}
              stroke="#99F6E4"
              strokeWidth="1.4"
            />
            <polygon points="122,60 144,50 162,60 144,70" fill="#042F2E" stroke="#5EEAD4" strokeWidth="1.2" />
            <circle cx="144" cy="60" r="4" fill="#CCFBF1" />
          </g>
        );

      case 'sovereign':
        return (
          <g transform="rotate(-18 100 60)">
            <defs>
              <linearGradient id={`${uid}_gold`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFFBEB" />
                <stop offset="35%" stopColor="#F5D076" />
                <stop offset="70%" stopColor="#B45309" />
                <stop offset="100%" stopColor="#FEF3C7" />
              </linearGradient>
              <linearGradient id={`${uid}_obs`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#292524" />
                <stop offset="50%" stopColor="#0C0A09" />
                <stop offset="100%" stopColor="#44403C" />
              </linearGradient>
            </defs>
            {/* Subtle brushed compass halo */}
            <circle
              cx="84"
              cy="60"
              r="28"
              fill="none"
              stroke="#F5D076"
              strokeWidth="1.2"
              opacity="0.55"
              strokeDasharray="10 5"
            />
            {/* Stepped fluted obsidian-ivory-gold blade */}
            <path
              d="M84 44 L154 44 L182 60 L154 76 L84 76 Z"
              fill={`url(#${uid}_obs)`}
              stroke={`url(#${uid}_gold)`}
              strokeWidth="2.4"
            />
            <path
              d="M94 52 L148 52 L168 60 L148 68 L94 68 Z"
              fill={`url(#${uid}_gold)`}
              opacity="0.92"
            />
            <line x1="94" y1="60" x2="176" y2="60" stroke="#1C1917" strokeWidth="2.4" />
            {/* Engraved serial plate inside the fuller */}
            <rect x="102" y="53.5" width="40" height="13" rx="2" fill="#0C0A09" stroke="#F5D076" strokeWidth="1" />
            <text
              x="122"
              y="62.8"
              textAnchor="middle"
              fill="#FDE68A"
              fontSize="8.2"
              fontFamily="JetBrains Mono, monospace"
              fontWeight="700"
            >
              {serialText}
            </text>
            {/* Winged ivory-gold crossguard */}
            <path
              d="M78 24 L89 42 L89 78 L78 96 L70 78 L70 42 Z"
              fill={`url(#${uid}_gold)`}
              stroke="#451A03"
              strokeWidth="1"
            />
            <circle cx="80" cy="60" r="6" fill="#FAF5E8" stroke="#B45309" strokeWidth="1.8" />
            {/* Obsidian titanium grip + pommel */}
            <rect x="34" y="51" width="36" height="18" rx="3" fill={`url(#${uid}_obs)`} stroke="#D97706" strokeWidth="1.4" />
            <path d="M44 51 L44 69 M52 51 L52 69 M60 51 L60 69" stroke="#F5D076" strokeWidth="1.2" opacity="0.65" />
            <polygon points="22,60 32,48 39,60 32,72" fill={`url(#${uid}_gold)`} stroke="#451A03" strokeWidth="1" />
          </g>
        );
    }
  };

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      <svg viewBox="0 0 200 120" className="w-full h-full overflow-visible" aria-label={weapon.nameAr}>
        {renderShape()}
      </svg>
      {showSerialBadge && weapon.isNumbered && serialNumber > 0 && (
        <span className="absolute bottom-1 left-1.5 font-mono-num text-[10px] font-bold tracking-wider text-amber-200 bg-stone-950/90 border border-amber-400/50 px-1.5 py-0.5 rounded">
          {formatSerial(serialNumber)} / 1000
        </span>
      )}
    </div>
  );
};
