import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  Check,
  Clock,
  Coins,
  Gem,
  Gift,
  ListChecks,
  Lock,
  MapPin,
  Package,
  Play,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import {
  CURRENT_SEASON,
  formatSerial,
  FUTURE_EVENT_ROADMAP,
  GEM_PACKAGES,
  getGlobalUnlockedStage,
  getNextThursdayCountdown,
  isThursdayToday,
  MAX_EXCLUSIVE_COPIES,
  MAX_UPGRADE_LEVEL,
  MODE_META,
  RARITIES,
  SEASON_CRATE_COIN_COST,
  SEASON_CRATE_GEM_COST,
  SEASON_CRATE_WEAPONS,
  SEASON_PASS_FULL_GEM_COST,
  STAGE_CATCHUP_COIN_COST,
  UPGRADE_POINT_COST,
  WEAPON_MAP,
} from '../game/catalog';
import type { DailyMissionDef, DailyMissionsState } from '../game/dailyMissions';
import type {
  GameMode,
  InventoryItem,
  LeaderboardEntry,
  PlayerProfile,
  Rarity,
  TradeOffer,
  UpgradeLevels,
  WeaponDef,
} from '../game/types';
import { DailyMissionsPanel } from './DailyMissionsPanel';
import { TradePanel } from './TradePanel';
import { WeaponArtwork } from './WeaponArtwork';

export type LobbyTab = 'modes' | 'inventory' | 'trade' | 'market' | 'crates' | 'season' | 'missions';

interface LobbyModalsProps {
  tab: LobbyTab;
  onClose: () => void;
  profile: PlayerProfile;
  inventory: InventoryItem[];
  claimedCount: number;
  livePlayers: LeaderboardEntry[];
  trades: TradeOffer[];
  initialTradePartnerId?: string;
  thursdayClaimed: boolean;
  onStartMode: (mode: GameMode) => void;
  onEquipWeapon: (weaponId: string) => void;
  onBuyUpgradePoint: () => void;
  onSpendUpgradePoint: (stat: keyof UpgradeLevels) => void;
  onSimulateGemGrant: (amount: number) => void;
  onOpenSeasonCrate: (payWith: 'coins' | 'gems') => void;
  onOpenThursdayCrate: () => void;
  onClaimFirstEventWeapon: () => void;
  onClaimSeasonStage: (stage: number) => void;
  onInstantFinishSeason: () => void;
  onRefreshPlayers: () => void;
  onGoogleSignIn: () => void;
  onSendRealTradeOffer: (targetId: string, offeredItemId: string, offeredWeaponId: string, requestedWeaponId: string) => Promise<void> | void;
  onRespondTrade: (trade: TradeOffer, action: 'accepted' | 'declined' | 'cancelled') => Promise<void> | void;
  crateSpinning: boolean;
  claimingEvent?: boolean;
  crateRollWeapon: WeaponDef | null;
  statusMessage: string | null;
  dailyMissions: DailyMissionsState;
  onClaimDailyMission: (mission: DailyMissionDef) => void;
  onClaimAllDailyBonus: () => void;
}

