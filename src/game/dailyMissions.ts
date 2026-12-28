import type { MatchResult } from './types';

export type DailyMissionMetric =
  | 'kills'
  | 'maxWave'
  | 'matches'
  | 'survivalMatches'
  | 'upgradesOrCrates';

export interface DailyMissionDef {
  id: string;
  title: string;
  desc: string;
  metric: DailyMissionMetric;
  target: number;
  coinsReward: number;
  gemsReward: number;
}

export interface DailyMissionsState {
  dateKey: string;
  streak: number;
  lastClaimDateKey: string;
  progress: Record<DailyMissionMetric, number>;
  claimedIds: string[];
  allBonusClaimed: boolean;
}

export const ALL_MISSIONS_BONUS = {
  coins: 200,
  gems: 30,
};

export const DAILY_MISSION_POOL: DailyMissionDef[] = [
  {
    id: 'dm_kills_15',
    title: 'Dead Hunter',
    desc: 'Eliminate 15 zombies today',
    metric: 'kills',
    target: 15,
    coinsReward: 90,
    gemsReward: 6,
  },
  {
    id: 'dm_wave_3',
    title: 'Iron Survivor',
    desc: 'Reach Wave 3 in any match',
    metric: 'maxWave',
    target: 3,
    coinsReward: 120,
    gemsReward: 8,
  },
  {
    id: 'dm_matches_2',
    title: 'Active Operative',
    desc: 'Complete 2 combat matches today',
    metric: 'matches',
    target: 2,
    coinsReward: 85,
    gemsReward: 6,
  },
  {
    id: 'dm_forest_survival',
    title: 'Forest Stalker',
    desc: 'Complete a Survival run on the Forest map',
    metric: 'survivalMatches',
    target: 1,
    coinsReward: 140,
    gemsReward: 12,
  },
  {
    id: 'dm_kills_40',
    title: 'Bullet Storm',
    desc: 'Score 40 eliminations today',
    metric: 'kills',
    target: 40,
    coinsReward: 180,
    gemsReward: 14,
  },
];

const STORAGE_PREFIX = 'deadlock_zero_daily_v1_';

export function getTodayKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

function getYesterdayKey(date: Date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return getTodayKey(prev);
}

export function getNextDailyResetCountdown(now: Date = new Date()): string {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, next.getTime() - now.getTime());
  const h = Math.floor(diffMs / (1000 * 60 * 60));
  const m = Math.floor((diffMs / (1000 * 60)) % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function createFreshDay(today: string, prevStreak: number, lastClaimDateKey: string): DailyMissionsState {
  return {
    dateKey: today,
    streak: prevStreak,
    lastClaimDateKey,
    progress: {
      kills: 0,
      maxWave: 0,
      matches: 0,
      survivalMatches: 0,
      upgradesOrCrates: 0,
    },
    claimedIds: [],
    allBonusClaimed: false,
  };
}

export function loadDailyMissions(userId: string): DailyMissionsState {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + userId);
    if (!raw) {
      return createFreshDay(today, 1, '');
    }
    const parsed = JSON.parse(raw) as DailyMissionsState & {
      progress?: Partial<Record<DailyMissionMetric | 'bossOrSolo', number>>;
    };
    if (parsed.dateKey === today) {
      return {
        ...createFreshDay(today, Math.max(1, parsed.streak || 1), parsed.lastClaimDateKey || ''),
        ...parsed,
        progress: {
          kills: Number(parsed.progress?.kills ?? 0),
          maxWave: Number(parsed.progress?.maxWave ?? 0),
          matches: Number(parsed.progress?.matches ?? 0),
          survivalMatches: Number(parsed.progress?.survivalMatches ?? parsed.progress?.bossOrSolo ?? 0),
          upgradesOrCrates: Number(parsed.progress?.upgradesOrCrates ?? 0),
        },
        claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds : [],
        allBonusClaimed: Boolean(parsed.allBonusClaimed),
      };
    }
    const nextStreak =
      parsed.lastClaimDateKey === yesterday || parsed.dateKey === yesterday
        ? Math.min(30, (parsed.streak || 1) + 1)
        : 1;
    const fresh = createFreshDay(today, nextStreak, parsed.lastClaimDateKey || '');
    saveDailyMissions(userId, fresh);
    return fresh;
  } catch {
    return createFreshDay(today, 1, '');
  }
}

export function saveDailyMissions(userId: string, state: DailyMissionsState) {
  try {
    localStorage.setItem(STORAGE_PREFIX + userId, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function applyMatchToDailyMissions(
  state: DailyMissionsState,
  res: MatchResult,
): DailyMissionsState {
  const today = getTodayKey();
  const base = state.dateKey === today ? state : createFreshDay(today, state.streak, state.lastClaimDateKey);
  return {
    ...base,
    progress: {
      ...base.progress,
      kills: base.progress.kills + res.kills,
      maxWave: Math.max(base.progress.maxWave, res.waveReached),
      matches: base.progress.matches + 1,
      survivalMatches:
        base.progress.survivalMatches + (res.mode === 'SOLO_SURVIVAL' || res.bossDefeated ? 1 : 0),
    },
  };
}

export function countClaimableDailyMissions(state: DailyMissionsState): number {
  let count = 0;
  for (const m of DAILY_MISSION_POOL) {
    const val = state.progress[m.metric] ?? 0;
    if (val >= m.target && !state.claimedIds.includes(m.id)) {
      count += 1;
    }
  }
  const allClaimed = DAILY_MISSION_POOL.every((m) => state.claimedIds.includes(m.id));
  if (allClaimed && !state.allBonusClaimed) {
    count += 1;
  }
  return count;
}
