import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CURRENT_SEASON, MAX_EXCLUSIVE_COPIES, WEAPON_MAP } from '../game/catalog';
import type {
  GlobalAnnouncement,
  InventoryItem,
  LeaderboardEntry,
  LobbyChatMessage,
  LobbyPresence,
  PlayerProfile,
  TradeOffer,
} from '../game/types';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_PROFILE_KEY = 'deadlock_zero_profile_v1';
const LOCAL_INV_KEY = 'deadlock_zero_inventory_v1';
const LOCAL_COUNTER_KEY = 'deadlock_zero_event_counter_v1';

export function createDefaultProfile(userId: string, displayName: string, isGuest: boolean): PlayerProfile {
  return {
    userId,
    displayName: displayName.slice(0, 40) || 'Player',
    coins: 260, // generous starter coins so players can immediately test crates & upgrades!
    gems: 40,
    xp: 0,
    level: 1,
    upgradePoints: 1,
    upgrades: { speed: 0, hp: 0, reload: 0, damage: 0 },
    equippedWeaponId: 'patrol_pistol',
    seasonId: CURRENT_SEASON.id,
    seasonStageClaimed: 0,
    lastThursdayKey: '',
    exclusiveSerial: 0,
    bestWave: 0,
    totalKills: 0,
    bossKills: 0,
    isGuest,
  };
}

export function createStarterInventory(ownerId: string): InventoryItem[] {
  const now = Date.now();
  return [
    {
      id: `starter_pistol_${ownerId.slice(0, 8)}`,
      ownerId,
      weaponId: 'patrol_pistol',
      rarity: 'common',
      serialNumber: 0,
      acquiredFrom: 'starter',
      createdAt: now,
    },
    {
      id: `starter_cleaver_${ownerId.slice(0, 8)}`,
      ownerId,
      weaponId: 'city_cleaver',
      rarity: 'common',
      serialNumber: 0,
      acquiredFrom: 'starter',
      createdAt: now + 1,
    },
  ];
}

export function loadLocalState(): {
  profile: PlayerProfile;
  inventory: InventoryItem[];
  claimedCount: number;
} {
  try {
    const rawP = localStorage.getItem(LOCAL_PROFILE_KEY);
    const rawI = localStorage.getItem(LOCAL_INV_KEY);
    const rawC = localStorage.getItem(LOCAL_COUNTER_KEY);
    const profile: PlayerProfile = rawP
      ? { ...createDefaultProfile('guest_local', 'Guest Operative', true), ...JSON.parse(rawP), isGuest: true }
      : createDefaultProfile('guest_local', 'Guest Operative', true);
    const inventory: InventoryItem[] = rawI ? JSON.parse(rawI) : createStarterInventory('guest_local');
    const claimedCount = rawC ? Math.max(0, Math.min(MAX_EXCLUSIVE_COPIES, Number(rawC))) : 187;
    return { profile, inventory, claimedCount };
  } catch {
    return {
      profile: createDefaultProfile('guest_local', 'Guest Operative', true),
      inventory: createStarterInventory('guest_local'),
      claimedCount: 187,
    };
  }
}

