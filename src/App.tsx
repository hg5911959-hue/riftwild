import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  ArrowLeftRight,
  Award,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  Clock,
  Lock,
  LogIn,
  LogOut,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Smartphone,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExclusiveRevealModal } from './components/ExclusiveRevealModal';
import { GameHud } from './components/GameHud';
import { LobbyChatBox } from './components/LobbyChatBox';
import { LobbyModals, type LobbyTab } from './components/LobbyModals';
import { LobbyJumpButton, LobbyTouchPad } from './components/LobbyTouchPad';
import {
  CoinStarIcon,
  GemDiamondIcon,
  LimitedChestArt,
  LobbyAvatarPortrait,
  MarketBagIcon,
  MiniCrownBadge,
  MissionsScrollIcon,
  SeasonCrownArt,
  TradingArrowsIcon,
  VaultShieldIcon,
} from './components/LobbyVisuals';
import { WeaponArtwork } from './components/WeaponArtwork';
import { soundEngine } from './game/audio';
import {
  CURRENT_SEASON,
  formatSerial,
  getGlobalUnlockedStage,
  getThursdayKey,
  getXpForNextLevel,
  isThursdayToday,
  MAX_EXCLUSIVE_COPIES,
  MAX_UPGRADE_LEVEL,
  MODE_META,
  rollSeasonalCrate,
  rollThursdayCrate,
  SEASON_CRATE_COIN_COST,
  SEASON_CRATE_GEM_COST,
  SEASON_EVENT_LOCKED,
  SEASON_PASS_FULL_GEM_COST,
  STAGE_CATCHUP_COIN_COST,
  UPGRADE_POINT_COST,
  WEAPON_MAP,
} from './game/catalog';
import {
  ALL_MISSIONS_BONUS,
  applyMatchToDailyMissions,
  countClaimableDailyMissions,
  DAILY_MISSION_POOL,
  getTodayKey,
  loadDailyMissions,
  saveDailyMissions,
  type DailyMissionDef,
  type DailyMissionsState,
} from './game/dailyMissions';
import { GameEngine } from './game/GameEngine';
import type {
  CameraMode,
  GameMode,
  GlobalAnnouncement,
  HudSnapshot,
  InventoryItem,
  LeaderboardEntry,
  LobbyChatMessage,
  LobbyPresence,
  LobbyStatusSnapshot,
  MatchResult,
  PlayerProfile,
  ScreenState,
  TradeOffer,
  UpgradeLevels,
  WeaponDef,
} from './game/types';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  addCloudInventoryItem,
  broadcastExclusiveAnnouncement,
  claimExclusiveSerialAtomic,
  createCloudTradeOffer,
  createDefaultProfile,
  createStarterInventory,
  deleteCloudInventoryItem,
  fetchEventCounter,
  fetchLeaderboardPlayers,
  loadLocalState,
  loadOrCreateCloudProfile,
  removeLobbyPresence,
  saveCloudProfile,
  saveLocalState,
  sendLobbyChatMessage,
  subscribeAnnouncements,
  subscribeLobbyChat,
  subscribeLobbyPresence,
  subscribeTrades,
  updateCloudTradeStatus,
  upsertLobbyPresence,
} from './lib/storage';

const INITIAL_HUD: HudSnapshot = {
  hp: 100,
  maxHp: 100,
  ammo: 14,
  maxAmmo: 14,
  reloading: false,
  reloadProgress: 1,
  dashReady: true,
  dashCooldown: 0,
  wave: 1,
  zombiesRemaining: 0,
  coinsEarned: 0,
  xpEarned: 0,
  kills: 0,
  isInfected: false,
  survivorsAlive: 1,
  totalPlayers: 1,
  bossActive: false,
  bossNameAr: CURRENT_SEASON.bossNameAr,
  bossHp: 0,
  bossMaxHp: 1,
  waveBanner: '',
  squad: [],
  damageFlash: 0,
  toxicWarning: false,
  cameraMode: 'third',
  weather: 'clear',
  timeOfDay: 'dusk',
  weatherLabel: 'Dusk · Clear',
};

const CAMERA_MODE_KEY = 'deadlock_camera_mode';

function readStoredCameraMode(): CameraMode {
  try {
    const val = localStorage.getItem(CAMERA_MODE_KEY);
    if (val === 'first' || val === 'second' || val === 'third') return val;
  } catch {
    // ignore storage errors
  }
  return 'third';
}

function getTimeUntilNextThursdayLabel(nowMs: number): string {
  const now = new Date(nowMs);
  const target = new Date(now);
  target.setUTCHours(0, 0, 0, 0);
  const day = now.getUTCDay(); // 0=Sun .. 4=Thu
  let daysAhead = (4 - day + 7) % 7;
  if (daysAhead === 0) daysAhead = 7;
  target.setUTCDate(target.getUTCDate() + daysAhead);
  const diffMs = Math.max(0, target.getTime() - nowMs);
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  return `${days}d ${hours}h`;
}

