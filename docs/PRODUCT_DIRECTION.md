# RIFTWILD — Product Direction

## Product vision
RIFTWILD is a Roblox-inspired multiplayer monster-survival experience. The world is threatened by varied creatures, not zombies. The game should feel approachable and readable like a polished Roblox experience, with a distinctive dark-fantasy / sci-fi portal identity.

Tagline: **Enter the Rift. Survive the Beasts.**

## Core pillars
- Easy to understand in the first minute; meaningful mastery over time.
- Fair progression: skill, missions, play and exploration matter; purchases must not dominate gameplay.
- Distinct monster behaviours rather than reskinned enemies.
- Strong social play, with a viable solo survival path.
- Mobile-first controls and responsive UI.
- Consistent art direction; avoid generic AI-looking assets and excessive bloom/neon.

## Game modes
1. **Multiplayer** — players enter shared sessions and cooperate or compete according to the selected activity.
2. **Survival** — escalating waves and difficulty; players earn currency through play and missions.
3. **Events** — limited-time seasonal encounters and boss experiences (for example Halloween and winter events), with event-exclusive rewards.

## Creature direction
The game must not be described or presented as a zombie game. Creature families should have readable silhouettes and distinct mechanics:
- **Stalker**: baseline close-range creature; teaches movement and combat.
- **Toxic**: ranged attacker that launches toxic projectiles and creates temporary danger zones.
- **Brute**: slow, high-health creature that pressures positioning and teamwork.
- **Event creatures / bosses**: limited-time variants with unique mechanics and telegraphed attacks.

Names above are working labels, not final in-game names. Add new creature families only when their gameplay role is meaningfully different.

## Lobby and HUD requirements
Preserve existing functionality. UI redesigns must not silently remove or break systems.

### Top bar
- Player profile, level and XP at the upper-left.
- Chat button immediately beside the player profile.
- Coins and diamonds grouped near Settings.
- Current server player count grouped in the same top-right cluster.
- A single Settings button; remove the old Google and audio buttons from the lobby HUD.

### Left navigation
Keep the existing functional destinations:
- Trading
- Market
- Missions
- Vault

Do not show Crates in this navigation. Do not show the old Live Trade widget. Do not show “Players Only” helper text.

### Right-side feature panels
- Season Pass: a slim, professional horizontal/rectangular panel at the upper-right, above the pack carousel. It must not be a large square card.
- Packs: a separate carousel below Season Pass. Show one available pack at a time, with automatic rotation and manual previous/next controls. Use real pack data and stop/slow rotation during user interaction.
- Do not duplicate the same pack in another screen position.

### Mobile controls
- Joystick anchored at the lower-left with sufficient safe-area spacing.
- Jump button anchored at the lower-right, separated from the joystick and other controls.
- Controls must remain usable in portrait and landscape layouts and must not cover important UI.

## Visual direction
- Original RIFTWILD identity only; no MM2 marks, logos or unrelated game references.
- Premium but restrained materials: stone, dark metal, glass and selective emissive accents.
- Each portal has a distinct colour and purpose: Multiplayer (blue), Survival (green), Events (amber/gold).
- Strong hierarchy, consistent icon family, clear typography and readable contrast.
- Avoid overusing glow, particles, bevels or gradients.
- Mobile performance is a first-class constraint: use effects and geometry budgets appropriate to target devices.

## Engineering guardrails
- Inspect the existing source and runtime before changing architecture.
- Preserve existing features and data flows unless the user explicitly approves removal.
- Prefer small, reviewable changes over a rewrite.
- Keep gameplay logic separate from UI presentation.
- Test desktop and mobile layouts, controls, navigation, portal interactions, pack rotation and existing systems after each relevant change.
- Do not claim a feature is implemented until its code is present and tested.

## Current repository state
At initial inspection, this repository contains only the default Google AI Studio README. No application source, package manifest, assets or tests are present yet. The existing AI Studio project must be synchronized/pushed to this repository before source-level implementation can safely begin.
