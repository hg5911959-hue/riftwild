import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Inbox,
  LogIn,
  RefreshCw,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { formatSerial, RARITIES, WEAPON_MAP } from '../game/catalog';
import type {
  InventoryItem,
  LeaderboardEntry,
  PlayerProfile,
  TradeOffer,
  WeaponDef,
} from '../game/types';
import { WeaponArtwork } from './WeaponArtwork';

interface TradePanelProps {
  profile: PlayerProfile;
  inventory: InventoryItem[];
  livePlayers: LeaderboardEntry[];
  trades: TradeOffer[];
  initialPartnerId?: string;
  onRefreshPlayers: () => void;
  onGoogleSignIn: () => void;
  onSendRealTradeOffer: (
    targetId: string,
    offeredItemId: string,
    offeredWeaponId: string,
    requestedWeaponId: string,
  ) => Promise<void> | void;
  onRespondTrade: (trade: TradeOffer, action: 'accepted' | 'declined' | 'cancelled') => Promise<void> | void;
}

const SLOTS_COUNT = 4;

export const TradePanel: React.FC<TradePanelProps> = ({
  profile,
  inventory,
  livePlayers,
  trades,
  initialPartnerId,
  onRefreshPlayers,
  onGoogleSignIn,
  onSendRealTradeOffer,
  onRespondTrade,
}) => {
  const realPlayers = useMemo(
    () => livePlayers.filter((p) => p.userId !== profile.userId),
    [livePlayers, profile.userId],
  );

  const pendingTrades = useMemo(
    () => trades.filter((t) => t.status === 'pending'),
    [trades],
  );

  const [viewMode, setViewMode] = useState<'table' | 'inbox'>('table');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(initialPartnerId || '');
  const [activeTradeId, setActiveTradeId] = useState<string | null>(null);
  const [stagedItemIds, setStagedItemIds] = useState<string[]>([]);
  const [requestedWeaponId, setRequestedWeaponId] = useState<string>('');
  const [localAccepted, setLocalAccepted] = useState(false);

  useEffect(() => {
    if (initialPartnerId) {
      setSelectedPlayerId(initialPartnerId);
      setViewMode('table');
      setActiveTradeId(null);
    }
  }, [initialPartnerId]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const activeTrade = useMemo(
    () => pendingTrades.find((t) => t.id === activeTradeId) || null,
    [pendingTrades, activeTradeId],
  );

  const selectedPlayer = useMemo(() => {
    if (selectedPlayerId) {
      return realPlayers.find((p) => p.userId === selectedPlayerId) || null;
    }
    return realPlayers[0] || null;
  }, [realPlayers, selectedPlayerId]);

  const effectiveTargetWeaponId = activeTrade
    ? activeTrade.creatorId === profile.userId
      ? activeTrade.requestedWeaponId
      : activeTrade.offeredWeaponId
    : requestedWeaponId || selectedPlayer?.equippedWeaponId || '';

  const mySlotItems: Array<{ item?: InventoryItem; weapon?: WeaponDef; serial: number }> = useMemo(() => {
    if (activeTrade) {
      const isCreator = activeTrade.creatorId === profile.userId;
      const wId = isCreator ? activeTrade.offeredWeaponId : activeTrade.requestedWeaponId;
      const matched = isCreator
        ? inventory.find((i) => i.id === activeTrade.offeredItemId)
        : inventory.find((i) => i.weaponId === wId && i.serialNumber === 0);
      const wp = WEAPON_MAP[wId];
      return [{ item: matched, weapon: wp, serial: matched?.serialNumber ?? 0 }];
    }
    return stagedItemIds
      .map((id) => {
        const it = inventory.find((i) => i.id === id);
        if (!it) return null;
        return { item: it, weapon: WEAPON_MAP[it.weaponId], serial: it.serialNumber };
      })
      .filter(Boolean) as Array<{ item?: InventoryItem; weapon?: WeaponDef; serial: number }>;
  }, [activeTrade, inventory, profile.userId, stagedItemIds]);

  const theirSlotWeapon: WeaponDef | null = effectiveTargetWeaponId
    ? WEAPON_MAP[effectiveTargetWeaponId] || null
    : null;

  const theirDisplayName = activeTrade
    ? activeTrade.creatorId === profile.userId
      ? realPlayers.find((p) => p.userId === activeTrade.targetId)?.displayName || 'Player'
      : activeTrade.creatorName
    : selectedPlayer?.displayName || 'No player selected';

  const isAcceptedBannerVisible =
    localAccepted || (activeTrade && activeTrade.creatorId === profile.userId);

  const handleRefresh = () => {
    setRefreshing(true);
    onRefreshPlayers();
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const handleToggleAddWeapon = (item: InventoryItem) => {
    if (item.serialNumber > 0) return;
    if (activeTrade) return;
    if (stagedItemIds.includes(item.id)) {
      setStagedItemIds((prev) => prev.filter((id) => id !== item.id));
      return;
    }
    setStagedItemIds([item.id]);
    setLocalAccepted(false);
    setPickerOpen(false);
  };

  const handleRemoveSlot = (slotIdx: number) => {
    if (activeTrade) return;
    const item = mySlotItems[slotIdx]?.item;
    if (!item) return;
    setStagedItemIds((prev) => prev.filter((id) => id !== item.id));
    setLocalAccepted(false);
  };

  const handlePrimaryAction = async () => {
    if (profile.isGuest) {
      onGoogleSignIn();
      return;
    }

    if (activeTrade) {
      const isCreator = activeTrade.creatorId === profile.userId;
      if (isCreator) {
        await onRespondTrade(activeTrade, 'cancelled');
        setActiveTradeId(null);
        setLocalAccepted(false);
      } else {
        await onRespondTrade(activeTrade, 'accepted');
        setActiveTradeId(null);
        setLocalAccepted(false);
      }
      return;
    }

    if (!selectedPlayer) return;
    const offerItem = mySlotItems[0]?.item;
    if (!offerItem) {
      setPickerOpen(true);
      return;
    }
    if (localAccepted) {
      setLocalAccepted(false);
      return;
    }

    setLocalAccepted(true);
    await onSendRealTradeOffer(
      selectedPlayer.userId,
      offerItem.id,
      offerItem.weaponId,
      effectiveTargetWeaponId || selectedPlayer.equippedWeaponId,
    );
    window.setTimeout(() => {
      setLocalAccepted(false);
      setStagedItemIds([]);
    }, 900);
  };

  const handleDeclineOrClear = async () => {
    if (activeTrade) {
      const action = activeTrade.creatorId === profile.userId ? 'cancelled' : 'declined';
      await onRespondTrade(activeTrade, action);
      setActiveTradeId(null);
    }
    setStagedItemIds([]);
    setLocalAccepted(false);
    setPickerOpen(false);
  };

  const selectableWeapons = inventory.filter((i) => i.serialNumber === 0);

  return (
    <div className="space-y-3">
      {/* Guest Sign-In Gate */}
      {profile.isGuest && (
        <div className="clip-bs-sm border border-sky-400/50 bg-[#0b1829] px-4 py-2.5 flex flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-sky-100">
            <ShieldAlert className="w-4 h-4 text-sky-300 shrink-0" />
            <span>Trading is strictly between real players. Sign in with Google to send or receive offers.</span>
          </div>
          <button
            onClick={onGoogleSignIn}
            className="clip-bs-sm inline-flex items-center gap-1.5 bg-sky-400 hover:bg-sky-300 text-stone-950 font-bold text-xs px-4 py-1.5 shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign in
          </button>
        </div>
      )}

      {/* Top Switcher Bar */}
      <div className="flex items-center justify-between gap-2 bg-[#14171d] border border-slate-700/80 px-3 py-1.5 clip-bs-sm">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('table')}
            className={`px-3 py-1 text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-colors clip-bs-sm ${
              viewMode === 'table'
                ? 'bg-amber-400 text-stone-950'
                : 'bg-[#232730] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Trade Table
          </button>
          <button
            onClick={() => setViewMode('inbox')}
            className={`px-3 py-1 text-xs font-display font-bold flex items-center gap-1.5 cursor-pointer transition-colors clip-bs-sm ${
              viewMode === 'inbox'
                ? 'bg-emerald-500 text-stone-950'
                : 'bg-[#232730] text-slate-300 hover:text-white'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            Live Requests
            {pendingTrades.length > 0 && (
              <span className="font-mono-num bg-rose-600 text-white text-[10px] px-1.5 rounded-sm">
                {pendingTrades.length}
              </span>
            )}
          </button>
        </div>

        <button
          onClick={handleRefresh}
          className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white bg-[#232730] border border-slate-700 px-3 py-1 cursor-pointer clip-bs-sm"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Players
        </button>
      </div>

      {/* Real Players Horizontal Picker */}
      {viewMode === 'table' && (
        <div className="bg-[#181b21] border border-slate-700/80 p-2.5 clip-bs-sm">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display text-xs font-bold uppercase tracking-wide text-white">
              Tap a player to trade
            </span>
            <span className="font-mono-num text-[11px] text-emerald-300">
              {realPlayers.length} real player{realPlayers.length === 1 ? '' : 's'}
            </span>
          </div>

          {realPlayers.length === 0 ? (
            <div className="py-2 text-center text-xs text-slate-400 bg-[#101318] border border-dashed border-slate-700 px-3">
              No other real players are currently registered. Once a friend joins, their card appears here live.
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto custom-scroll pb-1">
              {realPlayers.map((p) => {
                const isSelected = !activeTrade && selectedPlayer?.userId === p.userId;
                const equippedWp = WEAPON_MAP[p.equippedWeaponId];
                return (
                  <button
                    key={p.userId}
                    onClick={() => {
                      setActiveTradeId(null);
                      setSelectedPlayerId(p.userId);
                      setRequestedWeaponId(p.equippedWeaponId);
                      setLocalAccepted(false);
                    }}
                    className={`shrink-0 flex items-center gap-2 px-3 py-1.5 border text-left transition-colors cursor-pointer clip-bs-sm ${
                      isSelected
                        ? 'bg-[#1f2937] border-emerald-400 text-white'
                        : 'bg-[#11141a] border-slate-700/80 text-slate-300 hover:border-amber-300/60'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-live-dot" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate max-w-[110px]">
                        {p.displayName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-num truncate">
                        Lv.{p.level} · {equippedWp?.nameEn || 'Weapon'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* INBOX VIEW */}
      {viewMode === 'inbox' ? (
        <div className="space-y-2">
          {pendingTrades.length === 0 ? (
            <div className="clip-bs-sm bg-[#14171d] border border-slate-700/70 p-6 text-center text-xs text-slate-400">
              No pending trade requests right now.
            </div>
          ) : (
            pendingTrades.map((t) => {
              const isCreator = t.creatorId === profile.userId;
              const offeredWp = WEAPON_MAP[t.offeredWeaponId];
              const requestedWp = WEAPON_MAP[t.requestedWeaponId];
              return (
                <div
                  key={t.id}
                  className="flex flex-row items-center justify-between gap-3 bg-[#171a21] border border-slate-700 p-3 clip-bs-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-16 h-11 bg-[#2a2d34] border border-slate-600 flex items-center justify-center p-1 shrink-0">
                      {offeredWp && <WeaponArtwork weapon={offeredWp} showSerialBadge={false} />}
                    </div>
                    <div className="text-xs min-w-0">
                      <div className="font-bold text-white truncate">
                        {isCreator ? 'Offer sent by you' : `Offer from ${t.creatorName}`}
                      </div>
                      <div className="text-slate-300 mt-0.5 truncate">
                        <span style={{ color: offeredWp ? RARITIES[offeredWp.rarity].color : '#fff' }}>
                          {offeredWp?.nameEn || t.offeredWeaponId}
                        </span>
                        <span className="mx-1.5 text-slate-500">⇄</span>
                        <span style={{ color: requestedWp ? RARITIES[requestedWp.rarity].color : '#fff' }}>
                          {requestedWp?.nameEn || t.requestedWeaponId}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setActiveTradeId(t.id);
                        setViewMode('table');
                      }}
                      className="px-3 py-1.5 text-xs font-bold bg-[#1d4ed8] hover:bg-[#2563eb] text-white cursor-pointer clip-bs-sm"
                    >
                      Open
                    </button>
                    {isCreator ? (
                      <button
                        onClick={() => onRespondTrade(t, 'cancelled')}
                        className="px-3 py-1.5 text-xs font-bold bg-[#6b6160] hover:bg-[#7d7371] text-white cursor-pointer clip-bs-sm"
                      >
                        Cancel
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => onRespondTrade(t, 'accepted')}
                          className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer clip-bs-sm"
                        >
                          Accept
                        </button>
                        <button
                          onClick={() => onRespondTrade(t, 'declined')}
                          className="px-3 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white cursor-pointer clip-bs-sm"
                        >
                          Decline
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* MAIN MM2 TRADE WINDOW (Exact 2×4 Slot Grid + Right Vertical Color-Coded Buttons) */
        <div className="border-[3px] border-[#0b0d11] bg-[#16181d] shadow-2xl overflow-hidden">
          <div className="grid grid-cols-[1fr_145px]">
            <div className="p-2.5 space-y-2">
              {/* ROW 1: YOUR OFFER */}
              <div className="relative">
                <div className="flex items-center justify-between mb-1 px-0.5">
                  <span className="font-display text-sm font-bold tracking-wide text-white uppercase">
                    Your Offer
                  </span>
                  <span className="text-[11px] italic text-slate-300">
                    (Tap an item to remove)
                  </span>
                </div>

                <div className="relative grid grid-cols-4 gap-1.5 bg-[#0e1014] p-1">
                  {Array.from({ length: SLOTS_COUNT }).map((_, idx) => {
                    const slot = mySlotItems[idx];
                    const rarityCfg = slot?.weapon ? RARITIES[slot.weapon.rarity] : null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleRemoveSlot(idx)}
                        disabled={!slot || Boolean(activeTrade)}
                        className={`relative h-20 bg-[#3b3e42] border border-[#0c0e12] flex flex-col items-center justify-center p-1 overflow-hidden transition-colors ${
                          slot && !activeTrade
                            ? 'hover:bg-[#494d52] cursor-pointer'
                            : 'cursor-default'
                        }`}
                      >
                        {slot?.weapon ? (
                          <>
                            <div className="w-full flex-1 flex items-center justify-center min-h-0">
                              <WeaponArtwork
                                weapon={slot.weapon}
                                serialNumber={slot.serial}
                                showSerialBadge={false}
                              />
                            </div>
                            <span
                              className="text-[10px] font-bold truncate max-w-full leading-tight mt-0.5 text-shadow-tactical"
                              style={{ color: rarityCfg?.color || '#fff' }}
                            >
                              {slot.weapon.nameEn}
                            </span>
                            {slot.serial > 0 && (
                              <span className="absolute top-1 right-1 text-[9px] font-mono-num bg-black/75 text-amber-300 px-1">
                                {formatSerial(slot.serial)}
                              </span>
                            )}
                            <div
                              className="absolute bottom-0 inset-x-0 h-[4px]"
                              style={{ backgroundColor: rarityCfg?.color || '#e5b857' }}
                            />
                          </>
                        ) : null}
                      </button>
                    );
                  })}

                  {isAcceptedBannerVisible && (
                    <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 bg-black/80 py-1.5 text-center border-y border-emerald-500/30">
                      <span className="font-display font-bold text-xs tracking-wider text-[#22c55e] inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        YOU HAVE ACCEPTED.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* ROW 2: THEIR OFFER */}
              <div>
                <div className="flex items-center justify-between mb-1 px-0.5">
                  <span className="font-display text-sm font-bold tracking-wide text-white uppercase">
                    Their Offer
                  </span>
                  <span className="text-[11px] font-semibold text-slate-300 truncate max-w-[180px]">
                    ({theirDisplayName})
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5 bg-[#0e1014] p-1">
                  {Array.from({ length: SLOTS_COUNT }).map((_, idx) => {
                    const showWeapon = idx === 0 && theirSlotWeapon;
                    const rarityCfg = showWeapon ? RARITIES[theirSlotWeapon.rarity] : null;
                    return (
                      <div
                        key={idx}
                        className="relative h-20 bg-[#3b3e42] border border-[#0c0e12] flex flex-col items-center justify-center p-1 overflow-hidden"
                      >
                        {showWeapon && theirSlotWeapon ? (
                          <>
                            <div className="w-full flex-1 flex items-center justify-center min-h-0">
                              <WeaponArtwork weapon={theirSlotWeapon} showSerialBadge={false} />
                            </div>
                            <span
                              className="text-[10px] font-bold truncate max-w-full leading-tight mt-0.5 text-shadow-tactical"
                              style={{ color: rarityCfg?.color || '#fff' }}
                            >
                              {theirSlotWeapon.nameEn}
                            </span>
                            <div
                              className="absolute bottom-0 inset-x-0 h-[4px]"
                              style={{ backgroundColor: rarityCfg?.color || '#3b82f6' }}
                            />
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Vertical Action Buttons Column (Exact Screenshot Triad) */}
            <div className="grid grid-rows-3 gap-1.5 p-2 bg-[#0e1014] border-l-2 border-[#0b0d11]">
              <button
                onClick={handlePrimaryAction}
                disabled={
                  !profile.isGuest &&
                  !activeTrade &&
                  (!selectedPlayer || mySlotItems.length === 0)
                }
                className={`font-display font-bold text-base tracking-wide text-white border border-black/50 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center px-2 ${
                  isAcceptedBannerVisible || (activeTrade && activeTrade.creatorId === profile.userId)
                    ? 'bg-[#6d6260] hover:bg-[#7f7371]'
                    : 'bg-[#16a34a] hover:bg-[#22c55e]'
                }`}
              >
                {activeTrade
                  ? activeTrade.creatorId === profile.userId
                    ? 'CANCEL'
                    : 'ACCEPT'
                  : localAccepted
                    ? 'CANCEL'
                    : 'ACCEPT'}
              </button>

              <button
                onClick={handleDeclineOrClear}
                className="bg-[#dc0909] hover:bg-[#ef1a1a] font-display font-bold text-base tracking-wide text-white border border-black/50 transition-colors cursor-pointer flex items-center justify-center px-2"
              >
                Decline
              </button>

              <button
                onClick={() => {
                  if (activeTrade) return;
                  setPickerOpen((prev) => !prev);
                }}
                disabled={Boolean(activeTrade)}
                className="bg-[#0055cc] hover:bg-[#1a6be0] font-display font-bold text-sm leading-tight text-white border border-black/50 transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center text-center px-2"
              >
                Add
                <br />
                Items
              </button>
            </div>
          </div>

          {/* Inline Add Items Drawer */}
          {pickerOpen && !activeTrade && (
            <div className="border-t-2 border-[#0b0d11] bg-[#12161e] p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-xs font-bold text-sky-300">
                  Select a weapon from your Vault to stage
                </span>
                <button
                  onClick={() => setPickerOpen(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {selectableWeapons.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  No tradable weapons available (numbered Exclusive weapons are protected).
                </p>
              ) : (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-40 overflow-y-auto custom-scroll">
                  {selectableWeapons.map((item) => {
                    const wp = WEAPON_MAP[item.weaponId];
                    if (!wp) return null;
                    const r = RARITIES[wp.rarity];
                    const selected = stagedItemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        onClick={() => handleToggleAddWeapon(item)}
                        className={`relative bg-[#2b2f36] hover:bg-[#363b44] border p-1.5 flex flex-col items-center cursor-pointer transition-colors ${
                          selected ? 'border-emerald-400' : 'border-slate-700'
                        }`}
                      >
                        <div className="h-10 w-full">
                          <WeaponArtwork weapon={wp} showSerialBadge={false} />
                        </div>
                        <span
                          className="text-[10px] font-bold truncate max-w-full mt-0.5"
                          style={{ color: r.color }}
                        >
                          {wp.nameEn}
                        </span>
                        <div
                          className="absolute bottom-0 inset-x-0 h-[3px]"
                          style={{ backgroundColor: r.color }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
        <span>Trades happen directly between real players only (no bots).</span>
        <span>Numbered Exclusive serials are protected automatically.</span>
      </div>
    </div>
  );
};