function GameApp() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<ScreenState>('TITLE');
  const [activeTab, setActiveTab] = useState<LobbyTab | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [passSlide, setPassSlide] = useState(0);
  const [packSlide, setPackSlide] = useState(0);
  const [unreadChat, setUnreadChat] = useState(0);
  const lastSeenChatLenRef = useRef(0);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [activeMode, setActiveMode] = useState<GameMode>('SQUAD_CITY');
  const [cameraMode, setCameraMode] = useState<CameraMode>(readStoredCameraMode);
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  cameraModeRef.current = cameraMode;
  const [muted, setMuted] = useState(false);

  const localBoot = loadLocalState();
  const [profile, setProfile] = useState<PlayerProfile>(localBoot.profile);
  const [inventory, setInventory] = useState<InventoryItem[]>(localBoot.inventory);
  const [claimedCount, setClaimedCount] = useState<number>(localBoot.claimedCount);
  const [dailyMissions, setDailyMissions] = useState<DailyMissionsState>(() =>
    loadDailyMissions(localBoot.profile.userId),
  );
  const [livePlayers, setLivePlayers] = useState<LeaderboardEntry[]>([]);
  const [lobbyPresence, setLobbyPresence] = useState<LobbyPresence[]>([]);
  const [lobbyChat, setLobbyChat] = useState<LobbyChatMessage[]>([]);
  const [lobbyStatus, setLobbyStatus] = useState<LobbyStatusSnapshot>({
    nearPortal: null,
    portalCountdown: 0,
    nearPlayer: null,
    playerX: 0,
    playerZ: 5.4,
    playerYaw: Math.PI,
  });
  const [initialTradePartnerId, setInitialTradePartnerId] = useState<string>('');
  const [trades, setTrades] = useState<TradeOffer[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const tradesUnsubRef = useRef<(() => void) | null>(null);
  const lastPresenceRef = useRef<{ x: number; z: number; yaw: number; at: number; weaponId: string }>({
    x: 999,
    z: 999,
    yaw: 0,
    at: 0,
    weaponId: '',
  });
  const seenChatIdsRef = useRef<Set<string>>(new Set());
  const chatInitializedRef = useRef(false);
  const handleStartModeRef = useRef<(mode: GameMode) => void>(() => {});

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [crateSpinning, setCrateSpinning] = useState(false);
  const [claimingEvent, setClaimingEvent] = useState(false);
  const claimingEventRef = useRef(false);
  const [crateRollWeapon, setCrateRollWeapon] = useState<WeaponDef | null>(null);
  const [revealState, setRevealState] = useState<{
    weapon: WeaponDef;
    serialNumber: number;
    isFirstEventClaim?: boolean;
  } | null>(null);

  const [activeBanner, setActiveBanner] = useState<GlobalAnnouncement | null>(null);
  const seenAnnouncementIds = useRef<Set<string>>(new Set());
  const bannerTimerRef = useRef<number | null>(null);

  const profileRef = useRef(profile);
  const inventoryRef = useRef(inventory);
  const claimedCountRef = useRef(claimedCount);
  const dailyMissionsRef = useRef(dailyMissions);
  profileRef.current = profile;
  inventoryRef.current = inventory;
  claimedCountRef.current = claimedCount;
  dailyMissionsRef.current = dailyMissions;

  const showToast = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const showAnnouncementBanner = useCallback((ann: GlobalAnnouncement) => {
    setActiveBanner(ann);
    if (bannerTimerRef.current) window.clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = window.setTimeout(() => {
      setActiveBanner(null);
    }, 5200);
  }, []);

  const persistProfile = useCallback((next: PlayerProfile, nextInv?: InventoryItem[], nextCount?: number) => {
    setProfile(next);
    if (nextInv) setInventory(nextInv);
    if (typeof nextCount === 'number') setClaimedCount(nextCount);
    if (next.isGuest) {
      saveLocalState(next, nextInv ?? inventoryRef.current, nextCount ?? claimedCountRef.current);
    } else {
      saveCloudProfile(next).catch(() => {});
    }
  }, []);

  const addXpToProfile = useCallback((p: PlayerProfile, gain: number): PlayerProfile => {
    let xp = p.xp + gain;
    let level = p.level;
    while (xp >= getXpForNextLevel(level)) {
      xp -= getXpForNextLevel(level);
      level += 1;
    }
    return { ...p, xp, level };
  }, []);

  const grantWeapon = useCallback(
    async (
      weapon: WeaponDef,
      acquiredFrom: string,
      serialOverride?: number,
    ): Promise<{ item: InventoryItem; serialNumber: number }> => {
      const currProfile = profileRef.current;
      let serialNumber = serialOverride ?? 0;

      if (weapon.rarity === 'exclusive' && weapon.isNumbered && !serialOverride) {
        if (currProfile.isGuest) {
          const nextLocal = Math.min(MAX_EXCLUSIVE_COPIES, claimedCountRef.current + 1);
          serialNumber = nextLocal;
          setClaimedCount(nextLocal);
        } else {
          const atomic = await claimExclusiveSerialAtomic();
          if (atomic <= 0) {
            return {
              item: {
                id: '',
                ownerId: currProfile.userId,
                weaponId: weapon.id,
                rarity: weapon.rarity,
                serialNumber: 0,
                acquiredFrom,
                createdAt: Date.now(),
              },
              serialNumber: 0,
            };
          }
          serialNumber = atomic;
          setClaimedCount(atomic);
        }
      }

      const item: InventoryItem = {
        id: `itm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ownerId: currProfile.userId,
        weaponId: weapon.id,
        rarity: weapon.rarity,
        serialNumber,
        acquiredFrom,
        createdAt: Date.now(),
      };

      const nextInv = [item, ...inventoryRef.current];
      setInventory(nextInv);

      if (currProfile.isGuest) {
        saveLocalState(currProfile, nextInv, claimedCountRef.current);
      } else {
        await addCloudInventoryItem(item);
      }

      if (weapon.rarity === 'exclusive') {
        const ann: GlobalAnnouncement = {
          id: `local_${Date.now()}`,
          playerId: currProfile.userId,
          playerName: currProfile.displayName,
          weaponId: weapon.id,
          weaponName: weapon.nameEn,
          rarity: 'exclusive',
          serialNumber,
          createdAt: Date.now(),
        };
        showAnnouncementBanner(ann);
        if (!currProfile.isGuest) {
          broadcastExclusiveAnnouncement(
            currProfile.userId,
            currProfile.displayName,
            weapon.id,
            serialNumber,
          ).catch(() => {});
        }
      }

      return { item, serialNumber };
    },
    [showAnnouncementBanner],
  );

  const handleMatchEnd = useCallback(
    (res: MatchResult) => {
      setMatchResult(res);
      setScreen(res.victory ? 'VICTORY' : 'GAME_OVER');

      const curr = profileRef.current;
      const withXp = addXpToProfile(
        {
          ...curr,
          coins: curr.coins + res.coinsEarned,
          bestWave: Math.max(curr.bestWave, res.waveReached),
          totalKills: curr.totalKills + res.kills,
          bossKills: curr.bossKills + (res.bossDefeated ? 1 : 0),
        },
        res.xpEarned,
      );
      persistProfile(withXp);

      const updatedMissions = applyMatchToDailyMissions(dailyMissionsRef.current, res);
      const prevClaimable = countClaimableDailyMissions(dailyMissionsRef.current);
      const nextClaimable = countClaimableDailyMissions(updatedMissions);
      setDailyMissions(updatedMissions);
      saveDailyMissions(curr.userId, updatedMissions);
      if (nextClaimable > prevClaimable) {
        showToast('Daily Mission complete! Open Missions to claim Coins & Gems.');
      }

      if (res.bonusWeaponId && WEAPON_MAP[res.bonusWeaponId]) {
        const bonus = WEAPON_MAP[res.bonusWeaponId];
        const hasAlready = inventoryRef.current.some((i) => i.weaponId === bonus.id);
        if (!hasAlready) {
          grantWeapon(bonus, 'boss_reward').then(({ serialNumber }) => {
            soundEngine.playRarityReveal(bonus.rarity);
            setRevealState({ weapon: bonus, serialNumber });
          });
        }
      }
    },
    [addXpToProfile, grantWeapon, persistProfile, showToast],
  );

  const handleSetCameraMode = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    try {
      localStorage.setItem(CAMERA_MODE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    engineRef.current?.setCameraMode(mode);
  }, []);

  // Mount isolated Three.js engine once
  useEffect(() => {
    if (!canvasMountRef.current) return;
    const engine = new GameEngine(canvasMountRef.current, {
      onHudUpdate: (snap) => setHud(snap),
      onMatchEnd: handleMatchEnd,
      onCameraModeChange: (mode) => {
        setCameraMode(mode);
        try {
          localStorage.setItem(CAMERA_MODE_KEY, mode);
        } catch {
          // ignore storage errors
        }
      },
      onLobbyStatus: (snap) => setLobbyStatus(snap),
      onPortalEnter: (mode) => {
        handleStartModeRef.current(mode);
      },
      onLockedPortalHit: () => {
        showToast('Season Event is locked — a rotating event map arrives soon!');
      },
      onLobbyPlayerClick: (userId) => {
        setInitialTradePartnerId(userId);
        setActiveTab('trade');
      },
    });
    engineRef.current = engine;
    engine.setCameraMode(cameraModeRef.current, true);
    engine.updateShowcaseWeapon(profileRef.current.equippedWeaponId);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMatchEnd, showToast]);

  // Keep 3D showcase weapon synced
  useEffect(() => {
    engineRef.current?.updateShowcaseWeapon(profile.equippedWeaponId);
  }, [profile.equippedWeaponId]);

  // Subscribe to real-time Lobby presence & server chat
  useEffect(() => {
    const unsubPresence = subscribeLobbyPresence((list) => {
      setLobbyPresence(list);
      engineRef.current?.updateRemoteLobbyPlayers(list, profileRef.current.userId);
    });

    const unsubChat = subscribeLobbyChat((list) => {
      setLobbyChat(list);
      if (!chatInitializedRef.current) {
        list.forEach((m) => seenChatIdsRef.current.add(m.id));
        chatInitializedRef.current = true;
        return;
      }
      for (const m of list) {
        if (!seenChatIdsRef.current.has(m.id)) {
          seenChatIdsRef.current.add(m.id);
          engineRef.current?.showLobbySpeechBubble(m.senderId, m.text);
        }
      }
    });

    return () => {
      unsubPresence();
      unsubChat();
    };
  }, []);

  // Re-sync remote avatars when user signs in/out
  useEffect(() => {
    engineRef.current?.updateRemoteLobbyPlayers(lobbyPresence, profile.userId);
  }, [lobbyPresence, profile.userId]);

  // Track unread chat messages while chat drawer is collapsed
  useEffect(() => {
    if (chatOpen) {
      setUnreadChat(0);
      lastSeenChatLenRef.current = lobbyChat.length;
    } else if (lobbyChat.length > lastSeenChatLenRef.current) {
      setUnreadChat((prev) => prev + (lobbyChat.length - lastSeenChatLenRef.current));
      lastSeenChatLenRef.current = lobbyChat.length;
    }
  }, [chatOpen, lobbyChat.length]);

  // Refresh live Thursday reset countdown every minute while in Lobby
  useEffect(() => {
    if (screen !== 'LOBBY') return;
    const id = window.setInterval(() => setClockNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, [screen]);

  // Close settings popover if leaving Lobby or opening a modal
  useEffect(() => {
    if (screen !== 'LOBBY' || activeTab) setSettingsOpen(false);
  }, [activeTab, screen]);

  // Freeze lobby avatar movement while any modal drawer is open
  useEffect(() => {
    if (screen === 'LOBBY') {
      engineRef.current?.setInputBlocked(Boolean(activeTab));
    }
  }, [activeTab, screen]);

  // Broadcast local presence while walking in the 3D Lobby (signed-in users only, throttled)
  useEffect(() => {
    if (screen !== 'LOBBY' || profile.isGuest) {
      if (!profile.isGuest && screen !== 'LOBBY') {
        removeLobbyPresence(profile.userId);
      }
      return;
    }

    const palette = ['#3b82f6', '#10b981', '#f59e0b', '#06b6d4', '#a855f7', '#f43f5e'];
    const colorIdx =
      Math.abs(
        profile.userId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0),
      ) % palette.length;
    const shirtColor = palette[colorIdx];

    const pushPresence = (force = false) => {
      const eng = engineRef.current;
      if (!eng) return;
      const pos = eng.getLobbyPosition();
      const now = Date.now();
      const prev = lastPresenceRef.current;
      const moved = Math.hypot(pos.x - prev.x, pos.z - prev.z);
      const turned = Math.abs(pos.yaw - prev.yaw);
      const stale = now - prev.at > 20_000;
      const wpChanged = prev.weaponId !== profileRef.current.equippedWeaponId;
      if (!force && moved < 0.35 && turned < 0.32 && !stale && !wpChanged) return;

      lastPresenceRef.current = {
        x: pos.x,
        z: pos.z,
        yaw: pos.yaw,
        at: now,
        weaponId: profileRef.current.equippedWeaponId,
      };
      upsertLobbyPresence({
        userId: profileRef.current.userId,
        displayName: profileRef.current.displayName,
        x: pos.x,
        z: pos.z,
        yaw: pos.yaw,
        equippedWeaponId: profileRef.current.equippedWeaponId,
        exclusiveSerial: profileRef.current.exclusiveSerial,
        level: profileRef.current.level,
        shirtColor,
      }).catch(() => {});
    };

    pushPresence(true);
    const interval = window.setInterval(() => pushPresence(false), 1000);
    const onUnload = () => {
      removeLobbyPresence(profileRef.current.userId);
    };
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('beforeunload', onUnload);
      removeLobbyPresence(profile.userId);
    };
  }, [profile.isGuest, profile.userId, screen]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (revealState) {
          setRevealState(null);
          return;
        }
        if (activeTab) {
          setActiveTab(null);
          return;
        }
        if (screen === 'PLAYING') {
          setScreen('PAUSED');
          engineRef.current?.setScreen('PAUSED');
        } else if (screen === 'PAUSED') {
          setScreen('PLAYING');
          engineRef.current?.setScreen('PLAYING');
        }
      }
      if (e.code === 'Enter' && screen === 'TITLE') {
        setScreen('LOBBY');
        engineRef.current?.setScreen('LOBBY');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeTab, revealState, screen]);

  // Firebase Auth, live Exclusive announcements, and player trades
  useEffect(() => {
    testConnection().catch(() => {});
    fetchEventCounter().then((c) => {
      if (c > 0) setClaimedCount(c);
    });
    fetchLeaderboardPlayers().then(setLivePlayers);

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (tradesUnsubRef.current) {
        tradesUnsubRef.current();
        tradesUnsubRef.current = null;
      }
      if (user) {
        try {
          const loaded = await loadOrCreateCloudProfile(
            user.uid,
            user.displayName || user.email?.split('@')[0] || 'Survivor',
          );
          setProfile(loaded.profile);
          setInventory(loaded.inventory);
          setDailyMissions(loadDailyMissions(loaded.profile.userId));
          const count = await fetchEventCounter();
          if (count > 0) setClaimedCount(count);
          fetchLeaderboardPlayers().then(setLivePlayers);

          tradesUnsubRef.current = subscribeTrades(user.uid, (list) => {
            setTrades(list);
            const settledKey = 'deadlock_settled_trades_v1';
            let settled: string[] = [];
            try {
              settled = JSON.parse(localStorage.getItem(settledKey) || '[]');
            } catch {
              settled = [];
            }
            for (const t of list) {
              if (
                t.status === 'accepted' &&
                t.creatorId === user.uid &&
                !settled.includes(t.id)
              ) {
                settled.push(t.id);
                try {
                  localStorage.setItem(settledKey, JSON.stringify(settled.slice(-100)));
                } catch {}
                const receivedWp = WEAPON_MAP[t.requestedWeaponId];
                if (receivedWp) {
                  deleteCloudInventoryItem(user.uid, t.offeredItemId).catch(() => {});
                  const newItem: InventoryItem = {
                    id: `trd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    ownerId: user.uid,
                    weaponId: receivedWp.id,
                    rarity: receivedWp.rarity,
                    serialNumber: 0,
                    acquiredFrom: 'player_trade',
                    createdAt: Date.now(),
                  };
                  addCloudInventoryItem(newItem).catch(() => {});
                  setInventory((prev) => [
                    newItem,
                    ...prev.filter((i) => i.id !== t.offeredItemId),
                  ]);
                  soundEngine.playRarityReveal(receivedWp.rarity);
                  showToast(`Trade complete! Received ${receivedWp.nameEn}.`);
                }
              }
            }
          });
        } catch (err) {
          console.error('Profile sync failed:', err);
        }
      } else {
        const local = loadLocalState();
        setProfile(local.profile);
        setInventory(local.inventory);
        setDailyMissions(loadDailyMissions(local.profile.userId));
        setTrades([]);
      }
      setAuthReady(true);
    });

    let firstSnap = true;
    const unsubAnn = subscribeAnnouncements((items) => {
      if (firstSnap) {
        items.forEach((i) => seenAnnouncementIds.current.add(i.id));
        firstSnap = false;
        return;
      }
      for (const item of items) {
        if (!seenAnnouncementIds.current.has(item.id)) {
          seenAnnouncementIds.current.add(item.id);
          showAnnouncementBanner(item);
          soundEngine.playRarityReveal('exclusive');
          break;
        }
      }
    });

    return () => {
      unsubAuth();
      unsubAnn();
      if (tradesUnsubRef.current) tradesUnsubRef.current();
    };
  }, [showAnnouncementBanner, showToast]);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in! Your profile and inventory are synced.');
    } catch {
      showToast('Could not sign in right now. Continuing as Guest.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!profile.isGuest) {
      await removeLobbyPresence(profile.userId);
    }
    await signOut(auth);
    const guest = createDefaultProfile('guest_local', 'Guest Operative', true);
    const inv = createStarterInventory('guest_local');
    setProfile(guest);
    setInventory(inv);
    showToast('Signed out. Switched to local guest profile.');
  };

  const handleStartMode = useCallback((mode: GameMode) => {
    if (mode === 'EVENT_BOSS' && SEASON_EVENT_LOCKED) {
      showToast('Season Event is currently locked. A dedicated rotating event map arrives soon!');
      return;
    }
    if (!profileRef.current.isGuest) {
      removeLobbyPresence(profileRef.current.userId);
    }
    setActiveMode(mode);
    setActiveTab(null);
    setMatchResult(null);
    setScreen('PLAYING');
    engineRef.current?.setInputBlocked(false);
    engineRef.current?.startMatch(
      mode,
      profileRef.current.equippedWeaponId,
      profileRef.current.upgrades,
      profileRef.current.displayName,
    );
  }, [showToast]);
  handleStartModeRef.current = handleStartMode;

  const handleSendLobbyChat = useCallback(async (text: string) => {
    const p = profileRef.current;
    if (p.isGuest) {
      showToast('Sign in with Google to chat with players in the lobby.');
      return;
    }
    await sendLobbyChatMessage({
      senderId: p.userId,
      senderName: p.displayName,
      text,
      level: p.level,
      exclusiveSerial: p.exclusiveSerial,
    });
  }, [showToast]);

  const handleEquipWeapon = (weaponId: string) => {
    const next = { ...profile, equippedWeaponId: weaponId };
    persistProfile(next);
    showToast(`Equipped ${WEAPON_MAP[weaponId]?.nameEn || ''}`);
  };

  const handleBuyUpgradePoint = () => {
    if (profile.coins < UPGRADE_POINT_COST) return;
    persistProfile({
      ...profile,
      coins: profile.coins - UPGRADE_POINT_COST,
      upgradePoints: profile.upgradePoints + 1,
    });
    soundEngine.playCoin();
    showToast('Added +1 Upgrade Point.');
  };

  const handleSpendUpgradePoint = (stat: keyof UpgradeLevels) => {
    if (profile.upgradePoints < 1 || profile.upgrades[stat] >= MAX_UPGRADE_LEVEL) return;
    persistProfile({
      ...profile,
      upgradePoints: profile.upgradePoints - 1,
      upgrades: {
        ...profile.upgrades,
        [stat]: profile.upgrades[stat] + 1,
      },
    });
    soundEngine.playCoin();
    showToast('Character stat upgraded!');
  };

  const handleSimulateGemGrant = (amount: number) => {
    persistProfile({
      ...profile,
      gems: profile.gems + amount,
    });
    soundEngine.playCoin();
    showToast(`Added ${amount} Gems (preview store).`);
  };

  const handleClaimDailyMission = (mission: DailyMissionDef) => {
    const currMissions = dailyMissionsRef.current;
    if (currMissions.claimedIds.includes(mission.id)) return;
    const progressVal = currMissions.progress[mission.metric] ?? 0;
    if (progressVal < mission.target) return;

    const updatedMissions: DailyMissionsState = {
      ...currMissions,
      lastClaimDateKey: getTodayKey(),
      claimedIds: [...currMissions.claimedIds, mission.id],
    };
    setDailyMissions(updatedMissions);
    saveDailyMissions(profileRef.current.userId, updatedMissions);

    const currProfile = profileRef.current;
    persistProfile({
      ...currProfile,
      coins: currProfile.coins + mission.coinsReward,
      gems: currProfile.gems + mission.gemsReward,
    });
    soundEngine.playCoin();
    showToast(`Claimed "${mission.title}": +${mission.coinsReward} Coins & +${mission.gemsReward} Gems!`);
  };

  const handleClaimAllDailyBonus = () => {
    const currMissions = dailyMissionsRef.current;
    if (currMissions.allBonusClaimed) return;
    const allDone = DAILY_MISSION_POOL.every((m) => currMissions.claimedIds.includes(m.id));
    if (!allDone) return;

    const updatedMissions: DailyMissionsState = {
      ...currMissions,
      lastClaimDateKey: getTodayKey(),
      allBonusClaimed: true,
    };
    setDailyMissions(updatedMissions);
    saveDailyMissions(profileRef.current.userId, updatedMissions);

    const currProfile = profileRef.current;
    persistProfile({
      ...currProfile,
      coins: currProfile.coins + ALL_MISSIONS_BONUS.coins,
      gems: currProfile.gems + ALL_MISSIONS_BONUS.gems,
    });
    soundEngine.playRarityReveal('legendary');
    showToast(`All-Clear Bonus! +${ALL_MISSIONS_BONUS.coins} Coins & +${ALL_MISSIONS_BONUS.gems} Gems!`);
  };

  const performCrateAnimation = async (
    resultWeapon: WeaponDef,
    acquiredFrom: string,
  ) => {
    setCrateSpinning(true);
    try {
      const pool = Object.values(WEAPON_MAP);
      for (let i = 0; i < 12; i++) {
        setCrateRollWeapon(pool[Math.floor(Math.random() * pool.length)]);
        soundEngine.playCrateTick();
        await new Promise((r) => setTimeout(r, 65 + i * 14));
      }
      setCrateRollWeapon(resultWeapon);
      const { serialNumber } = await grantWeapon(resultWeapon, acquiredFrom);
      if (resultWeapon.isNumbered && serialNumber <= 0) {
        showToast('All numbered Exclusive copies have been claimed!');
        return;
      }
      soundEngine.playRarityReveal(resultWeapon.rarity);
      setRevealState({ weapon: resultWeapon, serialNumber });
    } catch (err) {
      console.error('Crate reward error:', err);
      showToast('Could not save reward right now. Please try again.');
    } finally {
      setCrateSpinning(false);
    }
  };

  const handleOpenSeasonCrate = async (payWith: 'coins' | 'gems') => {
    if (crateSpinning) return;
    if (payWith === 'coins') {
      if (profile.coins < SEASON_CRATE_COIN_COST) return;
      persistProfile({ ...profile, coins: profile.coins - SEASON_CRATE_COIN_COST });
    } else {
      if (profile.gems < SEASON_CRATE_GEM_COST) return;
      persistProfile({ ...profile, gems: profile.gems - SEASON_CRATE_GEM_COST });
    }
    const rolled = rollSeasonalCrate(claimedCount < MAX_EXCLUSIVE_COPIES);
    await performCrateAnimation(rolled, 'season_crate');
  };

  const handleOpenThursdayCrate = async () => {
    if (crateSpinning || !isThursdayToday()) return;
    const key = getThursdayKey();
    if (profile.lastThursdayKey === key) return;
    persistProfile({ ...profile, lastThursdayKey: key });
    const rolled = rollThursdayCrate();
    await performCrateAnimation(rolled, 'thursday_free');
  };

  const handleClaimFirstEventWeapon = async () => {
    if (claimingEventRef.current) return;
    if (profileRef.current.exclusiveSerial > 0) return;
    if (claimedCountRef.current >= MAX_EXCLUSIVE_COPIES) {
      showToast('All 1,000 Exclusive copies have been claimed!');
      return;
    }

    claimingEventRef.current = true;
    setClaimingEvent(true);
    try {
      const wp = WEAPON_MAP.sovereign_zero;
      const { serialNumber } = await grantWeapon(wp, 'first_event_1000');
      if (serialNumber <= 0) {
        showToast('All numbered copies are claimed!');
        return;
      }
      persistProfile({
        ...profileRef.current,
        exclusiveSerial: serialNumber,
        equippedWeaponId: wp.id,
      });
      soundEngine.playRarityReveal('exclusive');
      setRevealState({ weapon: wp, serialNumber, isFirstEventClaim: true });
    } catch (err) {
      console.error('Claim exclusive failed:', err);
      const latest = await fetchEventCounter().catch(() => claimedCountRef.current);
      if (latest > 0) setClaimedCount(latest);
      showToast('Busy claiming slot — please tap again.');
    } finally {
      claimingEventRef.current = false;
      setClaimingEvent(false);
    }
  };

  const handleClaimSeasonStage = async (stageNum: number) => {
    const globalMax = getGlobalUnlockedStage(CURRENT_SEASON);
    if (stageNum > globalMax) {
      showToast('You cannot skip ahead of the daily global tier.');
      return;
    }
    if (stageNum !== profile.seasonStageClaimed + 1) return;
    if (profile.coins < STAGE_CATCHUP_COIN_COST) return;

    const reward = CURRENT_SEASON.stages.find((s) => s.stage === stageNum);
    if (!reward) return;

    let next: PlayerProfile = {
      ...profile,
      coins: profile.coins - STAGE_CATCHUP_COIN_COST,
      seasonStageClaimed: stageNum,
    };
    if (reward.type === 'coins') next.coins += reward.amount;
    if (reward.type === 'gems') next.gems += reward.amount;
    if (reward.type === 'upgrade_point') next.upgradePoints += reward.amount;
    if (reward.type === 'xp') next = addXpToProfile(next, reward.amount);

    persistProfile(next);
    soundEngine.playCoin();

    if (reward.type === 'season_weapon' && reward.weaponId) {
      const wp = WEAPON_MAP[reward.weaponId];
      if (wp) {
        const { serialNumber } = await grantWeapon(wp, 'season_pass');
        soundEngine.playRarityReveal(wp.rarity);
        setRevealState({ weapon: wp, serialNumber });
      }
    } else {
      showToast(`Unlocked Tier ${stageNum}: ${reward.labelAr}`);
    }
  };

  const handleInstantFinishSeason = async () => {
    if (profile.gems < SEASON_PASS_FULL_GEM_COST) return;
    const lastStage = CURRENT_SEASON.stages.length;
    if (profile.seasonStageClaimed >= lastStage) return;

    let next: PlayerProfile = {
      ...profile,
      gems: profile.gems - SEASON_PASS_FULL_GEM_COST,
      seasonStageClaimed: lastStage,
      coins: profile.coins + 450,
      upgradePoints: profile.upgradePoints + 3,
    };
    next = addXpToProfile(next, 500);
    persistProfile(next);

    const wp = WEAPON_MAP[CURRENT_SEASON.specialWeaponId];
    if (wp) {
      const { serialNumber } = await grantWeapon(wp, 'season_pass_instant');
      soundEngine.playRarityReveal(wp.rarity);
      setRevealState({ weapon: wp, serialNumber });
    }
  };

  const handleRefreshPlayers = useCallback(() => {
    fetchLeaderboardPlayers().then(setLivePlayers);
  }, []);

  const handleSendRealTradeOffer = async (
    targetId: string,
    offeredItemId: string,
    offeredWeaponId: string,
    requestedWeaponId: string,
  ) => {
    if (profile.isGuest) {
      showToast('Sign in with Google to send live trades to other players.');
      return;
    }
    await createCloudTradeOffer({
      creatorId: profile.userId,
      creatorName: profile.displayName,
      targetId,
      offeredItemId,
      offeredWeaponId,
      requestedWeaponId,
    });
    showToast('Trade offer sent!');
  };

  const handleRespondTrade = async (
    trade: TradeOffer,
    action: 'accepted' | 'declined' | 'cancelled',
  ) => {
    if (profile.isGuest) return;
    if (action === 'accepted') {
      const giveItem = inventoryRef.current.find(
        (i) => i.weaponId === trade.requestedWeaponId && i.serialNumber === 0,
      );
      if (!giveItem) {
        showToast('You do not own the requested weapon for this trade.');
        return;
      }
      const receiveWp = WEAPON_MAP[trade.offeredWeaponId];
      if (!receiveWp) return;

      await updateCloudTradeStatus(trade.id, 'accepted');
      await deleteCloudInventoryItem(profile.userId, giveItem.id);
      const newItem: InventoryItem = {
        id: `trd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        ownerId: profile.userId,
        weaponId: receiveWp.id,
        rarity: receiveWp.rarity,
        serialNumber: 0,
        acquiredFrom: 'player_trade',
        createdAt: Date.now(),
      };
      await addCloudInventoryItem(newItem);
      const nextInv = [newItem, ...inventoryRef.current.filter((i) => i.id !== giveItem.id)];
      const nextEquip =
        profile.equippedWeaponId === giveItem.weaponId ? receiveWp.id : profile.equippedWeaponId;
      persistProfile({ ...profile, equippedWeaponId: nextEquip }, nextInv);
      soundEngine.playRarityReveal(receiveWp.rarity);
      showToast(`Trade complete! Received ${receiveWp.nameEn}.`);
      return;
    }

    await updateCloudTradeStatus(trade.id, action);
    showToast(action === 'cancelled' ? 'Trade offer cancelled.' : 'Trade offer declined.');
  };

  const toggleMute = () => {
    soundEngine.muted = !soundEngine.muted;
    if (soundEngine.muted) soundEngine.setRainIntensity(0);
    setMuted(soundEngine.muted);
  };

  const thursdayClaimed = profile.lastThursdayKey === getThursdayKey();
  const xpForNext = getXpForNextLevel(profile.level);
  const xpPct = Math.min(100, (profile.xp / xpForNext) * 100);
  const activeModeMeta = MODE_META[activeMode];

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0B0F17] text-slate-100">
      {/* Isolated full-viewport 3D WebGL canvas */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Landscape-Only Rotate Prompt (only shown on narrow portrait phone screens) */}
      <div className="portrait-lock-overlay fixed inset-0 z-[100] bg-[#070b12]/97 flex-col items-center justify-center p-8 text-center">
        <div className="w-16 h-16 clip-bs-sm bg-amber-400/15 border border-amber-400/60 flex items-center justify-center mb-5">
          <Smartphone className="w-8 h-8 text-amber-300 animate-rotate-hint" />
        </div>
        <h2 className="font-display text-2xl font-bold uppercase tracking-wider text-white mb-2">
          Rotate Device to Landscape
        </h2>
        <p className="text-sm text-slate-300 max-w-xs">
          RIFTWILD is built for immersive horizontal widescreen gameplay.
        </p>
      </div>

      {/* GLOBAL LIVE EXCLUSIVE ANNOUNCEMENT BANNER */}
      {activeBanner && (
        <div className="fixed top-3 left-1/2 z-50 w-[min(680px,94vw)] -translate-x-1/2 border border-amber-200/70 bg-[linear-gradient(110deg,rgba(19,15,9,.98),rgba(49,35,14,.96),rgba(12,15,22,.98))] px-4 py-3 shadow-[0_12px_48px_rgba(0,0,0,.55),0_0_34px_rgba(245,208,118,.18)] animate-broadcast pointer-events-none overflow-hidden">
          <div className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-amber-100 via-amber-400 to-amber-800" />
          <div className="relative flex items-center justify-center gap-3 text-center">
            <div className="w-9 h-9 shrink-0 rounded-full border border-amber-200/60 bg-amber-200/10 flex items-center justify-center shadow-[0_0_20px_rgba(245,208,118,.2)]">
              <Award className="w-5 h-5 text-amber-200" />
            </div>
            <div className="min-w-0">
              <div className="text-[8px] sm:text-[9px] font-black uppercase tracking-[.42em] text-amber-100/65">Global server announcement</div>
              <div className="text-[11px] sm:text-sm text-amber-50 font-semibold leading-snug">
                <strong className="text-white">{activeBanner.playerName}</strong> has claimed{' '}
                <strong className="text-amber-200">{activeBanner.weaponName}</strong>
                {activeBanner.serialNumber > 0 ? (
                  <span className="font-mono-num text-amber-100 ml-1.5">
                    {formatSerial(activeBanner.serialNumber)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TITLE SCREEN (Horizontal Landscape LTR) */}
      {screen === 'TITLE' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 bg-gradient-to-r from-[#060910]/94 via-[#060910]/55 to-transparent">
          <div className="flex items-center justify-between gap-2">
            <div className="clip-bs-sm bg-[#0b101b]/92 border border-amber-400/50 px-3.5 py-1.5 flex items-center gap-2 text-xs">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-live-dot" />
              <span className="font-mono-num text-amber-200 font-bold tracking-wider uppercase">
                {CURRENT_SEASON.nameAr} · {Math.max(0, MAX_EXCLUSIVE_COPIES - claimedCount)} / 1000
              </span>
            </div>
            <button
              onClick={toggleMute}
              className="clip-bs-sm w-10 h-10 bg-[#0b101b]/90 border border-slate-600/80 flex items-center justify-center text-slate-200 hover:border-amber-400 cursor-pointer"
              aria-label="Audio"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="max-w-xl my-auto text-left">
            <svg viewBox="0 0 460 88" className="rift-brand-mark w-[340px] sm:w-[460px] mb-2 overflow-visible" aria-label="RIFTWILD">
              <polygon points="0,78 240,78 230,83 0,83" fill="#F5B82E" opacity="0.95" />
              <text
                x="0"
                y="50"
                textAnchor="start"
                fill="#FFFFFF"
                fontFamily="Chakra Petch, Inter, sans-serif"
                fontWeight="700"
                fontSize="54"
                letterSpacing="2"
              >
                RIFTWILD
              </text>
              <text
                x="2"
                y="72"
                textAnchor="start"
                fill="#F5B82E"
                fontFamily="JetBrains Mono, monospace"
                fontWeight="700"
                fontSize="11"
                letterSpacing="2.8"
              >
                ENTER THE RIFT · SURVIVE THE BEASTS
              </text>
            </svg>

            <p className="text-sm text-slate-200/90 leading-relaxed max-w-md mb-5 text-shadow-tactical">
              Enter a fractured world overrun by distinct creatures. Defend the <strong>City Plaza</strong> with your squad or face the wild alone in the <strong>Pine Forest</strong>.
            </p>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  soundEngine.unlock();
                  handleStartMode('SQUAD_CITY');
                }}
                className="clip-bs-cta bg-cta-amber inline-flex items-center gap-2 px-8 py-3 text-stone-950 font-display font-bold text-base uppercase tracking-wider transition-transform active:scale-95 cursor-pointer shadow-lg"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Now
              </button>

              <button
                onClick={() => {
                  soundEngine.unlock();
                  setScreen('LOBBY');
                  engineRef.current?.setScreen('LOBBY');
                }}
                className="clip-bs-cta inline-flex items-center gap-2 px-7 py-3 bg-[#0f1728]/95 hover:bg-slate-800 border border-slate-500/80 text-white font-display font-bold text-base uppercase tracking-wider cursor-pointer"
              >
                Enter Lobby
              </button>

              {authReady && profile.isGuest && (
                <button
                  onClick={handleGoogleSignIn}
                  disabled={authLoading}
                  className="clip-bs-sm inline-flex items-center gap-2 px-4 py-3 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 font-bold text-xs cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  {authLoading ? 'Signing in...' : 'Google Sync'}
                </button>
              )}
            </div>
          </div>

          <div className="text-[11px] text-slate-300/85 font-semibold tracking-wider uppercase">
            WASD Move · Shift Sprint · Space Jump · E Dash · Click / F Fire · R Reload · C Camera
          </div>
        </div>
      )}

      {/* WALKABLE 3D SOCIAL LOBBY HUD (Center 3D plaza & 3 portals completely open!) */}
      {screen === 'LOBBY' && (() => {
        const pendingIncomingCount = trades.filter(
          (t) => t.status === 'pending' && t.targetId === profile.userId,
        ).length;
        const nowMs = Date.now();
        const activePlazaPlayers = lobbyPresence.filter(
          (p) => p.userId !== profile.userId && nowMs - p.updatedAt < 120_000,
        );
        const mergedTradePlayers: LeaderboardEntry[] = (() => {
          const map = new Map<string, LeaderboardEntry>();
          for (const p of livePlayers) map.set(p.userId, p);
          for (const p of activePlazaPlayers) {
            map.set(p.userId, {
              userId: p.userId,
              displayName: p.displayName,
              level: p.level,
              bestWave: map.get(p.userId)?.bestWave ?? 0,
              equippedWeaponId: p.equippedWeaponId,
              exclusiveSerial: p.exclusiveSerial,
            });
          }
          return Array.from(map.values());
        })();
        const otherRealPlayersCount = mergedTradePlayers.filter(
          (p) => p.userId !== profile.userId,
        ).length;
        const thursdayReady = isThursdayToday() && !thursdayClaimed;
        const claimableMissionsCount = countClaimableDailyMissions(dailyMissions);
        const remainingCopies = Math.max(0, MAX_EXCLUSIVE_COPIES - claimedCount);
        const nearPortalMeta = lobbyStatus.nearPortal ? MODE_META[lobbyStatus.nearPortal] : null;
        const nearPortalLocked = lobbyStatus.nearPortal === 'EVENT_BOSS' && SEASON_EVENT_LOCKED;
        const resetCountdownLabel = getTimeUntilNextThursdayLabel(clockNow);
        const packTitles = ['LIMITED PACK', 'FREE CRATE', 'DROP #1000', 'UPGRADES'];

        return (
          <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5 select-none">
            {/* TOP PERIMETER ROW */}
            <div className="flex items-start justify-between gap-2">
              {/* Top-Left: Profile Card + Hexagonal Chat Icon Button */}
              <div className="pointer-events-auto relative flex items-center gap-2.5 sm:gap-3">
                {/* Profile Card */}
                <button
                  type="button"
                  onClick={() => setActiveTab('inventory')}
                  className="relative flex items-center gap-2.5 sm:gap-3 rounded-xl bg-lobby-indigo border-[2px] border-[#38bdf8]/85 shadow-[0_0_22px_rgba(56,189,248,0.32),inset_0_0_16px_rgba(37,99,235,0.22)] pl-1.5 pr-4 py-1.5 text-left cursor-pointer hover:border-sky-200 transition-colors"
                  aria-label="Open Vault Profile"
                >
                  {/* Circular Avatar with Glowing Ring + Mini Crown */}
                  <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 -my-1">
                    <div className="w-full h-full rounded-full p-[2.5px] bg-[linear-gradient(135deg,#38bdf8,#a855f7,#ec4899)] shadow-[0_0_16px_rgba(168,85,247,0.6)]">
                      <div className="w-full h-full rounded-full overflow-hidden bg-[#0b1026] border border-[#0f172a]">
                        <LobbyAvatarPortrait className="w-full h-full" />
                      </div>
                    </div>
                    <MiniCrownBadge className="absolute -top-2.5 -left-1.5 w-7 h-5 -rotate-[18deg] drop-shadow-[0_2px_6px_rgba(251,191,36,0.75)]" />
                  </div>

                  {/* Level & Golden XP Progress */}
                  <div className="min-w-[108px] sm:min-w-[132px]">
                    <div className="font-display font-extrabold text-base sm:text-lg leading-none text-white tracking-wide text-shadow-tactical">
                      Lv. {profile.level}
                    </div>
                    <div className="relative mt-1.5 h-2.5 w-full rounded-full bg-[#090d1f] border border-slate-500/70 overflow-hidden shadow-inner">
                      <div
                        className="h-full origin-left bg-[linear-gradient(90deg,#f59e0b_0%,#fde047_65%,#fef08a_100%)] shadow-[0_0_10px_rgba(251,191,36,0.75)]"
                        style={{ transform: `scaleX(${Math.max(0.04, xpPct / 100)})` }}
                      />
                    </div>
                    <div className="mt-1 font-mono-num text-[10px] sm:text-[11px] font-bold text-slate-200 leading-none text-shadow-tactical">
                      {profile.xp.toLocaleString()} / {xpForNext.toLocaleString()} XP
                    </div>
                  </div>
                </button>

                {/* Hexagonal Chat Icon Button */}
                <button
                  type="button"
                  onClick={() => setChatOpen((v) => !v)}
                  aria-label="Toggle Server Chat"
                  className={`relative w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                    chatOpen ? 'scale-105' : ''
                  }`}
                >
                  <span
                    className={`absolute inset-0 clip-hex-chat ${
                      chatOpen
                        ? 'bg-[#38bdf8] shadow-[0_0_20px_rgba(56,189,248,0.85)]'
                        : 'bg-[#38bdf8]/90 shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                    }`}
                  />
                  <span className="absolute inset-[2.5px] clip-hex-chat bg-[linear-gradient(160deg,#162a57,#091229)]" />
                  <svg viewBox="0 0 36 32" className="relative w-6 h-6 sm:w-7 sm:h-7" aria-hidden="true">
                    <path
                      d="M18 3C9.7 3 3 8.4 3 15c0 3 1.4 5.7 3.7 7.8L5.4 29l6.3-2.9c2 .6 4.1.9 6.3.9 8.3 0 15-5.4 15-12S26.3 3 18 3z"
                      fill="#ffffff"
                    />
                    <circle cx="11.5" cy="15" r="2.2" fill="#0f172a" />
                    <circle cx="18" cy="15" r="2.2" fill="#0f172a" />
                    <circle cx="24.5" cy="15" r="2.2" fill="#0f172a" />
                  </svg>
                  {unreadChat > 0 && !chatOpen && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 border border-white text-[10px] font-mono-num font-black text-white flex items-center justify-center shadow-lg">
                      {unreadChat > 9 ? '9+' : unreadChat}
                    </span>
                  )}
                </button>

                {/* Controlled Server Chat Popover (anchored cleanly under chat icon) */}
                {chatOpen && (
                  <div className="absolute top-[60px] sm:top-[68px] left-0 z-40">
                    <LobbyChatBox
                      messages={lobbyChat}
                      currentUserId={profile.userId}
                      isGuest={profile.isGuest}
                      onSendMessage={handleSendLobbyChat}
                      onGoogleSignIn={handleGoogleSignIn}
                      onInputFocusChange={(focused) =>
                        engineRef.current?.setInputBlocked(focused || Boolean(activeTab))
                      }
                      open={chatOpen}
                      onOpenChange={setChatOpen}
                      hideToggleButton
                    />
                  </div>
                )}
              </div>

              {/* Top-Right: Coins, Gems, Online Players, Settings Gear */}
              <div className="pointer-events-auto relative flex items-center gap-1.5 sm:gap-2.5">
                {/* Coins Pill */}
                <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-lobby-indigo border border-amber-400/60 shadow-[0_0_16px_rgba(245,158,11,0.22)] pl-1.5 pr-1.5 py-1">
                  <CoinStarIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.65)]" />
                  <span className="font-mono-num font-extrabold text-sm sm:text-base text-amber-300 px-0.5 min-w-[30px] text-center">
                    {profile.coins.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('market')}
                    aria-label="Open Market for Coins"
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#090d1f] border border-slate-400/70 hover:border-amber-300 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                </div>

                {/* Gems Pill */}
                <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-lobby-indigo border border-[#38bdf8]/65 shadow-[0_0_16px_rgba(56,189,248,0.24)] pl-1.5 pr-1.5 py-1">
                  <GemDiamondIcon className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 drop-shadow-[0_0_8px_rgba(56,189,248,0.7)]" />
                  <span className="font-mono-num font-extrabold text-sm sm:text-base text-cyan-200 px-0.5 min-w-[24px] text-center">
                    {profile.gems.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('market')}
                    aria-label="Open Market for Gems"
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#090d1f] border border-slate-400/70 hover:border-cyan-300 text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  </button>
                </div>

                {/* Live Online Players Badge */}
                <button
                  type="button"
                  onClick={() => setActiveTab('trade')}
                  className="flex items-center gap-1.5 rounded-xl bg-lobby-indigo border border-slate-400/60 hover:border-emerald-300 px-2.5 sm:px-3 py-1.5 sm:py-2 text-white shadow-lg cursor-pointer transition-colors"
                  title="Live Players in Plaza"
                >
                  <Users className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                  <span className="font-mono-num font-extrabold text-sm sm:text-base leading-none">
                    {activePlazaPlayers.length + 1}
                  </span>
                </button>

                {/* Settings Gear Button */}
                <button
                  type="button"
                  onClick={() => setSettingsOpen((v) => !v)}
                  aria-label="Settings"
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-lobby-indigo border-[1.5px] flex items-center justify-center text-white shadow-lg cursor-pointer transition-colors ${
                    settingsOpen
                      ? 'border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.5)]'
                      : 'border-slate-400/65 hover:border-sky-300'
                  }`}
                >
                  <Settings className={`w-5 h-5 ${settingsOpen ? 'text-sky-200' : 'text-white'}`} />
                </button>

                {/* Settings Popover */}
                {settingsOpen && (
                  <div className="absolute top-[48px] sm:top-[52px] right-0 z-40 w-48 rounded-xl bg-[#0c142c] border border-sky-400/60 shadow-[0_14px_36px_rgba(0,0,0,0.75)] p-2 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="flex items-center gap-2.5 rounded-lg bg-slate-800/70 hover:bg-slate-700/80 border border-slate-600/60 px-3 py-2 text-xs font-bold text-slate-100 cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-sky-300" />}
                      <span>{muted ? 'Unmute Audio' : 'Mute Audio'}</span>
                    </button>

                    {profile.isGuest ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          handleGoogleSignIn();
                        }}
                        disabled={authLoading}
                        className="flex items-center gap-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/60 px-3 py-2 text-xs font-bold text-sky-200 cursor-pointer disabled:opacity-50"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>{authLoading ? 'Signing in...' : 'Google Sign In'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSettingsOpen(false);
                          handleSignOut();
                        }}
                        className="flex items-center gap-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/50 px-3 py-2 text-xs font-bold text-rose-200 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        setScreen('TITLE');
                        engineRef.current?.setScreen('TITLE');
                      }}
                      className="flex items-center gap-2.5 rounded-lg bg-slate-800/70 hover:bg-slate-700/80 border border-slate-600/60 px-3 py-2 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 text-amber-300" />
                      <span>Title Screen</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* MIDDLE FLANKS (Exact 4 Left Rail Buttons | Open 3D Castle & 3 Portals | 2 Cosmic Right Cards) */}
            <div className="flex-1 flex items-center justify-between gap-2 my-1 min-h-0">
              {/* Left Vertical Rail: Exact 4 Buttons (TRADING, MARKET, MISSIONS, VAULT) */}
              <nav
                aria-label="Lobby Menu"
                className="pointer-events-auto flex flex-col gap-2 w-[148px] sm:w-[196px]"
              >
                {/* 1. TRADING */}
                <button
                  type="button"
                  onClick={() => setActiveTab('trade')}
                  className={`group relative flex items-center gap-2.5 sm:gap-3 rounded-xl bg-[linear-gradient(120deg,rgba(12,34,62,0.95),rgba(9,19,40,0.95))] border-[2px] px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-left cursor-pointer transition-transform hover:translate-x-1 shadow-[0_0_18px_rgba(56,189,248,0.28)] ${
                    activeTab === 'trade'
                      ? 'border-sky-200'
                      : 'border-[#38bdf8]/90 hover:border-sky-200'
                  }`}
                >
                  <TradingArrowsIcon className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 drop-shadow-[0_0_8px_rgba(16,185,129,0.65)]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-extrabold text-sm sm:text-base uppercase tracking-wider text-white leading-tight">
                      TRADING
                    </div>
                  </div>
                  {pendingIncomingCount > 0 && (
                    <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-500 border border-white/80 font-mono-num text-[11px] font-black text-white flex items-center justify-center shrink-0">
                      {pendingIncomingCount}
                    </span>
                  )}
                </button>

                {/* 2. MARKET */}
                <button
                  type="button"
                  onClick={() => setActiveTab('market')}
                  className={`group relative flex items-center gap-2.5 sm:gap-3 rounded-xl bg-[linear-gradient(120deg,rgba(36,24,14,0.95),rgba(13,17,34,0.95))] border-[2px] px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-left cursor-pointer transition-transform hover:translate-x-1 shadow-[0_0_18px_rgba(245,158,11,0.3)] ${
                    activeTab === 'market'
                      ? 'border-amber-200'
                      : 'border-amber-400/90 hover:border-amber-200'
                  }`}
                >
                  <MarketBagIcon className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-extrabold text-sm sm:text-base uppercase tracking-wider text-white leading-tight">
                      MARKET
                    </div>
                    <div className="text-[9px] sm:text-[11px] font-semibold text-amber-200/85 truncate leading-tight">
                      Upgrades · 50
                    </div>
                  </div>
                  {profile.upgradePoints > 0 && (
                    <span className="min-w-[24px] h-6 px-1.5 rounded-md bg-[linear-gradient(180deg,#fde047,#f59e0b)] border border-amber-100 font-mono-num text-xs font-black text-stone-950 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(251,191,36,0.65)]">
                      +{profile.upgradePoints}
                    </span>
                  )}
                </button>

                {/* 3. MISSIONS */}
                <button
                  type="button"
                  onClick={() => setActiveTab('missions')}
                  className={`group relative flex items-center gap-2.5 sm:gap-3 rounded-xl bg-[linear-gradient(120deg,rgba(32,24,18,0.95),rgba(13,17,34,0.95))] border-[2px] px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-left cursor-pointer transition-transform hover:translate-x-1 shadow-[0_0_16px_rgba(245,158,11,0.24)] ${
                    activeTab === 'missions'
                      ? 'border-amber-200'
                      : 'border-amber-400/80 hover:border-amber-200'
                  }`}
                >
                  <MissionsScrollIcon className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-extrabold text-sm sm:text-base uppercase tracking-wider text-white leading-tight">
                      MISSIONS
                    </div>
                  </div>
                  {claimableMissionsCount > 0 && (
                    <span className="w-6 h-6 rounded-full bg-[radial-gradient(circle_at_35%_30%,#f87171,#dc2626)] border border-white/80 font-display text-sm font-black text-white flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(239,68,68,0.8)]">
                      !
                    </span>
                  )}
                </button>

                {/* 4. VAULT */}
                <button
                  type="button"
                  onClick={() => setActiveTab('inventory')}
                  className={`group relative flex items-center gap-2.5 sm:gap-3 rounded-xl bg-[linear-gradient(120deg,rgba(32,24,18,0.95),rgba(13,17,34,0.95))] border-[2px] px-2.5 sm:px-3.5 py-2 sm:py-2.5 text-left cursor-pointer transition-transform hover:translate-x-1 shadow-[0_0_16px_rgba(245,158,11,0.24)] ${
                    activeTab === 'inventory'
                      ? 'border-amber-200'
                      : 'border-amber-400/80 hover:border-amber-200'
                  }`}
                >
                  <VaultShieldIcon className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
                  <div className="min-w-0 flex-1">
                    <div className="font-display font-extrabold text-sm sm:text-base uppercase tracking-wider text-white leading-tight">
                      VAULT
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-amber-300 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </nav>

              {/* Center Top Floating Toast (keeps center castle & moon unobstructed!) */}
              <div className="flex flex-col items-center justify-start self-start pt-0.5">
                {!activeTab && statusMessage && (
                  <div className="rounded-xl bg-[#0b1228]/96 border border-amber-400/80 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-[0_8px_28px_rgba(0,0,0,0.65)] text-center">
                    {statusMessage}
                  </div>
                )}
              </div>

              {/* Right Flank: Exact 2 Cosmic Purple-Gold Cards */}
              <div className="pointer-events-auto flex flex-col gap-2.5 w-[166px] sm:w-[216px]">
                {/* TOP CARD: SEASON PASS / DROP #1000 */}
                <div className="relative rounded-2xl bg-lobby-cosmic border-[2px] border-amber-400/85 shadow-[0_0_24px_rgba(168,85,247,0.42),inset_0_0_20px_rgba(192,132,252,0.22)] px-2.5 sm:px-3 pt-2 pb-2.5 overflow-hidden">
                  {/* Top Header */}
                  <div className="flex items-center justify-center gap-1.5">
                    {passSlide === 0 ? (
                      <>
                        <Trophy className="w-5 h-5 text-cyan-300 shrink-0 drop-shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                        <div className="text-left leading-tight">
                          <div className="font-display font-black text-xs sm:text-sm uppercase tracking-wide text-white">
                            SEASON PASS
                          </div>
                          <div className="text-[10px] font-mono-num text-purple-200/90 font-semibold">
                            Tier {profile.seasonStageClaimed}/{CURRENT_SEASON.stages.length}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <Award className="w-5 h-5 text-amber-300 shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.85)]" />
                        <div className="text-left leading-tight">
                          <div className="font-display font-black text-xs sm:text-sm uppercase tracking-wide text-amber-200">
                            DROP #1000
                          </div>
                          <div className="text-[10px] font-mono-num text-purple-200/90 font-semibold">
                            {remainingCopies} left
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Carousel Middle */}
                  <div className="relative flex items-center justify-center my-1 h-[60px] sm:h-[74px]">
                    <button
                      type="button"
                      onClick={() => setPassSlide((s) => (s === 0 ? 1 : 0))}
                      aria-label="Previous pass highlight"
                      className="absolute left-0 z-10 w-6 h-8 flex items-center justify-center text-white/85 hover:text-amber-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5 stroke-[3]" />
                    </button>

                    {passSlide === 0 ? (
                      <SeasonCrownArt className="w-[104px] sm:w-[126px] h-full drop-shadow-[0_4px_14px_rgba(232,121,249,0.55)]" />
                    ) : (
                      <div className="w-[106px] sm:w-[126px] h-full flex items-center justify-center px-1">
                        <WeaponArtwork
                          weapon={WEAPON_MAP.sovereign_zero}
                          serialNumber={profile.exclusiveSerial || claimedCount + 1}
                          showSerialBadge={false}
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setPassSlide((s) => (s === 0 ? 1 : 0))}
                      aria-label="Next pass highlight"
                      className="absolute right-0 z-10 w-6 h-8 flex items-center justify-center text-white/85 hover:text-amber-200 cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5 stroke-[3]" />
                    </button>
                  </div>

                  {/* Golden Beveled Action Button */}
                  <button
                    type="button"
                    onClick={() => setActiveTab(passSlide === 0 ? 'season' : 'crates')}
                    className="clip-lobby-btn w-full py-1.5 sm:py-2 bg-[linear-gradient(180deg,#fef08a_0%,#fbbf24_48%,#d97706_100%)] hover:brightness-110 text-stone-950 font-display font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-0.5 shadow-[0_0_16px_rgba(251,191,36,0.55)] cursor-pointer active:scale-95 transition-transform"
                  >
                    <span>
                      {passSlide === 0
                        ? 'UPGRADE'
                        : profile.exclusiveSerial > 0
                          ? `OWNED ${formatSerial(profile.exclusiveSerial)}`
                          : 'CLAIM'}
                    </span>
                    <ChevronsRight className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>

                {/* BOTTOM CARD: LIMITED PACK (4-slide carousel with live Thursday reset countdown) */}
                <div className="relative rounded-2xl bg-lobby-cosmic border-[2px] border-amber-400/80 shadow-[0_0_24px_rgba(147,51,234,0.4),inset_0_0_18px_rgba(192,132,252,0.2)] px-2.5 sm:px-3 pt-2 pb-2 overflow-hidden">
                  {/* Header Row: Title + Live Countdown */}
                  <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] font-bold">
                    <span className="flex items-center gap-1 font-display uppercase tracking-wide text-amber-200 truncate">
                      <MiniCrownBadge className="w-4 h-3.5 shrink-0" />
                      {packTitles[packSlide]}
                    </span>
                    <span className="flex items-center gap-0.5 font-mono-num text-white/95 shrink-0">
                      <Clock className="w-3 h-3 text-amber-200" />
                      {resetCountdownLabel}
                    </span>
                  </div>

                  {/* Carousel Middle */}
                  <div className="relative flex items-center justify-center my-1 h-[66px] sm:h-[82px]">
                    <button
                      type="button"
                      onClick={() => setPackSlide((s) => (s + 3) % 4)}
                      aria-label="Previous pack"
                      className="absolute left-0 z-10 w-6 h-8 flex items-center justify-center text-white/85 hover:text-amber-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-5 h-5 stroke-[3]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab(packSlide === 3 ? 'market' : 'crates')}
                      className="w-[106px] sm:w-[132px] h-full flex flex-col items-center justify-center cursor-pointer transition-transform hover:scale-105"
                      aria-label={packTitles[packSlide]}
                    >
                      {packSlide === 0 && (
                        <LimitedChestArt className="w-full h-full drop-shadow-[0_4px_14px_rgba(192,132,252,0.55)]" />
                      )}
                      {packSlide === 1 && (
                        <div className="relative w-full h-full flex flex-col items-center justify-center">
                          <LimitedChestArt className="w-full h-[90%]" />
                          <span
                            className={`absolute bottom-0 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                              thursdayReady
                                ? 'bg-emerald-500 text-stone-950 border-emerald-200'
                                : 'bg-[#120b2a] text-purple-200 border-purple-400/60'
                            }`}
                          >
                            {thursdayReady ? 'Claim Free!' : 'Thursday Free'}
                          </span>
                        </div>
                      )}
                      {packSlide === 2 && (
                        <div className="w-full h-full flex flex-col items-center justify-center">
                          <div className="w-full h-[80%]">
                            <WeaponArtwork
                              weapon={WEAPON_MAP.sovereign_zero}
                              serialNumber={profile.exclusiveSerial || claimedCount + 1}
                              showSerialBadge={false}
                            />
                          </div>
                          <span className="text-[9px] font-mono-num font-bold text-amber-200 leading-none">
                            {remainingCopies} / {MAX_EXCLUSIVE_COPIES}
                          </span>
                        </div>
                      )}
                      {packSlide === 3 && (
                        <div className="flex flex-col items-center justify-center gap-0.5">
                          <MarketBagIcon className="w-10 h-10 sm:w-11 sm:h-11" />
                          <span className="text-[10px] font-bold text-amber-200 whitespace-nowrap">
                            +1 Pt · 50 Coins
                          </span>
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPackSlide((s) => (s + 1) % 4)}
                      aria-label="Next pack"
                      className="absolute right-0 z-10 w-6 h-8 flex items-center justify-center text-white/85 hover:text-amber-200 cursor-pointer"
                    >
                      <ChevronRight className="w-5 h-5 stroke-[3]" />
                    </button>
                  </div>

                  {/* 4 Pagination Dots */}
                  <div className="flex items-center justify-center gap-1.5 pt-0.5">
                    {[0, 1, 2, 3].map((dotIdx) => (
                      <button
                        key={dotIdx}
                        type="button"
                        onClick={() => setPackSlide(dotIdx)}
                        aria-label={`Pack slide ${dotIdx + 1}`}
                        className={`rounded-full transition-all cursor-pointer ${
                          packSlide === dotIdx
                            ? 'w-2.5 h-2.5 bg-cyan-200 shadow-[0_0_8px_rgba(56,189,248,0.9)]'
                            : 'w-2 h-2 bg-purple-300/40 hover:bg-purple-200/70'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* BOTTOM ROW: Glowing Blue Joystick | Contextual Portal/Trade Button Only | Glowing Blue JUMP */}
            <div className="flex items-end justify-between gap-2 pb-0.5">
              {/* Bottom-Left: Electric-Blue Ring Analog Joystick */}
              <div className="flex items-end">
                <LobbyTouchPad onMove={(x, y) => engineRef.current?.setTouchMove(x, y)} />
              </div>

              {/* Bottom-Center: Keep completely open unless near a portal or player */}
              <div className="flex flex-col items-center justify-end pb-1">
                {nearPortalMeta && !activeTab && (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.triggerLobbyPortalEnter()}
                    className={`pointer-events-auto clip-bs-cta relative overflow-hidden px-6 py-2 font-display font-bold uppercase text-xs sm:text-sm tracking-wider flex items-center gap-2 shadow-2xl cursor-pointer transition-transform active:scale-95 ${
                      nearPortalLocked
                        ? 'bg-[#1a1814] border border-amber-500/70 text-amber-300'
                        : 'text-stone-950'
                    }`}
                    style={!nearPortalLocked ? { backgroundColor: nearPortalMeta.accentHex } : undefined}
                  >
                    {nearPortalLocked ? (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>Season Event · Locked</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" />
                        <span>[E] Enter {nearPortalMeta.titleAr}</span>
                      </>
                    )}
                    {!nearPortalLocked && lobbyStatus.portalCountdown > 0.02 && (
                      <span
                        className="absolute bottom-0 left-0 h-1 bg-white/90"
                        style={{ width: `${Math.round(lobbyStatus.portalCountdown * 100)}%` }}
                      />
                    )}
                  </button>
                )}

                {!nearPortalMeta && lobbyStatus.nearPlayer && !activeTab && (
                  <button
                    type="button"
                    onClick={() => {
                      setInitialTradePartnerId(lobbyStatus.nearPlayer!.userId);
                      setActiveTab('trade');
                    }}
                    className="pointer-events-auto clip-bs-cta px-5 py-2 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-display font-bold uppercase text-xs tracking-wider flex items-center gap-2 shadow-xl cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4" />
                    <span>[T] Trade with {lobbyStatus.nearPlayer.displayName}</span>
                  </button>
                )}
              </div>

              {/* Bottom-Right: Electric-Blue Circular JUMP Button */}
              <div className="flex items-end">
                <LobbyJumpButton onJump={() => engineRef.current?.triggerLobbyJump()} />
              </div>
            </div>

            {/* Lobby Drawer Modals */}
            {activeTab && (
              <LobbyModals
                tab={activeTab}
                onClose={() => setActiveTab(null)}
                profile={profile}
                inventory={inventory}
                claimedCount={claimedCount}
                livePlayers={mergedTradePlayers}
                trades={trades}
                initialTradePartnerId={initialTradePartnerId}
                thursdayClaimed={thursdayClaimed}
                onStartMode={handleStartMode}
                onEquipWeapon={handleEquipWeapon}
                onBuyUpgradePoint={handleBuyUpgradePoint}
                onSpendUpgradePoint={handleSpendUpgradePoint}
                onSimulateGemGrant={handleSimulateGemGrant}
                onOpenSeasonCrate={handleOpenSeasonCrate}
                onOpenThursdayCrate={handleOpenThursdayCrate}
                onClaimFirstEventWeapon={handleClaimFirstEventWeapon}
                onClaimSeasonStage={handleClaimSeasonStage}
                onInstantFinishSeason={handleInstantFinishSeason}
                onRefreshPlayers={handleRefreshPlayers}
                onGoogleSignIn={handleGoogleSignIn}
                onSendRealTradeOffer={handleSendRealTradeOffer}
                onRespondTrade={handleRespondTrade}
                crateSpinning={crateSpinning}
                claimingEvent={claimingEvent}
                crateRollWeapon={crateRollWeapon}
                statusMessage={statusMessage}
                dailyMissions={dailyMissions}
                onClaimDailyMission={handleClaimDailyMission}
                onClaimAllDailyBonus={handleClaimAllDailyBonus}
              />
            )}
          </div>
        );
      })()}

      {/* ACTIVE GAMEPLAY HUD */}
      {screen === 'PLAYING' && (
        <GameHud
          hud={hud}
          equippedWeaponId={profile.equippedWeaponId}
          mapLabel={activeModeMeta.mapLabel}
          cameraMode={cameraMode}
          onSetCameraMode={handleSetCameraMode}
          onCycleWeather={() => engineRef.current?.cycleWeather()}
          muted={muted}
          onToggleMute={toggleMute}
          onPause={() => {
            setScreen('PAUSED');
            engineRef.current?.setScreen('PAUSED');
          }}
          onReload={() => engineRef.current?.triggerReload()}
          onDash={() => engineRef.current?.triggerDash()}
          onJump={() => engineRef.current?.triggerJump()}
          onTouchMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onTouchFire={(f) => engineRef.current?.setTouchFire(f)}
        />
      )}

      {/* PAUSE MODAL */}
      {screen === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#05080f]/82">
          <div className="clip-bs relative w-full max-w-sm border border-slate-600/80 bg-tactical-carbon p-6 text-center animate-modal-pop shadow-2xl">
            <div className="absolute top-0 inset-x-0 h-1 bg-amber-400" />
            <h2 className="font-display text-2xl font-bold uppercase text-white mb-1">
              Paused
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              {activeModeMeta.titleAr} · {activeModeMeta.mapLabel}
            </p>
            <div className="mb-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Camera Mode (C to cycle)
              </div>
              <div className="clip-bs-sm grid grid-cols-3 bg-[#0b101b] border border-slate-700 overflow-hidden">
                {(
                  [
                    { id: 'first' as CameraMode, label: '1st Person' },
                    { id: 'second' as CameraMode, label: '2nd Person' },
                    { id: 'third' as CameraMode, label: '3rd Person' },
                  ]
                ).map((cam) => {
                  const active = cameraMode === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => handleSetCameraMode(cam.id)}
                      className={`relative py-2 text-[11px] font-display font-bold uppercase transition-colors cursor-pointer ${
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
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => {
                  setScreen('PLAYING');
                  engineRef.current?.setScreen('PLAYING');
                }}
                className="clip-bs-cta w-full py-2.5 bg-cta-amber text-stone-950 font-display font-bold uppercase text-sm cursor-pointer"
              >
                Resume Match
              </button>
              <button
                onClick={() => handleStartMode(activeMode)}
                className="clip-bs-sm w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-sm cursor-pointer"
              >
                Restart Match
              </button>
              <button
                onClick={() => {
                  setScreen('LOBBY');
                  engineRef.current?.setScreen('LOBBY');
                }}
                className="clip-bs-sm w-full py-2.5 bg-[#0b101b] hover:bg-slate-800 border border-slate-700 text-slate-300 text-sm cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER / VICTORY MODAL (Landscape wide compact) */}
      {(screen === 'GAME_OVER' || screen === 'VICTORY') && matchResult && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#05080f]/86">
          <div className="clip-bs relative w-full max-w-xl border border-slate-600/80 bg-tactical-carbon p-6 text-center animate-modal-pop shadow-2xl">
            <div
              className="absolute top-0 inset-x-0 h-1"
              style={{ backgroundColor: matchResult.victory ? '#f5b82e' : '#e11d48' }}
            />
            <div
              className="text-xs font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1.5"
              style={{ color: matchResult.victory ? '#f5d076' : '#f43f5e' }}
            >
              <Shield className="w-3.5 h-3.5" />
              {MODE_META[matchResult.mode].titleAr} · {MODE_META[matchResult.mode].mapLabel}
            </div>
            <h2 className="font-display text-3xl font-bold uppercase text-white mb-1.5">
              {matchResult.victory
                ? 'Victory!'
                : matchResult.becameInfected
                  ? 'Infected — Match Over'
                  : 'Match Over'}
            </h2>
            <p className="text-xs text-slate-400 mb-5">
              {matchResult.victory
                ? 'Great run! Rewards have been added directly to your profile.'
                : 'Jump back in or buy Upgrade Points in the Market for 50 Coins each.'}
            </p>

            <div className="grid grid-cols-4 gap-2.5 text-xs mb-5">
              <div className="clip-bs-sm bg-[#0b101b] border border-slate-700/80 p-3">
                <div className="text-slate-400 uppercase text-[10px]">Wave</div>
                <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                  {matchResult.waveReached}
                </div>
              </div>
              <div className="clip-bs-sm bg-[#0b101b] border border-slate-700/80 p-3">
                <div className="text-slate-400 uppercase text-[10px]">Kills</div>
                <div className="font-mono-num text-lg font-bold text-white mt-0.5">
                  {matchResult.kills}
                </div>
              </div>
              <div className="clip-bs-sm bg-[#0b101b] border border-slate-700/80 p-3">
                <div className="text-slate-400 uppercase text-[10px]">Coins</div>
                <div className="font-mono-num text-lg font-bold text-amber-300 mt-0.5">
                  +{matchResult.coinsEarned}
                </div>
              </div>
              <div className="clip-bs-sm bg-[#0b101b] border border-slate-700/80 p-3">
                <div className="text-slate-400 uppercase text-[10px]">XP</div>
                <div className="font-mono-num text-lg font-bold text-sky-300 mt-0.5">
                  +{matchResult.xpEarned}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                onClick={() => handleStartMode(matchResult.mode)}
                className="clip-bs-cta flex-1 inline-flex items-center justify-center gap-2 py-2.5 bg-cta-amber text-stone-950 font-display font-bold uppercase text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
              <button
                onClick={() => {
                  setScreen('LOBBY');
                  engineRef.current?.setScreen('LOBBY');
                }}
                className="clip-bs-sm flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold uppercase text-sm cursor-pointer"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXCLUSIVE / RARITY CELEBRATION REVEAL */}
      {revealState && (
        <ExclusiveRevealModal
          weapon={revealState.weapon}
          serialNumber={revealState.serialNumber}
          isFirstEventClaim={revealState.isFirstEventClaim}
          onEquipAndClose={() => {
            handleEquipWeapon(revealState.weapon.id);
            setRevealState(null);
          }}
          onClose={() => setRevealState(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GameApp />
    </ErrorBoundary>
  );
}


