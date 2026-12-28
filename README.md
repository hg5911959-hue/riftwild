# RIFTWILD

**Enter the Rift. Survive the Beasts.**

RIFTWILD is a cinematic, landscape-first 3D creature-survival experience built with React, TypeScript, Three.js, Vite, and Firebase. Its visual direction combines readable Roblox-inspired silhouettes with a darker fantasy / sci-fi world identity.

## The experience

- **City Plaza — Squad Multiplayer:** fight through a compact urban arena with cover, street lighting, and clear combat lanes.
- **Pine Forest — Solo Survival:** hold the clearing against increasingly dangerous creature waves in a layered forest environment.
- **Season Events — Boss Encounters:** limited-time themed encounters with a dedicated boss and event rewards.
- **Creature roster:** Stalkers, Toxic creatures, Brutes, event creatures, and bosses each have distinct silhouettes and combat roles.
- **Progression:** weapons, rarity tiers, upgrades, daily missions, seasonal progression, and match rewards.
- **Social systems:** player presence, lobby chat, leaderboards, and player-to-player trading.

## Design principles

1. **Readable combat first.** Threats, attack tells, damage feedback, and objectives should remain legible during intense encounters.
2. **Fair progression.** Weapon rarity is primarily identity and collection prestige; it should not create an unbeatable pay-to-win gap.
3. **Mobile-aware rendering.** Resolution, shadows, post-processing, and environmental detail adapt to device capability. Instanced scenery is preferred for repeated props.
4. **Preserve player value.** Existing profile, inventory, season, and trading data contracts must remain compatible when the presentation or gameplay is improved.
5. **No fake certainty.** Event availability, multiplayer state, and rewards should reflect actual runtime state rather than decorative promises.

## Controls

The game is designed for landscape play.

- **Desktop:** WASD to move, mouse to aim and fire, Space to jump, R to reload, E to dash, and C (or 1 / 2 / 3) to cycle camera perspective.
- **Touch:** left virtual joystick to move; drag the right side to aim; on-screen fire, jump, reload, and dash controls.

## Local development

Requirements: Bun and a modern browser with WebGL 2 support.

```bash
bun install --frozen-lockfile
bun run dev
```

Production checks:

```bash
bun run lint
bun run build
```

## Architecture

- `src/App.tsx` — application shell, lobby, authentication, profile, progression, and UI state.
- `src/game/GameEngine.ts` — Three.js renderer, arenas, camera, combat simulation, AI, weather, and effects.
- `src/game/models3d.ts` — procedural creature, weapon, character, and PBR environment assets.
- `src/game/catalog.ts` — weapon and season catalogue.
- `src/game/weather.ts` — atmosphere and weather-driven gameplay modifiers.
- `src/lib/storage.ts` — Firebase and local persistence integration.
- `src/components/` — lobby, HUD, trade, mission, and reveal interfaces.

## Quality gate

GitHub Actions runs TypeScript validation and a production Vite build on pushes, pull requests, and manual dispatches. A passing build confirms static validation and bundling; it does not replace device testing, multiplayer session testing, or playtesting for balance and retention.

## Current production priorities

- Validate touch ergonomics and frame pacing on low-memory Android devices.
- Playtest creature readability, spawn pacing, boss telegraphs, and difficulty scaling.
- Verify Firebase presence, chat, trading, and profile persistence under real multi-user sessions.
- Measure first-session completion, return sessions, match length, and progression friction before tuning rewards.
