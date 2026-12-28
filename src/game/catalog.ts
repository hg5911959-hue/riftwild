import type {
  GameMode,
  Rarity,
  RarityConfig,
  SeasonConfig,
  WeaponDef,
} from './types';

export const UPGRADE_POINT_COST = 50;
export const STAGE_CATCHUP_COIN_COST = 100;
export const SEASON_PASS_FULL_GEM_COST = 180;
export const SEASON_CRATE_COIN_COST = 120;
export const SEASON_CRATE_GEM_COST = 25;
export const MAX_EXCLUSIVE_COPIES = 1000;
export const MAX_UPGRADE_LEVEL = 12;

export const SEASON_EVENT_LOCKED = true;

export const RARITIES: Record<Rarity, RarityConfig> = {
  common: {
    id: 'common',
    labelAr: 'Common',
    labelEn: 'Common',
    color: '#94A3B8',
    glow: 'rgba(148, 163, 184, 0.28)',
    border: 'rgba(148, 163, 184, 0.42)',
    bgTint: 'rgba(30, 41, 59, 0.55)',
    oddsLabel: '48%',
    prestigeRank: 1,
  },
  rare: {
    id: 'rare',
    labelAr: 'Rare',
    labelEn: 'Rare',
    color: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.35)',
    border: 'rgba(59, 130, 246, 0.55)',
    bgTint: 'rgba(23, 37, 84, 0.5)',
    oddsLabel: '35%',
    prestigeRank: 2,
  },
  legendary: {
    id: 'legendary',
    labelAr: 'Legendary',
    labelEn: 'Legendary',
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.42)',
    border: 'rgba(245, 158, 11, 0.65)',
    bgTint: 'rgba(69, 26, 3, 0.45)',
    oddsLabel: '13%',
    prestigeRank: 3,
  },
  mythic: {
    id: 'mythic',
    labelAr: 'Mythic',
    labelEn: 'Mythic',
    color: '#F43F5E',
    glow: 'rgba(244, 63, 94, 0.46)',
    border: 'rgba(244, 63, 94, 0.72)',
    bgTint: 'rgba(76, 5, 25, 0.48)',
    oddsLabel: '3.25%',
    prestigeRank: 4,
  },
  ultimate: {
    id: 'ultimate',
    labelAr: 'Ultimate',
    labelEn: 'Ultimate',
    color: '#A855F7',
    glow: 'rgba(168, 85, 247, 0.5)',
    border: 'rgba(168, 85, 247, 0.78)',
    bgTint: 'rgba(59, 7, 100, 0.5)',
    oddsLabel: '0.75%',
    prestigeRank: 5,
  },
  season: {
    id: 'season',
    labelAr: 'Season',
    labelEn: 'Season',
    color: '#2DD4BF',
    glow: 'rgba(45, 212, 191, 0.45)',
    border: 'rgba(45, 212, 191, 0.7)',
    bgTint: 'rgba(19, 78, 74, 0.48)',
    oddsLabel: 'Season Pass',
    prestigeRank: 5,
  },
  exclusive: {
    id: 'exclusive',
    labelAr: 'Exclusive',
    labelEn: 'Exclusive',
    color: '#F5D076',
    glow: 'rgba(245, 208, 118, 0.6)',
    border: 'rgba(245, 208, 118, 0.9)',
    bgTint: 'rgba(62, 42, 10, 0.6)',
    oddsLabel: '0.5%',
    prestigeRank: 6,
  },
};

/**
 * 12 hand-crafted weapons with unique silhouettes & archetypes (never recolors).
 * Fair combat balance rule: all weapons sit tightly within ~10% effective DPS;
 * rarity delivers prestige, sound signature, and tasteful non-obstructing visual craft.
 */
