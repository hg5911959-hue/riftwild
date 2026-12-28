# RIFTWILD — Launch & Retention Playbook

This document defines what must be validated before calling RIFTWILD launch-ready. It is a product and playtest plan, not a claim that the listed tests have already happened.

## 1. First-session clarity

The first minute should answer four questions without a wall of text:

1. What is the game? Survive waves of distinct beasts.
2. Where should I go? City Plaza for squads; Pine Forest for solo survival.
3. What do I do? Move, aim, fire, reload, and use dash to reposition.
4. Why play another round? Earn progression, improve a build, complete missions, and attempt a harder wave.

Keep the primary action visually dominant. Introduce advanced systems (trading, upgrades, season rewards) after the player has completed or understood their first match. Never block the first playable session behind account creation.

## 2. Match loop and fair challenge

- Give each creature a readable silhouette, signature behavior, and clear attack tell.
- Keep Stalkers as the baseline threat; Toxic creatures control space; Brutes punish poor positioning; event creatures add a distinct mechanic; bosses test learned skills.
- Escalate through composition and timing, not only larger health pools.
- Keep spawn pacing readable: avoid spawning a high-threat creature directly on top of a player or stacking multiple unavoidable attacks.
- Reward survival, objective progress, and teamwork—not only raw kill count.
- Keep a comeback route available after mistakes: cover, dash, reload windows, and teammate rescue opportunities.
- Test every weather modifier for fairness at both low and high waves.

## 3. Social and return loops

- Make it easy to invite or join friends and understand whether a squad is ready.
- Give players a reason to celebrate a good run: clear match summary, best-wave progress, earned rewards, and a concise next objective.
- Daily missions should be completable through normal play and should not require excessive grind.
- Seasonal content should add a new encounter or meaningful variation, not merely recolor existing rewards.
- Trading should be deliberate and transparent: show both sides clearly, confirm the final offer, and make cancellation/status obvious.
- Avoid punitive streak loss, deceptive countdowns, fake scarcity, or pressure prompts.

## 4. Progression and economy guardrails

- Rarity should communicate visual identity and collection prestige, not guarantee combat dominance.
- Keep baseline weapons viable; upgrades should be understandable and have diminishing impact on competitive fairness.
- Publish odds wherever randomized rewards are offered.
- Keep exclusive and limited rewards clearly labelled with their actual availability and copy limits.
- Review reward inflation and progression speed using observed play data before changing prices or drop rates.
- Never use client-only balances as proof of a completed server-side transaction.

## 5. Performance and device coverage

Test at minimum:
- Low-memory Android device, landscape orientation, touch controls.
- Mid-range Android device, landscape orientation.
- Desktop integrated GPU and a dedicated GPU.
- Slow or interrupted network during sign-in, presence, chat, and trading.

Record:
- Median and 95th-percentile frame time during a normal wave and a boss fight.
- Memory growth across multiple matches.
- Time to first interactive frame.
- Input latency and touch target reachability.
- Visual readability with bloom disabled / reduced and at smaller screen sizes.

Use a quality fallback rather than forcing high-cost shadows and post-processing on software renderers. Keep instanced scenery and pooled effects where practical.

## 6. Product metrics to instrument

Do not optimize one metric in isolation. Review cohorts and device classes separately.

| Metric | What it tells us |
| --- | --- |
| First-match start rate | Whether the title and lobby explain the next step |
| First-match completion rate | Whether early difficulty and controls are fair |
| Median session length | Whether the core loop is engaging |
| Matches per session | Whether players voluntarily replay |
| D1 / D7 return rate | Whether progression and social loops create durable value |
| Squad invite / join rate | Whether multiplayer is discoverable and useful |
| Mission completion rate | Whether goals are achievable without grinding |
| Trade completion / cancellation rate | Whether the social economy is understandable and trusted |
| Crash-free sessions and frame-time percentiles | Whether the experience is stable across devices |

Add analytics only with clear purpose, data minimization, and appropriate disclosure. Do not collect unnecessary personal information.

## 7. Release gates

A release candidate should not be called production-ready until all are true:

- TypeScript validation and production build pass.
- A complete match can be started, played, ended, and replayed on touch and desktop.
- All creature types have been playtested for telegraph readability and counterplay.
- Weather and boss encounters have been tested at several wave levels.
- Firebase profile, presence, chat, and trade flows have been tested with multiple real accounts.
- Inventory and progression persist after refresh and reconnect.
- No critical mobile performance or memory regression remains.
- A new player can understand the first match without external instructions.

## 8. Safe iteration cadence

Ship small, measurable improvements. Keep a known-good commit, run the quality gate after each coherent batch, and compare playtest results before changing multiple balance variables at once. If a feature is not measured or tested, mark it as unverified rather than describing it as complete.
