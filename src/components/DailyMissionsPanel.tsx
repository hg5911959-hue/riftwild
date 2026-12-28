import React from 'react';
import { Award, Check, Clock, Coins, Flame, Gem, Play } from 'lucide-react';
import {
  ALL_MISSIONS_BONUS,
  DAILY_MISSION_POOL,
  getNextDailyResetCountdown,
  type DailyMissionDef,
  type DailyMissionsState,
} from '../game/dailyMissions';

interface DailyMissionsPanelProps {
  state: DailyMissionsState;
  onClaimMission: (mission: DailyMissionDef) => void;
  onClaimAllBonus: () => void;
  onQuickPlay: () => void;
}

export const DailyMissionsPanel: React.FC<DailyMissionsPanelProps> = ({
  state,
  onClaimMission,
  onClaimAllBonus,
  onQuickPlay,
}) => {
  const countdown = getNextDailyResetCountdown();
  const completedCount = DAILY_MISSION_POOL.filter(
    (m) => state.claimedIds.includes(m.id),
  ).length;
  const allClaimed = completedCount === DAILY_MISSION_POOL.length;
  const allProgressPct = Math.round((completedCount / DAILY_MISSION_POOL.length) * 100);

  return (
    <div className="space-y-3.5">
      {/* Top Streak & Reset Summary Banner */}
      <div className="clip-bs-sm relative border border-amber-400/50 bg-[#17120a] p-3.5 flex flex-row items-center justify-between gap-4">
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400" />
        <div className="flex items-center gap-3 pl-1.5 min-w-0">
          <div className="w-11 h-11 clip-bs-sm bg-amber-400/15 border border-amber-400/60 flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-bold text-base text-white flex items-center gap-2">
              <span className="truncate">Daily Login Streak</span>
              <span className="font-mono-num text-amber-300 bg-amber-400/15 border border-amber-400/40 px-2 py-0.5 text-[11px] shrink-0">
                DAY {state.streak}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              Complete daily ops to claim free Coins and Gems every 24 hours.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[#0b0f17] border border-slate-700 px-3 py-1.5 text-xs shrink-0 clip-bs-sm">
          <Clock className="w-4 h-4 text-sky-300" />
          <span className="text-slate-400">Resets in</span>
          <span className="font-mono-num font-bold text-white">{countdown}</span>
        </div>
      </div>

      {/* Master Completion Bonus Card */}
      <div className="clip-bs-sm border border-sky-400/45 bg-[#0b1627] p-3.5 flex flex-row items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
            <span className="font-display font-bold text-sky-200 flex items-center gap-1.5 truncate">
              <Award className="w-4 h-4 text-amber-300 shrink-0" />
              All-Clear Bonus ({completedCount} / {DAILY_MISSION_POOL.length})
            </span>
            <span className="flex items-center gap-3 font-mono-num font-bold shrink-0">
              <span className="text-amber-300 inline-flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />+{ALL_MISSIONS_BONUS.coins}
              </span>
              <span className="text-sky-300 inline-flex items-center gap-1">
                <Gem className="w-3.5 h-3.5" />+{ALL_MISSIONS_BONUS.gems}
              </span>
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-sky-400 origin-left transition-transform duration-300"
              style={{ transform: `scaleX(${allProgressPct / 100})` }}
            />
          </div>
        </div>

        <button
          disabled={!allClaimed || state.allBonusClaimed}
          onClick={onClaimAllBonus}
          className="clip-bs-sm shrink-0 px-5 py-2 font-display font-bold text-xs uppercase tracking-wide bg-sky-400 hover:bg-sky-300 text-stone-950 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {state.allBonusClaimed ? 'Claimed' : allClaimed ? 'Claim Bonus' : 'In Progress'}
        </button>
      </div>

      {/* Horizontal 2-column grid for landscape efficiency */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {DAILY_MISSION_POOL.map((m) => {
          const current = Math.min(m.target, state.progress[m.metric] ?? 0);
          const pct = Math.max(0, Math.min(100, (current / m.target) * 100));
          const isClaimed = state.claimedIds.includes(m.id);
          const isDone = current >= m.target;

          return (
            <div
              key={m.id}
              className={`clip-bs-sm relative border p-3 flex flex-row items-center justify-between gap-3 transition-colors ${
                isClaimed
                  ? 'border-emerald-500/35 bg-emerald-950/15 opacity-80'
                  : isDone
                    ? 'border-amber-400/75 bg-[#1b170e]'
                    : 'border-slate-700/80 bg-[#101622]'
              }`}
            >
              <span
                className="absolute left-0 top-0 bottom-0 w-1"
                style={{
                  backgroundColor: isClaimed ? '#10b981' : isDone ? '#f59e0b' : '#334155',
                }}
              />

              <div className="flex-1 min-w-0 pl-1.5">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <h4 className="font-display font-bold text-sm text-white truncate">
                    {m.title}
                  </h4>
                  <span className="font-mono-num text-[11px] font-bold text-slate-300 shrink-0">
                    {current} / {m.target}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-1.5 truncate">{m.desc}</p>
                <div className="w-full h-1.5 bg-slate-800 overflow-hidden mb-1.5">
                  <div
                    className="h-full origin-left transition-transform duration-300"
                    style={{
                      backgroundColor: isClaimed ? '#10b981' : isDone ? '#f59e0b' : '#38bdf8',
                      transform: `scaleX(${pct / 100})`,
                    }}
                  />
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono-num font-bold">
                  <span className="text-amber-300 inline-flex items-center gap-1">
                    <Coins className="w-3 h-3" />+{m.coinsReward}
                  </span>
                  <span className="text-sky-300 inline-flex items-center gap-1">
                    <Gem className="w-3 h-3" />+{m.gemsReward}
                  </span>
                </div>
              </div>

              <div className="shrink-0">
                {isClaimed ? (
                  <span className="clip-bs-sm px-3 py-2 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Done
                  </span>
                ) : isDone ? (
                  <button
                    onClick={() => onClaimMission(m)}
                    className="clip-bs-sm px-3.5 py-2 bg-cta-amber text-stone-950 font-display font-bold text-xs uppercase cursor-pointer"
                  >
                    Claim
                  </button>
                ) : (
                  <button
                    onClick={onQuickPlay}
                    className="clip-bs-sm px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