export const LobbyModals: React.FC<LobbyModalsProps> = ({
  tab,
  onClose,
  profile,
  inventory,
  claimedCount,
  livePlayers,
  trades,
  initialTradePartnerId,
  thursdayClaimed,
  onStartMode,
  onEquipWeapon,
  onBuyUpgradePoint,
  onSpendUpgradePoint,
  onSimulateGemGrant,
  onOpenSeasonCrate,
  onOpenThursdayCrate,
  onClaimFirstEventWeapon,
  onClaimSeasonStage,
  onInstantFinishSeason,
  onRefreshPlayers,
  onGoogleSignIn,
  onSendRealTradeOffer,
  onRespondTrade,
  crateSpinning,
  claimingEvent = false,
  crateRollWeapon,
  statusMessage,
  dailyMissions,
  onClaimDailyMission,
  onClaimAllDailyBonus,
}) => {
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');

  const globalUnlockedStage = useMemo(() => getGlobalUnlockedStage(CURRENT_SEASON), []);
  const thursdayNow = isThursdayToday();
  const thursdayCountdown = getNextThursdayCountdown();
  const remainingCopies = Math.max(0, MAX_EXCLUSIVE_COPIES - claimedCount);

  const filteredInventory = useMemo(() => {
    if (rarityFilter === 'all') return inventory;
    return inventory.filter((i) => i.rarity === rarityFilter);
  }, [inventory, rarityFilter]);

  const titleMap: Record<LobbyTab, { title: string; subtitle: string; icon: React.ReactNode }> = {
    modes: {
      title: 'Game Modes & Maps',
      subtitle: 'Choose your arena: City Plaza Multiplayer, Pine Forest Survival, or Season Event',
      icon: <Play className="w-5 h-5 text-amber-300" />,
    },
    inventory: {
      title: 'Weapon Vault',
      subtitle: 'Unique silhouettes for every weapon · Fair balanced combat across rarities',
      icon: <Swords className="w-5 h-5 text-amber-300" />,
    },
    trade: {
      title: 'Live Trading Deck',
      subtitle: 'Direct real-player-only trading · Dual 4-slot exchange table',
      icon: <ArrowLeftRight className="w-5 h-5 text-amber-300" />,
    },
    market: {
      title: 'Market & Upgrades',
      subtitle: 'Buy Upgrade Points for 50 Coins each to boost your combat stats',
      icon: <ShoppingBag className="w-5 h-5 text-amber-300" />,
    },
    crates: {
      title: 'Crates & #1000 Drop',
      subtitle: 'Transparent drop odds · First 1,000 numbered Exclusive blades · Free Thursday crate',
      icon: <Package className="w-5 h-5 text-amber-300" />,
    },
    season: {
      title: CURRENT_SEASON.nameAr,
      subtitle: 'One stage unlocks daily · Catch up missed stages for 100 Coins without skipping ahead',
      icon: <Trophy className="w-5 h-5 text-amber-300" />,
    },
    missions: {
      title: 'Daily Missions',
      subtitle: 'Complete daily ops to earn free Coins & Gems every day',
      icon: <ListChecks className="w-5 h-5 text-amber-300" />,
    },
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[#05080f]/84"
      role="dialog"
      aria-modal="true"
    >
      <div className="clip-bs w-full max-w-5xl max-h-[90vh] flex flex-col bg-tactical-carbon border border-slate-600/80 shadow-2xl overflow-hidden animate-modal-pop">
        {/* Sharp Blood Strike Tactical Header (LTR) */}
        <div className="relative flex items-center justify-between gap-4 px-5 py-3 bg-[#0b101b] border-b border-slate-700/80 shrink-0">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400" />
          <div className="flex items-center gap-3 min-w-0 pl-1">
            <div className="w-9 h-9 clip-bs-sm bg-amber-400/12 border border-amber-400/40 flex items-center justify-center shrink-0">
              {titleMap[tab].icon}
            </div>
            <div className="min-w-0 text-left">
              <h2 className="font-display text-lg font-bold text-white uppercase tracking-wide truncate">
                {titleMap[tab].title}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">{titleMap[tab].subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="clip-bs-sm w-9 h-9 bg-slate-800/90 hover:bg-rose-600 border border-slate-600 flex items-center justify-center text-slate-200 hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Feedback Bar */}
        {statusMessage && (
          <div className="px-5 py-1.5 bg-amber-500/15 border-b border-amber-400/40 text-xs font-bold text-amber-200">
            {statusMessage}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="p-4 overflow-y-auto custom-scroll flex-1">
          {/* 1. GAME MODES (Horizontal 3-column grid: Multiplayer, Survival, Season Event [LOCKED]) */}
          {tab === 'modes' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {(['SQUAD_CITY', 'SOLO_SURVIVAL', 'EVENT_BOSS'] as GameMode[]).map((modeKey) => {
                  const meta = MODE_META[modeKey];
                  const isLocked = meta.locked;
                  return (
                    <button
                      key={modeKey}
                      onClick={() => onStartMode(modeKey)}
                      disabled={isLocked}
                      className={`group text-left flex flex-col justify-between clip-bs-sm border p-4 transition-colors ${
                        isLocked
                          ? 'border-slate-700/70 bg-[#0d111a]/90 opacity-75 cursor-not-allowed'
                          : 'border-slate-700/80 bg-slate-900/75 hover:border-amber-300/75 cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-2">
                          <span
                            style={{ color: isLocked ? '#94a3b8' : meta.accentHex }}
                            className="font-bold uppercase tracking-wider flex items-center gap-1"
                          >
                            {isLocked && <Lock className="w-3 h-3" />}
                            {meta.badgeAr}
                          </span>
                          <span className="text-slate-400 font-mono-num">{meta.playerLabelAr}</span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-white uppercase tracking-wide flex items-center gap-2">
                          {meta.titleAr}
                        </h3>
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-300 font-semibold">
                          <MapPin className="w-3 h-3" style={{ color: meta.accentHex }} />
                          Map: {meta.mapLabel}
                        </div>
                        <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                          {meta.subtitleAr}
                        </p>
                      </div>
                      <div
                        className={`mt-4 w-full py-2 clip-bs-cta text-center text-xs font-display font-bold uppercase tracking-wider ${
                          isLocked
                            ? 'bg-slate-800 text-slate-400 border border-slate-700 flex items-center justify-center gap-1.5'
                            : 'text-stone-950 transition-transform active:scale-95'
                        }`}
                        style={!isLocked ? { backgroundColor: meta.accentHex } : undefined}
                      >
                        {isLocked ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Locked · Soon
                          </>
                        ) : (
                          `Deploy · ${meta.mapLabel}`
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Rotating Season Event Roadmap */}
              <div className="border-t border-slate-800 pt-3.5">
                <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5">
                  Upcoming Rotating Season Event Maps
                </h4>
                <div className="grid grid-cols-3 gap-2.5">
                  {FUTURE_EVENT_ROADMAP.map((ev) => (
                    <div
                      key={ev.id}
                      className="clip-bs-sm border border-slate-800 bg-slate-900/50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-white">{ev.nameAr}</span>
                        <span style={{ color: ev.accent }} className="font-semibold text-[10px] uppercase">
                          {ev.statusAr}
                        </span>
                      </div>
                      <p className="text-slate-400 text-[11px]">Boss: {ev.bossAr}</p>
                      <p className="text-slate-400 text-[11px]">New Zombie: {ev.zombieAr}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-800">
                {(['all', 'exclusive', 'ultimate', 'mythic', 'legendary', 'season', 'rare', 'common'] as const).map(
                  (r) => (
                    <button
                      key={r}
                      onClick={() => setRarityFilter(r)}
                      className={`clip-bs-sm px-3 py-1 text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                        rarityFilter === r
                          ? 'bg-amber-400 text-stone-950'
                          : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {r === 'all' ? `All (${inventory.length})` : RARITIES[r].labelEn}
                    </button>
                  ),
                )}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {filteredInventory.map((item) => {
                  const wp = WEAPON_MAP[item.weaponId];
                  if (!wp) return null;
                  const r = RARITIES[wp.rarity];
                  const isEquipped = profile.equippedWeaponId === wp.id;
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col clip-bs-sm border p-2.5 transition-colors"
                      style={{
                        borderColor: isEquipped ? '#f5d076' : r.border,
                        backgroundColor: r.bgTint,
                      }}
                    >
                      <div className="flex items-center justify-between text-[10px] mb-1 uppercase font-bold">
                        <span style={{ color: r.color }}>{r.labelEn}</span>
                        <span className="text-slate-400">{wp.category}</span>
                      </div>
                      <div className="h-20 my-0.5">
                        <WeaponArtwork weapon={wp} serialNumber={item.serialNumber} />
                      </div>
                      <div className="font-display font-bold text-xs text-white truncate">
                        {wp.nameEn}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-num mt-0.5 mb-2">
                        DMG {wp.baseDamage} · {wp.fireRate}/s
                      </div>
                      <button
                        onClick={() => onEquipWeapon(wp.id)}
                        className={`mt-auto w-full py-1.5 clip-bs-sm text-[11px] font-bold uppercase cursor-pointer ${
                          isEquipped
                            ? 'bg-amber-300/20 text-amber-200 border border-amber-300/50'
                            : 'bg-slate-900/90 hover:bg-slate-800 text-white border border-slate-700'
                        }`}
                      >
                        {isEquipped ? 'Equipped' : 'Equip'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. TRADING */}
          {tab === 'trade' && (
            <TradePanel
              profile={profile}
              inventory={inventory}
              livePlayers={livePlayers}
              trades={trades}
              initialPartnerId={initialTradePartnerId}
              onRefreshPlayers={onRefreshPlayers}
              onGoogleSignIn={onGoogleSignIn}
              onSendRealTradeOffer={onSendRealTradeOffer}
              onRespondTrade={onRespondTrade}
            />
          )}

          {/* 4. MARKET & UPGRADES */}
          {tab === 'market' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 clip-bs-sm border border-amber-400/35 bg-amber-500/8 p-3.5">
                <div>
                  <h3 className="font-display text-base font-bold uppercase text-white">
                    Character Upgrade Points
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Fixed rate: {UPGRADE_POINT_COST} Coins per point · Available:{' '}
                    <strong className="text-amber-300 font-mono-num">
                      {profile.upgradePoints} pts
                    </strong>
                  </p>
                </div>
                <button
                  onClick={onBuyUpgradePoint}
                  disabled={profile.coins < UPGRADE_POINT_COST}
                  className="clip-bs-cta inline-flex items-center gap-2 px-5 py-2 text-xs font-display font-bold uppercase bg-amber-400 hover:bg-amber-300 text-stone-950 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Coins className="w-4 h-4" />
                  Buy Point ({UPGRADE_POINT_COST})
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(
                  [
                    { key: 'speed', label: 'Move Speed', desc: '+5% speed per level' },
                    { key: 'hp', label: 'Max HP', desc: '+22 HP per level' },
                    { key: 'reload', label: 'Reload Speed', desc: '-5.5% time per level' },
                    { key: 'damage', label: 'Weapon Damage', desc: '+10% DMG per level' },
                  ] as Array<{ key: keyof UpgradeLevels; label: string; desc: string }>
                ).map((stat) => {
                  const lvl = profile.upgrades[stat.key];
                  const isMax = lvl >= MAX_UPGRADE_LEVEL;
                  return (
                    <div
                      key={stat.key}
                      className="clip-bs-sm border border-slate-700/70 bg-slate-900/65 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-display font-bold text-sm text-white">{stat.label}</span>
                          <span className="font-mono-num text-[11px] text-amber-300">
                            {lvl}/{MAX_UPGRADE_LEVEL}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mb-2">{stat.desc}</p>
                        <div className="w-full h-1.5 bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-amber-400 origin-left"
                            style={{ transform: `scaleX(${lvl / MAX_UPGRADE_LEVEL})` }}
                          />
                        </div>
                      </div>
                      <button
                        disabled={profile.upgradePoints < 1 || isMax}
                        onClick={() => onSpendUpgradePoint(stat.key)}
                        className="w-full py-1.5 clip-bs-sm text-xs font-bold uppercase bg-slate-800 hover:bg-amber-400 hover:text-stone-950 border border-slate-600 text-white disabled:opacity-35 cursor-pointer transition-colors"
                      >
                        {isMax ? 'MAX' : 'Upgrade +1'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-slate-800 pt-3.5">
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="font-display text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
                    <Gem className="w-4 h-4 text-sky-300" />
                    Premium Currency — Elite Gems (Robux Preview)
                  </h4>
                  <span className="text-[11px] text-slate-400">In-game preview store</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {GEM_PACKAGES.map((pkg) => (
                    <button
                      key={pkg.id}
                      onClick={() => onSimulateGemGrant(pkg.gems)}
                      className="clip-bs-sm border border-sky-500/30 bg-sky-950/25 hover:border-sky-300/60 p-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="font-bold text-white text-xs">{pkg.titleAr}</div>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="font-mono-num text-sm font-bold text-sky-300">
                          {pkg.gems} Gems
                        </span>
                        <span className="font-mono-num text-xs text-slate-300">
                          {pkg.robuxLabel}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 5. CRATES & FIRST EVENT SERIAL DROP */}
          {tab === 'crates' && (
            <div className="space-y-4">
              <div className="clip-bs-sm border border-amber-300/60 bg-[#1a140b] p-3.5 flex flex-row items-center gap-4">
                <div className="w-36 h-20 shrink-0">
                  <WeaponArtwork
                    weapon={WEAPON_MAP.sovereign_zero}
                    serialNumber={profile.exclusiveSerial || claimedCount + 1}
                  />
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-bold uppercase mb-0.5">
                    <Award className="w-3.5 h-3.5" />
                    <span>First Event — Only 1,000 Copies Worldwide</span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white truncate">
                    SOVEREIGN ZERO — Numbered Edition
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Remaining:{' '}
                    <strong className="font-mono-num text-amber-200">
                      {remainingCopies} / {MAX_EXCLUSIVE_COPIES}
                    </strong>{' '}
                    · Unique engraved serial permanently bound to your blade.
                  </p>
                </div>
                <div className="shrink-0">
                  {profile.exclusiveSerial > 0 ? (
                    <div className="px-4 py-2 clip-bs-sm bg-stone-950 border border-amber-300/60 text-center">
                      <div className="text-[10px] uppercase text-amber-200/80">Your Serial</div>
                      <div className="font-mono-num text-base font-bold text-amber-200">
                        {formatSerial(profile.exclusiveSerial)} / 1000
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={onClaimFirstEventWeapon}
                      disabled={remainingCopies <= 0 || claimingEvent}
                      className="clip-bs-cta px-5 py-2.5 bg-amber-300 hover:bg-amber-200 text-stone-950 font-display font-bold text-xs uppercase disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {claimingEvent ? 'Reserving...' : 'Claim Serial Copy'}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Seasonal Crate */}
                <div className="clip-bs-sm border border-slate-700/70 bg-slate-900/70 p-3.5 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-display text-base font-bold uppercase text-white">
                      Season 1 Crate
                    </h4>
                    <span className="text-[10px] uppercase text-amber-300 font-bold">10 + Exclusive</span>
                  </div>

                  <div className="h-24 clip-bs-sm border border-slate-700/80 bg-slate-950/70 flex items-center justify-center p-2 mb-2.5">
                    {crateRollWeapon ? (
                      <div className="flex flex-col items-center w-full">
                        <div className="h-16 w-40">
                          <WeaponArtwork weapon={crateRollWeapon} showSerialBadge={false} />
                        </div>
                        <span
                          className="text-[11px] font-bold"
                          style={{ color: RARITIES[crateRollWeapon.rarity].color }}
                        >
                          {crateRollWeapon.nameEn}
                        </span>
                      </div>
                    ) : (
                      <div className="text-center text-xs text-slate-400">
                        <Sparkles className="w-5 h-5 mx-auto mb-1 text-amber-300/70" />
                        <span>Open to reveal a weapon</span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[10px] mb-3">
                    {(['exclusive', 'ultimate', 'mythic', 'legendary', 'rare', 'common'] as Rarity[]).map(
                      (rk) => (
                        <div
                          key={rk}
                          className="bg-slate-950/60 border border-slate-800 px-1.5 py-1 flex items-center justify-between"
                        >
                          <span style={{ color: RARITIES[rk].color }} className="font-bold">
                            {RARITIES[rk].labelEn}
                          </span>
                          <span className="font-mono-num text-slate-300">
                            {RARITIES[rk].oddsLabel}
                          </span>
                        </div>
                      ),
                    )}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2">
                    <button
                      disabled={crateSpinning || profile.coins < SEASON_CRATE_COIN_COST}
                      onClick={() => onOpenSeasonCrate('coins')}
                      className="py-2 clip-bs-sm bg-amber-400 hover:bg-amber-300 text-stone-950 font-bold text-xs disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      Open ({SEASON_CRATE_COIN_COST})
                    </button>
                    <button
                      disabled={crateSpinning || profile.gems < SEASON_CRATE_GEM_COST}
                      onClick={() => onOpenSeasonCrate('gems')}
                      className="py-2 clip-bs-sm bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/50 font-bold text-xs disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1"
                    >
                      <Gem className="w-3.5 h-3.5" />
                      Open ({SEASON_CRATE_GEM_COST})
                    </button>
                  </div>
                </div>

                {/* Thursday Free Crate */}
                <div className="clip-bs-sm border border-emerald-500/35 bg-emerald-950/15 p-3.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <h4 className="font-display text-base font-bold uppercase text-white flex items-center gap-2">
                        <Gift className="w-4 h-4 text-emerald-300" />
                        Free Thursday Crate
                      </h4>
                      <span className="text-[10px] uppercase text-emerald-300 font-bold">Weekly</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed mb-3">
                      Drops every Thursday with 1 free spin per player and boosted odds including the Exclusive blade.
                    </p>
                    <div className="clip-bs-sm bg-slate-950/60 border border-slate-800 p-2.5 text-xs flex items-center justify-between">
                      <span className="flex items-center gap-2 text-slate-300">
                        <Clock className="w-4 h-4 text-emerald-300" />
                        Free Spin Status
                      </span>
                      <span className="font-mono-num text-emerald-200 font-bold">
                        {thursdayClaimed ? 'Claimed this week' : thursdayCountdown}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {SEASON_CRATE_WEAPONS.slice(0, 6).map((w) => (
                        <span
                          key={w.id}
                          className="text-[10px] text-slate-300 bg-slate-900/70 border border-slate-800 px-2 py-0.5"
                        >
                          {w.nameEn}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    disabled={!thursdayNow || thursdayClaimed || crateSpinning}
                    onClick={onOpenThursdayCrate}
                    className="mt-3 w-full py-2 clip-bs-sm font-display font-bold uppercase text-xs bg-emerald-400 hover:bg-emerald-300 text-stone-950 disabled:opacity-40 cursor-pointer"
                  >
                    {thursdayClaimed
                      ? 'Come Back Next Thursday'
                      : thursdayNow
                        ? 'Open Free Now!'
                        : 'Unlocks Every Thursday'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 6. SEASON PASS */}
          {tab === 'season' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-4 clip-bs-sm border border-teal-400/40 bg-teal-950/20 p-3.5">
                <div className="flex items-center gap-4">
                  <div className="w-24 h-16 shrink-0">
                    <WeaponArtwork weapon={WEAPON_MAP[CURRENT_SEASON.specialWeaponId]} />
                  </div>
                  <div>
                    <div className="text-[11px] uppercase text-teal-300 font-bold">
                      Monthly Reward · {CURRENT_SEASON.monthLabelAr}
                    </div>
                    <h3 className="font-display text-lg font-bold text-white uppercase">
                      {WEAPON_MAP[CURRENT_SEASON.specialWeaponId].nameEn}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5 font-mono-num">
                      Unlocked globally: {globalUnlockedStage}/{CURRENT_SEASON.stages.length} · Your progress: {profile.seasonStageClaimed}
                    </p>
                  </div>
                </div>
                <button
                  disabled={
                    profile.seasonStageClaimed >= CURRENT_SEASON.stages.length ||
                    profile.gems < SEASON_PASS_FULL_GEM_COST
                  }
                  onClick={onInstantFinishSeason}
                  className="clip-bs-cta px-4 py-2 bg-sky-400 hover:bg-sky-300 text-stone-950 text-xs font-display font-bold uppercase disabled:opacity-40 cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <Gem className="w-4 h-4" />
                  Instant Finish ({SEASON_PASS_FULL_GEM_COST} Gems)
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {CURRENT_SEASON.stages.map((st) => {
                  const claimed = st.stage <= profile.seasonStageClaimed;
                  const unlockedGlobal = st.stage <= globalUnlockedStage;
                  const isNext = st.stage === profile.seasonStageClaimed + 1;
                  const isWeapon = st.type === 'season_weapon';
                  return (
                    <div
                      key={st.stage}
                      className={`clip-bs-sm border p-2.5 flex flex-col justify-between text-center ${
                        isWeapon
                          ? 'border-teal-300/70 bg-teal-950/35'
                          : claimed
                            ? 'border-emerald-500/40 bg-emerald-950/15'
                            : unlockedGlobal
                              ? 'border-slate-700 bg-slate-900/70'
                              : 'border-slate-800/80 bg-slate-950/60 opacity-65'
                      }`}
                    >
                      <div className="text-[10px] font-mono-num uppercase text-slate-400">
                        Tier {st.stage}
                      </div>
                      <div className="my-1.5 text-xs font-bold text-white flex items-center justify-center gap-1 truncate">
                        {isWeapon ? <Shield className="w-3.5 h-3.5 text-teal-300 shrink-0" /> : null}
                        <span className="truncate">{st.labelAr}</span>
                      </div>
                      {claimed ? (
                        <div className="py-1 bg-emerald-500/15 text-emerald-300 text-[10px] font-bold uppercase flex items-center justify-center gap-1">
                          <Check className="w-3 h-3" />
                          Claimed
                        </div>
                      ) : unlockedGlobal && isNext ? (
                        <button
                          disabled={profile.coins < STAGE_CATCHUP_COIN_COST}
                          onClick={() => onClaimSeasonStage(st.stage)}
                          className="py-1 bg-amber-400 hover:bg-amber-300 text-stone-950 text-[10px] font-bold uppercase disabled:opacity-40 cursor-pointer"
                        >
                          Unlock ({STAGE_CATCHUP_COIN_COST})
                        </button>
                      ) : unlockedGlobal ? (
                        <div className="py-1 bg-slate-800/70 text-slate-400 text-[10px]">
                          Prev first
                        </div>
                      ) : (
                        <div className="py-1 bg-slate-900 text-slate-500 text-[10px] flex items-center justify-center gap-1">
                          <Lock className="w-3 h-3" />
                          Locked
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. DAILY MISSIONS */}
          {tab === 'missions' && (
            <DailyMissionsPanel
              state={dailyMissions}
              onClaimMission={onClaimDailyMission}
              onClaimAllBonus={onClaimAllDailyBonus}
              onQuickPlay={() => onStartMode('SOLO_SURVIVAL')}
            />
          )}
        </div>
      </div>
    </div>
  );
};
