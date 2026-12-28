import React from 'react';

export const LobbyAvatarPortrait: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="dz-av-bg" cx="50%" cy="38%" r="65%">
        <stop offset="0%" stopColor="#2563eb" />
        <stop offset="55%" stopColor="#1e1b4b" />
        <stop offset="100%" stopColor="#090d1a" />
      </radialGradient>
      <linearGradient id="dz-av-hair" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#334155" />
        <stop offset="50%" stopColor="#0f172a" />
        <stop offset="100%" stopColor="#020617" />
      </linearGradient>
      <linearGradient id="dz-av-jacket" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1e3a8a" />
        <stop offset="100%" stopColor="#0f172a" />
      </linearGradient>
      <linearGradient id="dz-av-skin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fde6d2" />
        <stop offset="100%" stopColor="#eab696" />
      </linearGradient>
    </defs>
    <circle cx="48" cy="48" r="46" fill="url(#dz-av-bg)" />
    {/* Soft blue rim halo */}
    <circle cx="48" cy="46" r="30" fill="#38bdf8" opacity="0.18" />
    {/* Blocky shoulders / jacket */}
    <path d="M16 90 L22 66 Q48 59 74 66 L80 90 Z" fill="url(#dz-av-jacket)" />
    <path d="M22 66 L36 62 L44 90 L16 90 Z" fill="#0f172a" opacity="0.65" />
    {/* Glowing cyan collar / emblem */}
    <path d="M40 66 L48 79 L56 66 Z" fill="#38bdf8" opacity="0.9" />
    <path d="M44 68 L48 75 L52 68 Z" fill="#e0f2fe" />
    <path d="M72 67 L78 88 L67 88 L64 69 Z" fill="#38bdf8" opacity="0.55" />
    {/* Neck */}
    <rect x="42" y="55" width="12" height="12" rx="2" fill="#d9a180" />
    {/* Blocky head */}
    <rect x="29" y="25" width="38" height="34" rx="7" fill="url(#dz-av-skin)" />
    {/* Eyes */}
    <rect x="37" y="40" width="6" height="8" rx="2" fill="#0f172a" />
    <rect x="53" y="40" width="6" height="8" rx="2" fill="#0f172a" />
    <circle cx="39" cy="42" r="1.4" fill="#ffffff" />
    <circle cx="55" cy="42" r="1.4" fill="#ffffff" />
    {/* Subtle confident smirk */}
    <path d="M43 52 Q48 55 53 51" stroke="#7c2d12" strokeWidth="2" fill="none" strokeLinecap="round" />
    {/* Layered spiky dark hair */}
    <path
      d="M25 40 Q23 18 48 16 Q73 18 71 40 L67 34 L62 41 L58 31 L50 38 L44 30 L38 39 L33 32 L28 40 Z"
      fill="url(#dz-av-hair)"
    />
    <path d="M32 24 Q48 18 64 25" stroke="#60a5fa" strokeWidth="1.5" fill="none" opacity="0.55" />
  </svg>
);

export const MiniCrownBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 40 30" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dz-mc-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <path
      d="M4 24 L2 8 L13 15 L20 3 L27 15 L38 8 L36 24 Z"
      fill="url(#dz-mc-gold)"
      stroke="#fef9c3"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    <rect x="4" y="24" width="32" height="4" rx="1.5" fill="#92400e" stroke="#fde68a" strokeWidth="0.9" />
    <circle cx="20" cy="18" r="2.6" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="0.8" />
    <circle cx="10" cy="19" r="1.6" fill="#f43f5e" />
    <circle cx="30" cy="19" r="1.6" fill="#f43f5e" />
  </svg>
);