export const WEAPONS: WeaponDef[] = [
  // 4 COMMON (48% total -> 12% each)
  {
    id: 'city_cleaver',
    nameAr: 'City Cleaver',
    nameEn: 'City Cleaver',
    rarity: 'common',
    archetype: 'blade',
    category: 'melee',
    seasonId: 'season_1',
    taglineAr: 'Balanced heavy steel blade built for rapid close-quarters swings.',
    baseDamage: 46,
    fireRate: 2.3,
    range: 7.5,
    spread: 0.08,
    projectiles: 1,
    magSize: 12,
    reloadTime: 1.0,
    moveBonus: 0.03,
    accentHex: '#94A3B8',
    secondaryHex: '#475569',
    crateWeight: 12,
  },
  {
    id: 'patrol_pistol',
    nameAr: 'Patrol Pistol',
    nameEn: 'Patrol Pistol',
    rarity: 'common',
    archetype: 'pistol',
    category: 'ranged',
    seasonId: 'season_1',
    taglineAr: 'Crisp, lightweight starter sidearm built for tight urban alleys.',
    baseDamage: 34,
    fireRate: 3.1,
    range: 24,
    spread: 0.04,
    projectiles: 1,
    magSize: 14,
    reloadTime: 1.15,
    moveBonus: 0.02,
    accentHex: '#CBD5E1',
    secondaryHex: '#334155',
    crateWeight: 12,
  },
  {
    id: 'service_baton',
    nameAr: 'Service Baton',
    nameEn: 'Service Baton',
    rarity: 'common',
    archetype: 'baton',
    category: 'melee',
    seasonId: 'season_1',
    taglineAr: 'Heavy knockback club that drives armored beasts back on contact.',
    baseDamage: 52,
    fireRate: 2.0,
    range: 8,
    spread: 0.1,
    projectiles: 1,
    magSize: 10,
    reloadTime: 0.95,
    moveBonus: 0.03,
    accentHex: '#A1A1AA',
    secondaryHex: '#27272A',
    crateWeight: 12,
  },
  {
    id: 'rooftop_carbine',
    nameAr: 'Rooftop Carbine',
    nameEn: 'Rooftop Carbine',
    rarity: 'common',
    archetype: 'carbine',
    category: 'ranged',
    seasonId: 'season_1',
    taglineAr: 'Long-range rifle with steady cadence against toxic spitters.',
    baseDamage: 40,
    fireRate: 2.6,
    range: 30,
    spread: 0.03,
    projectiles: 1,
    magSize: 16,
    reloadTime: 1.35,
    moveBonus: 0,
    accentHex: '#9CA3AF',
    secondaryHex: '#1F2937',
    crateWeight: 12,
  },

  // 3 RARE (35% total)
  {
    id: 'steel_sawblade',
    nameAr: 'Steel Sawblade',
    nameEn: 'Steel Sawblade',
    rarity: 'rare',
    archetype: 'saw',
    category: 'melee',
    seasonId: 'season_1',
    taglineAr: 'Spinning toothed disc throwing steel sparks through front-line hordes.',
    baseDamage: 38,
    fireRate: 2.8,
    range: 14,
    spread: 0.09,
    projectiles: 1,
    magSize: 14,
    reloadTime: 1.2,
    moveBonus: 0.02,
    accentHex: '#3B82F6',
    secondaryHex: '#1E3A8A',
    crateWeight: 11.67,
  },
  {
    id: 'volt_crossbow',
    nameAr: 'Volt Crossbow',
    nameEn: 'Volt Crossbow',
    rarity: 'rare',
    archetype: 'crossbow',
    category: 'ranged',
    seasonId: 'season_1',
    taglineAr: 'High-precision electric bolts fired with silent stability.',
    baseDamage: 56,
    fireRate: 1.9,
    range: 32,
    spread: 0.02,
    projectiles: 1,
    magSize: 10,
    reloadTime: 1.2,
    moveBonus: 0.01,
    accentHex: '#60A5FA',
    secondaryHex: '#172554',
    crateWeight: 11.67,
  },
  {
    id: 'night_viper_smg',
    nameAr: 'Night Viper SMG',
    nameEn: 'Night Viper SMG',
    rarity: 'rare',
    archetype: 'smg',
    category: 'ranged',
    seasonId: 'season_1',
    taglineAr: 'Rapid-fire tactical SMG tuned for run-and-gun survival.',
    baseDamage: 24,
    fireRate: 4.5,
    range: 22,
    spread: 0.07,
    projectiles: 1,
    magSize: 24,
    reloadTime: 1.35,
    moveBonus: 0.02,
    accentHex: '#38BDF8',
    secondaryHex: '#0F172A',
    crateWeight: 11.66,
  },

  // 1 LEGENDARY (13%)
  {
    id: 'cinder_scythe',
    nameAr: 'Cinder Scythe',
    nameEn: 'Cinder Scythe',
    rarity: 'legendary',
    archetype: 'scythe',
    category: 'energy',
    seasonId: 'season_1',
    taglineAr: 'Curved crescent blade projecting clean ember waves without obstructing vision.',
    baseDamage: 48,
    fireRate: 2.3,
    range: 23,
    spread: 0.06,
    projectiles: 1,
    magSize: 14,
    reloadTime: 1.15,
    moveBonus: 0.02,
    accentHex: '#F59E0B',
    secondaryHex: '#78350F',
    crateWeight: 13,
  },

  // 1 MYTHIC (3.25%)
  {
    id: 'astral_halberd',
    nameAr: 'Astral Halberd',
    nameEn: 'Astral Halberd',
    rarity: 'mythic',
    archetype: 'halberd',
    category: 'energy',
    seasonId: 'season_1',
    taglineAr: 'Split crystal polearm launching twin parallel bolts with a crimson glint.',
    baseDamage: 28,
    fireRate: 2.2,
    range: 26,
    spread: 0.09,
    projectiles: 2,
    magSize: 16,
    reloadTime: 1.2,
    moveBonus: 0.02,
    accentHex: '#F43F5E',
    secondaryHex: '#4C0519',
    crateWeight: 3.25,
  },

  // 1 ULTIMATE (0.75%)
  {
    id: 'chrono_railgun',
    nameAr: 'Chrono Railgun',
    nameEn: 'Chrono Railgun',
    rarity: 'ultimate',
    archetype: 'railgun',
    category: 'energy',
    seasonId: 'season_1',
    taglineAr: 'Twin floating magnetic rails with a core prism firing pinpoint beams.',
    baseDamage: 62,
    fireRate: 1.85,
    range: 34,
    spread: 0.015,
    projectiles: 1,
    magSize: 10,
    reloadTime: 1.15,
    moveBonus: 0.02,
    accentHex: '#A855F7',
    secondaryHex: '#2E1065',
    crateWeight: 0.75,
  },

  // SEASON PASS SPECIAL (Monthly)
  {
    id: 'solstice_glaive',
    nameAr: 'Solstice Glaive',
    nameEn: 'Solstice Glaive',
    rarity: 'season',
    archetype: 'glaive',
    category: 'energy',
    seasonId: 'season_1',
    taglineAr: 'Season 1 Pass reward: dual-edge blade veiled in a calm teal aura.',
    baseDamage: 44,
    fireRate: 2.55,
    range: 27,
    spread: 0.04,
    projectiles: 1,
    magSize: 16,
    reloadTime: 1.1,
    moveBonus: 0.03,
    accentHex: '#2DD4BF',
    secondaryHex: '#134E4A',
  },

  // FIRST EVENT EXCLUSIVE (#0001 – #1000 only!)
  {
    id: 'sovereign_zero',
    nameAr: 'Sovereign Zero',
    nameEn: 'SOVEREIGN ZERO',
    rarity: 'exclusive',
    archetype: 'sovereign',
    category: 'energy',
    seasonId: 'season_1',
    taglineAr:
      'First Event Masterpiece — obsidian, ivory, and brushed gold with an engraved serial plate limited to the first 1,000 players.',
    baseDamage: 39,
    fireRate: 2.85,
    range: 28,
    spread: 0.03,
    projectiles: 1,
    magSize: 16,
    reloadTime: 1.05,
    moveBonus: 0.03,
    accentHex: '#F5D076',
    secondaryHex: '#1C1917',
    isNumbered: true,
    maxCopies: MAX_EXCLUSIVE_COPIES,
  },
];