export function saveLocalState(profile: PlayerProfile, inventory: InventoryItem[], claimedCount?: number) {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(LOCAL_INV_KEY, JSON.stringify(inventory));
    if (typeof claimedCount === 'number') {
      localStorage.setItem(LOCAL_COUNTER_KEY, String(claimedCount));
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function loadOrCreateCloudProfile(
  uid: string,
  displayName: string,
): Promise<{ profile: PlayerProfile; inventory: InventoryItem[] }> {
  const userRef = doc(db, 'users', uid);
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(userRef);
    let profile: PlayerProfile;
    if (!snap.exists()) {
      profile = createDefaultProfile(uid, displayName || 'Survivor', false);
      await setDoc(userRef, {
        userId: profile.userId,
        displayName: profile.displayName,
        coins: profile.coins,
        gems: profile.gems,
        xp: profile.xp,
        level: profile.level,
        upgradePoints: profile.upgradePoints,
        speedLevel: profile.upgrades.speed,
        hpLevel: profile.upgrades.hp,
        reloadLevel: profile.upgrades.reload,
        damageLevel: profile.upgrades.damage,
        equippedWeaponId: profile.equippedWeaponId,
        seasonId: profile.seasonId,
        seasonStageClaimed: profile.seasonStageClaimed,
        lastThursdayKey: profile.lastThursdayKey,
        exclusiveSerial: profile.exclusiveSerial,
        bestWave: profile.bestWave,
        totalKills: profile.totalKills,
        bossKills: profile.bossKills,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await syncLeaderboardEntry(profile);
    } else {
      const d = snap.data();
      profile = {
        userId: uid,
        displayName: String(d.displayName || displayName || 'Survivor'),
        coins: Number(d.coins ?? 0),
        gems: Number(d.gems ?? 0),
        xp: Number(d.xp ?? 0),
        level: Number(d.level ?? 1),
        upgradePoints: Number(d.upgradePoints ?? 0),
        upgrades: {
          speed: Number(d.speedLevel ?? 0),
          hp: Number(d.hpLevel ?? 0),
          reload: Number(d.reloadLevel ?? 0),
          damage: Number(d.damageLevel ?? 0),
        },
        equippedWeaponId: String(d.equippedWeaponId || 'patrol_pistol'),
        seasonId: String(d.seasonId || CURRENT_SEASON.id),
        seasonStageClaimed: Number(d.seasonStageClaimed ?? 0),
        lastThursdayKey: String(d.lastThursdayKey || ''),
        exclusiveSerial: Number(d.exclusiveSerial ?? 0),
        bestWave: Number(d.bestWave ?? 0),
        totalKills: Number(d.totalKills ?? 0),
        bossKills: Number(d.bossKills ?? 0),
        isGuest: false,
      };
    }

    // Load inventory subcollection
    const invPath = `users/${uid}/inventory`;
    const invSnap = await getDocs(
      query(collection(db, invPath), where('ownerId', '==', uid), limit(100)),
    );
    let inventory: InventoryItem[] = [];
    if (invSnap.empty) {
      const starters = createStarterInventory(uid);
      for (const item of starters) {
        await setDoc(doc(db, invPath, item.id), {
          ownerId: uid,
          weaponId: item.weaponId,
          rarity: item.rarity,
          serialNumber: item.serialNumber,
          acquiredFrom: item.acquiredFrom,
          createdAt: serverTimestamp(),
        });
      }
      inventory = starters;
    } else {
      inventory = invSnap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId),
          weaponId: String(d.weaponId),
          rarity: d.rarity,
          serialNumber: Number(d.serialNumber ?? 0),
          acquiredFrom: String(d.acquiredFrom || 'crate'),
          createdAt: d.createdAt?.toMillis?.() ?? Date.now(),
        };
      });
    }

    return { profile, inventory };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudProfile(profile: PlayerProfile) {
  if (profile.isGuest) return;
  const path = `users/${profile.userId}`;
  try {
    await updateDoc(doc(db, 'users', profile.userId), {
      displayName: profile.displayName.slice(0, 40),
      coins: Math.max(0, Math.round(profile.coins)),
      gems: Math.max(0, Math.round(profile.gems)),
      xp: Math.max(0, Math.round(profile.xp)),
      level: Math.max(1, Math.min(500, Math.round(profile.level))),
      upgradePoints: Math.max(0, Math.min(500, Math.round(profile.upgradePoints))),
      speedLevel: Math.max(0, Math.min(25, Math.round(profile.upgrades.speed))),
      hpLevel: Math.max(0, Math.min(25, Math.round(profile.upgrades.hp))),
      reloadLevel: Math.max(0, Math.min(25, Math.round(profile.upgrades.reload))),
      damageLevel: Math.max(0, Math.min(25, Math.round(profile.upgrades.damage))),
      equippedWeaponId: profile.equippedWeaponId,
      seasonId: profile.seasonId,
      seasonStageClaimed: Math.max(0, Math.min(100, Math.round(profile.seasonStageClaimed))),
      lastThursdayKey: profile.lastThursdayKey.slice(0, 32),
      exclusiveSerial: Math.max(0, Math.min(1000, Math.round(profile.exclusiveSerial))),
      bestWave: Math.max(0, Math.min(10000, Math.round(profile.bestWave))),
      totalKills: Math.max(0, Math.round(profile.totalKills)),
      bossKills: Math.max(0, Math.round(profile.bossKills)),
      updatedAt: serverTimestamp(),
    });
    await syncLeaderboardEntry(profile);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncLeaderboardEntry(profile: PlayerProfile) {
  if (profile.isGuest) return;
  const path = `leaderboard/${profile.userId}`;
  try {
    await setDoc(doc(db, 'leaderboard', profile.userId), {
      userId: profile.userId,
      displayName: profile.displayName.slice(0, 40),
      level: Math.max(1, Math.min(500, Math.round(profile.level))),
      bestWave: Math.max(0, Math.min(10000, Math.round(profile.bestWave))),
      equippedWeaponId: profile.equippedWeaponId,
      exclusiveSerial: Math.max(0, Math.min(1000, Math.round(profile.exclusiveSerial))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addCloudInventoryItem(item: InventoryItem) {
  const path = `users/${item.ownerId}/inventory/${item.id}`;
  try {
    await setDoc(doc(db, 'users', item.ownerId, 'inventory', item.id), {
      ownerId: item.ownerId,
      weaponId: item.weaponId,
      rarity: item.rarity,
      serialNumber: Math.max(0, Math.min(1000, Math.round(item.serialNumber))),
      acquiredFrom: item.acquiredFrom.slice(0, 64),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudInventoryItem(ownerId: string, itemId: string) {
  const path = `users/${ownerId}/inventory/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', ownerId, 'inventory', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function claimExclusiveSerialAtomic(): Promise<number> {
  const ref = doc(db, 'globals', 'event_counter');
  let opType: OperationType = OperationType.UPDATE;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          opType = OperationType.CREATE;
          tx.set(ref, {
            eventId: CURRENT_SEASON.id,
            claimedCount: 1,
            maxCopies: MAX_EXCLUSIVE_COPIES,
            updatedAt: serverTimestamp(),
          });
          return 1;
        }
        opType = OperationType.UPDATE;
        const data = snap.data();
        const current = Number(data.claimedCount ?? 0);
        const max = Number(data.maxCopies ?? MAX_EXCLUSIVE_COPIES);
        if (current >= max) return 0; // sold out!
        const next = current + 1;
        tx.update(ref, { claimedCount: next, updatedAt: serverTimestamp() });
        return next;
      });
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      const msg = error instanceof Error ? error.message : String(error);
      const isRetryableRace =
        attempt < maxAttempts &&
        (code === 'aborted' ||
          code === 'failed-precondition' ||
          code === 'permission-denied' ||
          msg.includes('Missing or insufficient permissions'));
      if (isRetryableRace) {
        await new Promise((r) => setTimeout(r, 150 * attempt + Math.floor(Math.random() * 120)));
        continue;
      }
      handleFirestoreError(error, opType, 'globals/event_counter');
    }
  }
  return 0;
}

export async function broadcastExclusiveAnnouncement(
  playerId: string,
  playerName: string,
  weaponId: string,
  serialNumber: number,
) {
  const weapon = WEAPON_MAP[weaponId];
  if (!weapon) return;
  try {
    await addDoc(collection(db, 'announcements'), {
      playerId,
      playerName: playerName.slice(0, 40),
      weaponId,
      weaponName: weapon.nameEn.slice(0, 80),
      rarity: 'exclusive',
      serialNumber: Math.max(0, Math.min(1000, Math.round(serialNumber))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'announcements');
  }
}

export async function fetchEventCounter(): Promise<number> {
  try {
    const snap = await getDoc(doc(db, 'globals', 'event_counter'));
    if (!snap.exists()) return 0;
    return Number(snap.data().claimedCount ?? 0);
  } catch {
    return 0;
  }
}

export function subscribeAnnouncements(onData: (items: GlobalAnnouncement[]) => void) {
  const q = query(
    collection(db, 'announcements'),
    where('rarity', '==', 'exclusive'),
    orderBy('createdAt', 'desc'),
    limit(8),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: GlobalAnnouncement[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          playerId: String(data.playerId),
          playerName: String(data.playerName),
          weaponId: String(data.weaponId),
          weaponName: String(data.weaponName),
          rarity: 'exclusive',
          serialNumber: Number(data.serialNumber ?? 0),
          createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(list);
    },
    (err) => {
      console.warn('Announcements listener notice:', err.message);
    },
  );
}

export async function fetchLeaderboardPlayers(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('level', '>=', 1),
      orderBy('level', 'desc'),
      limit(15),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        userId: d.id,
        displayName: String(data.displayName),
        level: Number(data.level ?? 1),
        bestWave: Number(data.bestWave ?? 0),
        equippedWeaponId: String(data.equippedWeaponId || 'patrol_pistol'),
        exclusiveSerial: Number(data.exclusiveSerial ?? 0),
      };
    });
  } catch {
    return [];
  }
}

export async function createCloudTradeOffer(offer: Omit<TradeOffer, 'id' | 'createdAt' | 'status'>) {
  try {
    await addDoc(collection(db, 'trades'), {
      creatorId: offer.creatorId,
      creatorName: offer.creatorName.slice(0, 40),
      targetId: offer.targetId,
      offeredItemId: offer.offeredItemId,
      offeredWeaponId: offer.offeredWeaponId,
      requestedWeaponId: offer.requestedWeaponId,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'trades');
  }
}

export function subscribeTrades(
  uid: string,
  onData: (trades: TradeOffer[]) => void,
) {
  let outgoing: TradeOffer[] = [];
  let incoming: TradeOffer[] = [];

  const emitMerged = () => {
    const map = new Map<string, TradeOffer>();
    for (const t of [...incoming, ...outgoing]) map.set(t.id, t);
    const sorted = Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
    onData(sorted);
  };

  const mapDoc = (d: { id: string; data: () => Record<string, any> }): TradeOffer => {
    const data = d.data();
    return {
      id: d.id,
      creatorId: String(data.creatorId),
      creatorName: String(data.creatorName || 'Player'),
      targetId: String(data.targetId),
      offeredItemId: String(data.offeredItemId),
      offeredWeaponId: String(data.offeredWeaponId),
      requestedWeaponId: String(data.requestedWeaponId),
      status: data.status as TradeOffer['status'],
      createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
    };
  };

  const qOut = query(
    collection(db, 'trades'),
    where('creatorId', '==', uid),
    limit(20),
  );
  const qIn = query(
    collection(db, 'trades'),
    where('targetId', '==', uid),
    limit(20),
  );

  const unsubOut = onSnapshot(
    qOut,
    (snap) => {
      outgoing = snap.docs.map(mapDoc);
      emitMerged();
    },
    (err) => console.warn('Outgoing trades listener notice:', err.message),
  );

  const unsubIn = onSnapshot(
    qIn,
    (snap) => {
      incoming = snap.docs.map(mapDoc);
      emitMerged();
    },
    (err) => console.warn('Incoming trades listener notice:', err.message),
  );

  return () => {
    unsubOut();
    unsubIn();
  };
}

export async function updateCloudTradeStatus(
  tradeId: string,
  status: 'accepted' | 'declined' | 'cancelled',
) {
  try {
    await updateDoc(doc(db, 'trades', tradeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `trades/${tradeId}`);
  }
}

const VALID_HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeYawRadians(yaw: number): number {
  let a = yaw;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return Number.isFinite(a) ? Math.max(-10, Math.min(10, a)) : 0;
}

export async function upsertLobbyPresence(p: Omit<LobbyPresence, 'updatedAt'>) {
  if (!p.userId || p.userId === 'guest_local') return;
  const x = Math.max(-19.5, Math.min(19.5, Number.isFinite(p.x) ? p.x : 0));
  const z = Math.max(-19.5, Math.min(19.5, Number.isFinite(p.z) ? p.z : 0));
  const yaw = normalizeYawRadians(p.yaw);
  const shirtColor = VALID_HEX_COLOR_RE.test(p.shirtColor) ? p.shirtColor : '#3b82f6';
  try {
    await setDoc(doc(db, 'lobby_presence', p.userId), {
      userId: p.userId,
      displayName: (p.displayName || 'Player').slice(0, 40),
      x: Number(x.toFixed(2)),
      z: Number(z.toFixed(2)),
      yaw: Number(yaw.toFixed(2)),
      equippedWeaponId: (p.equippedWeaponId || 'patrol_pistol').slice(0, 64),
      exclusiveSerial: Math.max(0, Math.min(1000, Math.round(p.exclusiveSerial))),
      level: Math.max(1, Math.min(500, Math.round(p.level))),
      shirtColor,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Lobby presence sync notice:', error);
  }
}

export async function removeLobbyPresence(userId: string) {
  if (!userId || userId === 'guest_local') return;
  try {
    await deleteDoc(doc(db, 'lobby_presence', userId));
  } catch {
    // ignore cleanup failures on tab close/disconnect
  }
}

export function subscribeLobbyPresence(onData: (players: LobbyPresence[]) => void) {
  const q = query(
    collection(db, 'lobby_presence'),
    orderBy('updatedAt', 'desc'),
    limit(25),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LobbyPresence[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          userId: String(data.userId || d.id),
          displayName: String(data.displayName || 'Player'),
          x: Number(data.x ?? 0),
          z: Number(data.z ?? 0),
          yaw: Number(data.yaw ?? 0),
          equippedWeaponId: String(data.equippedWeaponId || 'patrol_pistol'),
          exclusiveSerial: Number(data.exclusiveSerial ?? 0),
          level: Number(data.level ?? 1),
          shirtColor: VALID_HEX_COLOR_RE.test(String(data.shirtColor || ''))
            ? String(data.shirtColor)
            : '#3b82f6',
          updatedAt: data.updatedAt?.toMillis?.() ?? Date.now(),
        };
      });
      onData(list);
    },
    (err) => {
      console.warn('Lobby presence listener notice:', err.message);
    },
  );
}

export async function sendLobbyChatMessage(msg: Omit<LobbyChatMessage, 'id' | 'createdAt'>) {
  const trimmed = msg.text.trim().slice(0, 160);
  if (!trimmed || !msg.senderId || msg.senderId === 'guest_local') return;
  try {
    await addDoc(collection(db, 'lobby_chat'), {
      senderId: msg.senderId,
      senderName: (msg.senderName || 'Player').slice(0, 40),
      text: trimmed,
      level: Math.max(1, Math.min(500, Math.round(msg.level))),
      exclusiveSerial: Math.max(0, Math.min(1000, Math.round(msg.exclusiveSerial))),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'lobby_chat');
  }
}

export function subscribeLobbyChat(onData: (messages: LobbyChatMessage[]) => void) {
  const q = query(
    collection(db, 'lobby_chat'),
    orderBy('createdAt', 'desc'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: LobbyChatMessage[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderId: String(data.senderId || ''),
            senderName: String(data.senderName || 'Player'),
            text: String(data.text || ''),
            level: Number(data.level ?? 1),
            exclusiveSerial: Number(data.exclusiveSerial ?? 0),
            createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
        .reverse();
      onData(list);
    },
    (err) => {
      console.warn('Lobby chat listener notice:', err.message);
    },
  );
}