export const SeasonCrownArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 220 120" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="dz-sc-glow" cx="50%" cy="60%" r="55%">
        <stop offset="0%" stopColor="#e879f9" stopOpacity="0.95" />
        <stop offset="45%" stopColor="#9333ea" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="dz-sc-shard" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f5d0fe" />
        <stop offset="45%" stopColor="#a855f7" />
        <stop offset="100%" stopColor="#3b0764" />
      </linearGradient>
      <linearGradient id="dz-sc-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="42%" stopColor="#fbbf24" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Cosmic energy burst */}
    <ellipse cx="110" cy="70" rx="92" ry="48" fill="url(#dz-sc-glow)" />
    {/* Radiating purple crystal shards */}
    <g opacity="0.92">
      <polygon points="110,64 38,24 68,58" fill="url(#dz-sc-shard)" />
      <polygon points="110,64 182,24 152,58" fill="url(#dz-sc-shard)" />
      <polygon points="110,68 24,62 66,80" fill="#7e22ce" />
      <polygon points="110,68 196,62 154,80" fill="#7e22ce" />
      <polygon points="110,58 76,8 96,52" fill="#d946ef" opacity="0.82" />
      <polygon points="110,58 144,8 124,52" fill="#d946ef" opacity="0.82" />
      <polygon points="110,72 52,102 88,82" fill="#a855f7" opacity="0.8" />
      <polygon points="110,72 168,102 132,82" fill="#a855f7" opacity="0.8" />
    </g>
    {/* Sparkle glints */}
    <circle cx="48" cy="40" r="2.2" fill="#f5d0fe" />
    <circle cx="174" cy="36" r="2" fill="#fef08a" />
    <circle cx="80" cy="24" r="1.8" fill="#ffffff" />
    <circle cx="145" cy="20" r="1.5" fill="#e879f9" />
    {/* Royal Golden Crown */}
    <path
      d="M66 86 L58 40 L89 60 L110 24 L131 60 L162 40 L154 86 Z"
      fill="url(#dz-sc-gold)"
      stroke="#fef9c3"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Inner shading facets */}
    <path d="M110 24 L131 60 L110 82 L89 60 Z" fill="#fef08a" opacity="0.35" />
    {/* Crown base band */}
    <rect x="64" y="84" width="92" height="14" rx="5" fill="#92400e" stroke="#fde68a" strokeWidth="2.5" />
    <rect x="68" y="87" width="84" height="4" rx="2" fill="#fbbf24" opacity="0.7" />
    {/* Jewels */}
    <circle cx="110" cy="68" r="8" fill="#e879f9" stroke="#fef9c3" strokeWidth="2" />
    <circle cx="107.5" cy="65.5" r="2.4" fill="#ffffff" opacity="0.85" />
    <circle cx="82" cy="72" r="4.8" fill="#38bdf8" stroke="#fef9c3" strokeWidth="1.5" />
    <circle cx="138" cy="72" r="4.8" fill="#38bdf8" stroke="#fef9c3" strokeWidth="1.5" />
    <circle cx="58" cy="38" r="4" fill="#fef08a" />
    <circle cx="110" cy="22" r="5" fill="#fef08a" />
    <circle cx="162" cy="38" r="4" fill="#fef08a" />
  </svg>
);

export const LimitedChestArt: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 220 128" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="dz-lc-glow" cx="50%" cy="56%" r="55%">
        <stop offset="0%" stopColor="#e879f9" stopOpacity="0.9" />
        <stop offset="48%" stopColor="#7e22ce" stopOpacity="0.5" />
        <stop offset="100%" stopColor="#0f0722" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="dz-lc-body" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#581c87" />
        <stop offset="55%" stopColor="#3b0764" />
        <stop offset="100%" stopColor="#1e1b4b" />
      </linearGradient>
      <linearGradient id="dz-lc-lid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#a855f7" />
        <stop offset="55%" stopColor="#6b21a8" />
        <stop offset="100%" stopColor="#3b0764" />
      </linearGradient>
      <linearGradient id="dz-lc-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Radiating purple glow & shards */}
    <ellipse cx="110" cy="70" rx="95" ry="52" fill="url(#dz-lc-glow)" />
    <g opacity="0.88">
      <polygon points="110,68 30,22 64,66" fill="#9333ea" />
      <polygon points="110,68 190,22 156,66" fill="#9333ea" />
      <polygon points="110,66 18,74 62,84" fill="#6b21a8" />
      <polygon points="110,66 202,74 158,84" fill="#6b21a8" />
      <polygon points="110,60 66,10 88,52" fill="#d946ef" opacity="0.85" />
      <polygon points="110,60 154,10 132,52" fill="#d946ef" opacity="0.85" />
    </g>
    {/* Ground shadow */}
    <ellipse cx="112" cy="108" rx="58" ry="11" fill="#05030a" opacity="0.72" />
    {/* Isometric purple & steel chest base */}
    <polygon points="62,60 116,74 116,108 62,92" fill="url(#dz-lc-body)" stroke="#1e293b" strokeWidth="2.5" strokeLinejoin="round" />
    <polygon points="116,74 162,58 162,92 116,108" fill="#1e1b4b" stroke="#312e81" strokeWidth="2.5" strokeLinejoin="round" />
    {/* Corner & rim metallic bands */}
    <polygon points="62,60 116,74 116,80 62,66" fill="#94a3b8" opacity="0.55" />
    <polygon points="116,74 162,58 162,64 116,80" fill="#cbd5e1" opacity="0.38" />
    <polygon points="82,66 89,68 89,100 82,98" fill="#475569" opacity="0.75" />
    <polygon points="135,68 142,65 142,98 135,101" fill="#475569" opacity="0.75" />
    {/* Chest Lid */}
    <path
      d="M58 58 Q62 34 84 30 L124 22 Q156 26 164 56 L116 74 Z"
      fill="url(#dz-lc-lid)"
      stroke="#d8b4fe"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M58 58 L116 74 L164 56 L158 51 L116 66 L64 53 Z" fill="#0f172a" opacity="0.6" />
    {/* Lid straps */}
    <path d="M84 30 Q92 48 87 66" stroke="#94a3b8" strokeWidth="6" fill="none" opacity="0.55" />
    <path d="M124 22 Q132 42 128 65" stroke="#94a3b8" strokeWidth="6" fill="none" opacity="0.45" />
    {/* Glowing Golden Crown Shield Emblem on front face */}
    <polygon
      points="126,72 152,63 152,85 139,97 126,88"
      fill="url(#dz-lc-gold)"
      stroke="#fef9c3"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M131 85 L130 75 L135 79 L139 71 L143 78 L148 72 L147 83 Z"
      fill="#78350f"
      opacity="0.88"
    />
    {/* Front lock clasp */}
    <rect x="88" y="64" width="12" height="16" rx="2.5" fill="url(#dz-lc-gold)" stroke="#fef9c3" strokeWidth="1.5" />
    {/* Sparkle dots */}
    <circle cx="52" cy="40" r="2.2" fill="#f5d0fe" />
    <circle cx="172" cy="42" r="2.4" fill="#fef08a" />
    <circle cx="102" cy="18" r="2" fill="#ffffff" />
  </svg>
);