export const WEAPON_MAP: Record<string, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w]),
);

export const SEASON_CRATE_WEAPONS: WeaponDef[] = WEAPONS.filter(
  (w) => typeof w.crateWeight === 'number',
);

export const MODE_META: Record<
  GameMode,
  {
    titleAr: string;
    subtitleAr: string;
    badgeAr: string;
    mapLabel: string;
    accentHex: string;
    alwaysOpen: boolean;
    locked: boolean;
    playerLabelAr: string;
  }
> = {
  SQUAD_CITY: {
    titleAr: 'Multiplayer',
    subtitleAr: '4-player squad defense in the City Plaza. Fallen allies turn infected and hunt survivors!',
    badgeAr: 'City Plaza · Live',
    mapLabel: 'City Plaza',
    accentHex: '#3B82F6',
    alwaysOpen: true,
    locked: false,
    playerLabelAr: '4 Players',
  },
  SOLO_SURVIVAL: {
    titleAr: 'Survival',
    subtitleAr: 'Solo endurance in the Pine Forest clearing. Survive escalating waves of hostile beasts alone.',
    badgeAr: 'Pine Forest · Live',
    mapLabel: 'Pine Forest',
    accentHex: '#10B981',
    alwaysOpen: true,
    locked: false,
    playerLabelAr: 'Solo',
  },
  EVENT_BOSS: {
    titleAr: 'Season Event',
    subtitleAr: 'Currently locked. A dedicated rotating event arena (Halloween, Christmas, and more) arrives soon.',
    badgeAr: 'Locked · Coming Soon',
    mapLabel: 'Rotating Event Map',
    accentHex: '#F5D076',
    alwaysOpen: false,
    locked: SEASON_EVENT_LOCKED,
    playerLabelAr: 'Locked',
  },
};

