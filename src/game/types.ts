export type GameMode = 'SQUAD_CITY' | 'SOLO_SURVIVAL' | 'EVENT_BOSS';

export type CameraMode = 'first' | 'second' | 'third';

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export type WeatherState = 'clear' | 'fog' | 'rain' | 'storm';

export type ScreenState = 'TITLE' | 'LOBBY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER' | 'VICTORY';

export type Rarity =
  | 'common'
  | 'rare'
  | 'legendary'
  | 'mythic'
  | 'ultimate'
  | 'season'
  | 'exclusive';

export type WeaponArchetype =
  | 'blade'
  | 'pistol'
  | 'baton'
  | 'carbine'
  | 'saw'
  | 'crossbow'
  | 'smg'
  | 'scythe'
  | 'halberd'
  | 'railgun'
  | 'glaive'
  | 'sovereign';

export interface RarityConfig {
  id: Rarity;
  labelAr: string;
  labelEn: string;
  color: string;
  glow: string;
  border: string;
  bgTint: string;
  oddsLabel: string;
  prestigeRank: number;
}

export interface WeaponDef {
  id: string;
  nameAr: string;
  nameEn: string;
  rarity: Rarity;
  archetype: WeaponArchetype;
  category: 'melee' | 'ranged' | 'energy';
  seasonId: string;
  taglineAr: string;
  // Fairly balanced combat stats (rarity does NOT give unfair P2W advantage)
  baseDamage: number;
  fireRate: number; // shots/swings per second
  range: number;
  spread: number;
  projectiles: number;
  magSize: number;
  reloadTime: number;
  moveBonus: number; // subtle handling feel (-0.03..+0.04)
  accentHex: string;
  secondaryHex: string;
  crateWeight?: number;
  isNumbered?: boolean;
  maxCopies?: number;
}

export interface InventoryItem {
  id: string;
  ownerId: string;
  weaponId: string;
  rarity: Rarity;
  serialNumber: number; // >0 for numbered Exclusive weapons (#0001..#1000)
  acquiredFrom: string;
  createdAt: number;
}

export interface UpgradeLevels {
  speed: number;
  hp: number;
  reload: number;
  damage: number;
}

export interface PlayerProfile {
  userId: string;
  displayName: string;
  coins: number;
  gems: number;
  xp: number;
  level: number;
  upgradePoints: number;
  upgrades: UpgradeLevels;
  equippedWeaponId: string;
  seasonId: string;
  seasonStageClaimed: number;
  lastThursdayKey: string;
  exclusiveSerial: number; // 0 if unclaimed
  bestWave: number;
  totalKills: number;
  bossKills: number;
  isGuest: boolean;
}

export interface GlobalAnnouncement {
  id: string;
  playerId: string;
  playerName: string;
  weaponId: string;
  weaponName: string;
  rarity: 'exclusive';
  serialNumber: number;
  createdAt: number;
}

export interface TradeOffer {
  id: string;
  creatorId: string;
  creatorName: string;
  targetId: string;
  targetName?: string;
  offeredItemId: string;
  offeredWeaponId: string;
  requestedWeaponId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt: number;
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  level: number;
  bestWave: number;
  equippedWeaponId: string;
  exclusiveSerial: number;
}

export interface SeasonStageReward {
  stage: number;
  labelAr: string;
  type: 'coins' | 'xp' | 'upgrade_point' | 'gems' | 'crate_ticket' | 'season_weapon';
  amount: number;
  weaponId?: string;
}

export interface SeasonConfig {
  id: string;
  nameAr: string;
  subtitleAr: string;
  monthLabelAr: string;
  eventTheme: 'dawn_zero' | 'halloween' | 'christmas';
  eventNameAr: string;
  bossNameAr: string;
  specialWeaponId: string;
  exclusiveWeaponId: string;
  startDateIso: string; // drives daily unlock cap
  stages: SeasonStageReward[];
}

export type ZombieKind = 'walker' | 'toxic' | 'tank' | 'event' | 'boss';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  dashReady: boolean;
  dashCooldown: number;
  wave: number;
  zombiesRemaining: number;
  coinsEarned: number;
  xpEarned: number;
  kills: number;
  isInfected: boolean;
  survivorsAlive: number;
  totalPlayers: number;
  bossActive: boolean;
  bossNameAr: string;
  bossHp: number;
  bossMaxHp: number;
  waveBanner: string;
  squad: Array<{
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    infected: boolean;
    isPlayer: boolean;
    color: string;
  }>;
  damageFlash: number;
  toxicWarning: boolean;
  cameraMode: CameraMode;
  weather: WeatherState;
  timeOfDay: TimeOfDay;
  weatherLabel: string;
}

export interface MatchResult {
  mode: GameMode;
  victory: boolean;
  waveReached: number;
  kills: number;
  coinsEarned: number;
  xpEarned: number;
  bossDefeated: boolean;
  becameInfected: boolean;
  bonusWeaponId?: string;
  durationSec: number;
}

export interface LobbyPresence {
  userId: string;
  displayName: string;
  x: number;
  z: number;
  yaw: number;
  equippedWeaponId: string;
  exclusiveSerial: number;
  level: number;
  shirtColor: string;
  updatedAt: number;
}

export interface LobbyChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  level: number;
  exclusiveSerial: number;
  createdAt: number;
}

export interface LobbyStatusSnapshot {
  nearPortal: GameMode | null;
  portalCountdown: number; // 0..1 while standing inside an unlocked portal
  nearPlayer: { userId: string; displayName: string; level: number; exclusiveSerial: number } | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
}