export const CoinStarIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="dz-coin-g" cx="38%" cy="32%" r="65%">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </radialGradient>
    </defs>
    <circle cx="18" cy="18" r="16" fill="url(#dz-coin-g)" stroke="#fef08a" strokeWidth="2" />
    <circle cx="18" cy="18" r="11.5" fill="none" stroke="#92400e" strokeWidth="1.5" opacity="0.55" />
    <polygon
      points="18,9.5 20.6,14.8 26.5,15.6 22.2,19.7 23.3,25.5 18,22.7 12.7,25.5 13.8,19.7 9.5,15.6 15.4,14.8"
      fill="#fef9c3"
      stroke="#b45309"
      strokeWidth="0.9"
    />
  </svg>
);

export const GemDiamondIcon: React.FC<{ className?: string }> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dz-gem-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#e0f2fe" />
        <stop offset="45%" stopColor="#38bdf8" />
        <stop offset="100%" stopColor="#0284c7" />
      </linearGradient>
    </defs>
    <polygon points="10,7 26,7 33,15 18,31 3,15" fill="url(#dz-gem-g)" stroke="#bae6fd" strokeWidth="1.6" strokeLinejoin="round" />
    <polygon points="10,7 18,15 3,15" fill="#e0f2fe" opacity="0.55" />
    <polygon points="18,15 26,7 33,15" fill="#0ea5e9" opacity="0.6" />
    <polygon points="12,15 24,15 18,31" fill="#7dd3fc" opacity="0.45" />
    <line x1="3" y1="15" x2="33" y2="15" stroke="#e0f2fe" strokeWidth="1.1" opacity="0.7" />
  </svg>
);

export const TradingArrowsIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dz-tr-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#6ee7b7" />
        <stop offset="100%" stopColor="#10b981" />
      </linearGradient>
    </defs>
    <path d="M8 14 H26 V9 L34 16 L26 23 V18 H8 Z" fill="url(#dz-tr-g)" stroke="#d1fae5" strokeWidth="1" strokeLinejoin="round" />
    <path d="M32 26 H14 V31 L6 24 L14 17 V22 H32 Z" fill="#059669" stroke="#6ee7b7" strokeWidth="1" strokeLinejoin="round" />
  </svg>
);

export const MarketBagIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dz-mk-g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="55%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <path d="M14 14 V10 A6 6 0 0 1 26 10 V14" fill="none" stroke="#fde68a" strokeWidth="3" strokeLinecap="round" />
    <path d="M8 14 H32 L34 33 Q34 36 31 36 H9 Q6 36 6 33 Z" fill="url(#dz-mk-g)" stroke="#fef9c3" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M14 21 Q20 28 26 21" fill="none" stroke="#78350f" strokeWidth="2.8" strokeLinecap="round" />
  </svg>
);

export const MissionsScrollIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dz-ms-g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="65%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    <rect x="8" y="8" width="24" height="25" rx="3" fill="url(#dz-ms-g)" stroke="#fef9c3" strokeWidth="1.2" />
    <rect x="6" y="7" width="28" height="5" rx="2.5" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
    <rect x="6" y="29" width="28" height="5" rx="2.5" fill="#b45309" stroke="#fde68a" strokeWidth="1" />
    <line x1="13" y1="16" x2="27" y2="16" stroke="#78350f" strokeWidth="2.3" strokeLinecap="round" />
    <line x1="13" y1="21" x2="25" y2="21" stroke="#78350f" strokeWidth="2.3" strokeLinecap="round" />
    <line x1="13" y1="26" x2="21" y2="26" stroke="#78350f" strokeWidth="2.3" strokeLinecap="round" />
  </svg>
);

export const VaultShieldIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dz-vs-g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="50%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
    </defs>
    <path
      d="M20 4 L34 9 V20 C34 28.5 27.5 34.5 20 37 C12.5 34.5 6 28.5 6 20 V9 Z"
      fill="url(#dz-vs-g)"
      stroke="#fef9c3"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M20 8 L30 11.8 V19.5 C30 25.8 25.4 30.5 20 32.8 C14.6 30.5 10 25.8 10 19.5 V11.8 Z" fill="#b45309" opacity="0.45" />
    <polygon
      points="20,12 22.3,17.2 28,17.8 23.7,21.4 25,27 20,24 15,27 16.3,21.4 12,17.8 17.7,17.2"
      fill="#fef9c3"
    />
  </svg>
);