export const CURRENT_SEASON: SeasonConfig = {
  id: 'season_1',
  nameAr: 'Season 1: Dawn Zero',
  subtitleAr: 'First 1,000 numbered copies of Sovereign Zero',
  monthLabelAr: 'December 2026',
  eventTheme: 'dawn_zero',
  eventNameAr: 'First Event: Numbered Edition #1000',
  bossNameAr: 'Armored Dawn Colossus',
  specialWeaponId: 'solstice_glaive',
  exclusiveWeaponId: 'sovereign_zero',
  startDateIso: '2026-12-16T00:00:00Z',
  stages: [
    { stage: 1, labelAr: '80 Coins', type: 'coins', amount: 80 },
    { stage: 2, labelAr: '150 XP', type: 'xp', amount: 150 },
    { stage: 3, labelAr: '1 Upgrade Pt', type: 'upgrade_point', amount: 1 },
    { stage: 4, labelAr: '120 Coins', type: 'coins', amount: 120 },
    { stage: 5, labelAr: '15 Gems', type: 'gems', amount: 15 },
    { stage: 6, labelAr: '180 Coins', type: 'coins', amount: 180 },
    { stage: 7, labelAr: '2 Upgrade Pts', type: 'upgrade_point', amount: 2 },
    { stage: 8, labelAr: '250 XP', type: 'xp', amount: 250 },
    { stage: 9, labelAr: '200 Coins', type: 'coins', amount: 200 },
    { stage: 10, labelAr: '25 Gems', type: 'gems', amount: 25 },
    { stage: 11, labelAr: '2 Upgrade Pts', type: 'upgrade_point', amount: 2 },
    { stage: 12, labelAr: '260 Coins', type: 'coins', amount: 260 },
    { stage: 13, labelAr: '400 XP', type: 'xp', amount: 400 },
    { stage: 14, labelAr: '35 Gems', type: 'gems', amount: 35 },
    {
      stage: 15,
      labelAr: 'Solstice Glaive',
      type: 'season_weapon',
      amount: 1,
      weaponId: 'solstice_glaive',
    },
  ],
};

export const FUTURE_EVENT_ROADMAP = [
  {
    id: 'dawn_zero',
    nameAr: 'Dawn Zero #1000',
    statusAr: 'Drop Live · Map Soon',
    bossAr: 'Armored Dawn Colossus',
    zombieAr: 'Dawn Runner',
    accent: '#F5D076',
  },
  {
    id: 'halloween',
    nameAr: 'Halloween Night',
    statusAr: 'Upcoming Event Map',
    bossAr: 'Pumpkin Reaper',
    zombieAr: 'Ash Wraith',
    accent: '#F97316',
  },
  {
    id: 'christmas',
    nameAr: 'Winter Frost',
    statusAr: 'Upcoming Event Map',
    bossAr: 'Frost Monarch',
    zombieAr: 'Glacier Walker',
    accent: '#38BDF8',
  },
];

export const GEM_PACKAGES = [
  { id: 'gems_50', gems: 50, robuxLabel: '49 R$', titleAr: 'Starter Pack' },
  { id: 'gems_180', gems: 180, robuxLabel: '149 R$', titleAr: 'Season Pack' },
  { id: 'gems_450', gems: 450, robuxLabel: '329 R$', titleAr: 'Collector Pack' },
];

export function formatSerial(num: number): string {
  if (!num || num <= 0) return '';
  return `#${String(num).padStart(4, '0')}`;
}

export function getXpForNextLevel(level: number): number {
  return Math.round(120 + (level - 1) * 85);
}

export function getGlobalUnlockedStage(season: SeasonConfig): number {
  const startMs = Date.parse(season.startDateIso);
  const diffDays = Math.floor((Date.now() - startMs) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, Math.min(season.stages.length, diffDays));
}

export function getThursdayKey(date: Date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

export function isThursdayToday(date: Date = new Date()): boolean {
  return date.getDay() === 4;
}

export function getNextThursdayCountdown(now: Date = new Date()): string {
  const day = now.getDay();
  if (day === 4) return 'Available Free Now!';
  const daysUntil = (4 - day + 7) % 7 || 7;
  const target = new Date(now);
  target.setDate(now.getDate() + daysUntil);
  target.setHours(0, 0, 0, 0);
  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const d = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const h = Math.floor((diffMs / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diffMs / (1000 * 60)) % 60);
  return d > 0 ? `${d}d ${h}h` : `${h}h ${m}m`;
}

/**
 * Roll Seasonal Crate respecting exact user-requested odds:
 * - Exclusive (Event active): 0.5%
 * - Ultimate: 0.75%
 * - Mythic: 3.25%
 * - Legendary: 13%
 * - Rare (3 weapons): 35%
 * - Common (4 weapons): 48%
 */
export function rollSeasonalCrate(includeExclusive: boolean): WeaponDef {
  if (includeExclusive && Math.random() < 0.005) {
    return WEAPON_MAP.sovereign_zero;
  }
  const totalWeight = SEASON_CRATE_WEAPONS.reduce((s, w) => s + (w.crateWeight || 0), 0);
  let r = Math.random() * totalWeight;
  for (const w of SEASON_CRATE_WEAPONS) {
    r -= w.crateWeight || 0;
    if (r <= 0) return w;
  }
  return SEASON_CRATE_WEAPONS[0];
}

export function rollThursdayCrate(): WeaponDef {
  const r = Math.random() * 100;
  if (r < 0.5) return WEAPON_MAP.sovereign_zero;
  if (r < 1.5) return WEAPON_MAP.chrono_railgun;
  if (r < 6) return WEAPON_MAP.astral_halberd;
  if (r < 22) return WEAPON_MAP.cinder_scythe;
  if (r < 60) {
    const rares = SEASON_CRATE_WEAPONS.filter((w) => w.rarity === 'rare');
    return rares[Math.floor(Math.random() * rares.length)];
  }
  const commons = SEASON_CRATE_WEAPONS.filter((w) => w.rarity === 'common');
  return commons[Math.floor(Math.random() * commons.length)];
}
