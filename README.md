# Decodify: The Lost Code

**Decodify** is a 2D pixel-art fantasy action-platformer built with **Phaser 3 + TypeScript + Vite** for the **Decode December: Online Preliminary Hackathon**.

An unknown corruption has fractured a digital fantasy world, scattering fragments of the Lost Code across forgotten meadows, bioluminescent caverns, and ruined temples. Armed with the **Echo Jump**, players traverse five distinct realms, recover hidden **Code Shards**, consult realm sentinels powered by adaptive AI dialogue, and confront the **3-Phase Code Guardian** inside the Corrupted Core to restore the world.

> **Note for Judges:** Press **`U`** on the **Level Select** screen to unlock all 5 levels (`1-1` through `1-5`) immediately, then press **`1`–`5`** (or click any card) to jump straight into any stage—including custom levels `1-3`, `1-4`, and the `1-5` final boss stage.

---

## Hackathon Change Summary

Built on top of the official Decodify starter architecture (preserving the core game identity, scene flow, physics, merged tile collision builder, entity registry, `decodify.save.v1` save format, and live `~` tuning panel), this submission adds:

1. **Three Original Playable Levels + Campaign Ending (5 Stages Total):**
   - **1-3 "Crystal Caverns"** (`cave`), **1-4 "Corrupted Temple"** (`dusk`), and **1-5 "The Final Code"** (`core`), plus an atmospheric refresh of **1-1 "Forgotten Meadow"** and **1-2 "The Toolkit"** and a dedicated **`THE LOST CODE RESTORED`** campaign victory screen.
2. **Five Original Mechanics, Hazards & Boss Entities:**
   - **Echo Jump** (mid-air double jump with holographic afterimage & mid-air shard recharge), **Code Shards** (`code.shard`), **Corrupted Guardians** (`enemy.guardian`, 2-stomp armor + telegraphed charge), **Disappearing Phase Platforms** (`platform.disappearing`), **Moving Corrupted Saws** (`hazard.moving`), and the **3-Phase Code Guardian Final Boss** (`boss.codeGuardian`).
3. **Complete Main Menu, HUD & Visual Overhaul:**
   - Redesigned **Title Screen** (`DECODIFY — THE LOST CODE`) with an animated night-sanctuary hero diorama, floating runes, **PLAY GAME / LEVEL SELECT / SETTINGS** flow, RPG-styled dialogue plaques, Boss Health HUD bar, and 4 multi-layer parallax realm themes (`meadow`, `cave`, `dusk`, `core`).
4. **Original Procedural Web Audio Soundtrack & SFX:**
   - Zero-dependency Web Audio synthesizer (`src/core/sfx.ts`) providing distinct realm chiptune music tracks (including an intense `'core'` boss theme), 12 gameplay sound effects, and a persisted **`M`** mute toggle.
5. **Optional AI Bonus Track — Adaptive NPC Dialogue with Guaranteed Offline Fallback:**
   - Context-aware NPC dialogue (`src/ai/dialogue.ts` via `src/ai/client.ts`) reacting dynamically to NPC persona, realm hazards, player deaths/lives, and collected Code Shards, with non-blocking hydration and automatic fallback to authored JSON dialogue whenever offline.
6. **Expanded Automated Verification:**
   - **43 Vitest unit tests** across 7 suites (`tests/unit/`) covering level validation, save state, entity registry, Echo Jump, Code Shards, Corrupted Guardian AI, 3-phase Code Guardian boss logic, and AI online/offline dialogue behavior.

---

## Prerequisites & Quickstart

Requires **Node.js 22.12+ LTS** (`node -v` to verify).

```bash
npm install
npm run dev
```

*(On Windows PowerShell with strict script execution policy, use `npm.cmd install` and `npm.cmd run dev`.)*

Open the printed local URL (`http://localhost:5173`), press **Enter** to start playing, or select **LEVEL SELECT** and press **`U`** to unlock every realm immediately.

---

## Controls

| Action | Keys |
| :--- | :--- |
| Move Left / Right | `A` / `D` or `Left` / `Right` Arrow |
| Jump | `Space`, `W`, `Z`, or `Up` Arrow |
| **Echo Jump (Mid-Air Double Jump)** | Press `Jump` (`Space` / `W` / `Z` / `Up`) while airborne |
| Menu Navigation & Confirm | Arrow Keys / `W` `A` `S` `D` + `Enter` or `Space` |
| Toggle Audio Mute (SFX & Music) | `M` (persisted across sessions; also in Title **Settings**) |
| Pause Game | `Esc` or `P` |
| Restart Current Level | `R` |
| **Unlock All Levels (Judge Shortcut)** | **`U`** on the **Level Select** screen |
| Quick-Launch Unlocked Level | `1` – `5` on the **Level Select** screen |
| Live Physics Tuning Panel | `~` (backtick) during gameplay |
| Erase Saved Progress | Press `R` twice on Title Screen (or use Title **Settings**) |

*Touch devices automatically display on-screen virtual movement and jump controls.*

---

## Levels & Campaign Progression

Completing any stage unlocks the next stage automatically and saves best score and coin records to `localStorage` (`decodify.save.v1`).

| ID | Level Name | Theme | Highlights, Secrets & Progression |
| :---: | :--- | :---: | :--- |
| **1-1** | **Forgotten Meadow** | `meadow` | Introductory emerald ruins with NPC **Elder Moss**, teaching movement, Echo Jump, springs, spike gaps, and enemy stomping. |
| **1-2** | **The Toolkit** | `dusk` | Twilight ruins introducing NPC **Keeper**, moving platform lifts, spring chains, and multi-tier coin routes. |
| **1-3** | **Crystal Caverns** | `cave` | Bioluminescent underground cavern featuring NPCs **Lyra** & **Orrin**, upper/lower branching paths, **3 hidden Code Shards**, and the first **Corrupted Guardian** ambush. |
| **1-4** | **Corrupted Temple** | `dusk` | Vertical corrupted sanctum with NPC **Vesper**, high bell-tower secret vault, **3 hidden Code Shards**, moving lifts over spike pits, and **4 Corrupted Guardians**. |
| **1-5** | **The Final Code** | `core` | Four-section finale at the Corrupted Core: NPC **Cipher**, **4 Disappearing Phase Platforms**, **2 Moving Corrupted Saws**, **3 hidden Code Shards**, the **3-Phase Code Guardian** boss arena, Core Seal purification, and the **`THE LOST CODE RESTORED`** ending screen. |

---

## Original Gameplay Mechanics & Entities

### 1. Echo Jump (`EchoPlayer` + `EchoJumpState`)
- Extends `Player` via its `tryAirJump()` hook (`src/content/player.ts`, `src/entities/EchoJumpState.ts`).
- Grants **one mid-air jump** (`0.92×` primary jump velocity) accompanied by a cyan holographic afterimage, expanding pulse ring, particle burst, synthesized chime, and live `ECHO ◆` HUD status indicator.
- Automatically resets upon touching solid ground—and **recharges mid-air** whenever the player collects a **Code Shard**.

### 2. Code Shards (`code.shard`)
- Original diamond crystal collectible (`src/entities/CodeShard.ts`) hidden along high-skill platforming routes in Levels `1-3`, `1-4`, and `1-5` (`3` per stage).
- Awards **`+100` bonus points**, recharges Echo Jump mid-air for chained aerial platforming, updates the HUD shard counter (`X/3`), and refreshes nearby NPC context.

### 3. Corrupted Guardian (`enemy.guardian`)
- Original armored sentinel (`src/entities/enemies/CorruptedGuardian.ts`, `GuardianBrain.ts`) extending `Enemy`.
- Patrols platforms with ledge detection so it never walks blindly into pits; locks onto nearby players on the same elevation with a `!` telegraph pause before surging horizontally across the platform.
- Protected by a crimson **Corruption Shield** requiring **2 stomps**: the first stomp shatters its armor (`+50` pts, brief stagger window) and increases patrol speed; the second stomp defeats it (`+200` pts).

### 4. Disappearing Phase Platforms & Moving Corrupted Saws (`platform.disappearing`, `hazard.moving`)
- **Disappearing Phase Platforms** (`src/entities/DisappearingPlatform.ts`): Holographic 2-tile bridges in Level 5 that enter a rapid cyan/violet warning flicker upon player contact (`~700 ms`), phase out completely (`~1500 ms`), and re-materialize cleanly.
- **Moving Corrupted Saws** (`src/entities/MovingHazard.ts`): Rotating crimson-violet energy blades patrolling horizontal and vertical vectors across Echo Jump gauntlets.

### 5. Final Boss: Code Guardian (`boss.codeGuardian`)
- 6-HP, 3-phase final boss (`src/entities/enemies/CodeGuardian.ts`, `CodeGuardianBrain.ts`) guarding the Core Purification Beacon in Level 5:
  - **Core Seal:** Locks the level's `Goal` beacon behind a crimson barrier while alive; defeating the boss shatters the seal and restores the beacon.
  - **Phase 1 (HP 6–5):** Arena patrol (`74 px/s`) + telegraphed bidirectional **Ground Shockwaves**.
  - **Phase 2 — Overclock (HP 4–3):** Faster movement (`106 px/s`) + telegraphed 2-orb **Aimed Energy Projectile Volleys** + faster shockwave cadence.
  - **Phase 3 — Core Critical (HP 2–1):** High-speed movement (`136 px/s`) + **Combination Attacks** (simultaneous ground shockwaves and mid-air horizontal energy orbs) + telegraphed **Outer-Arena Floor Corruption** narrowing safe floor space.
  - **Anti-Exploit Ward Shield:** Each stomp activates a visible `1100 ms` cyan ward shield and `520 ms` player bounce-grace window, preventing infinite pogo-stomp exploits while keeping tactical aerial combat fair.

---

## Optional AI Track: Adaptive NPC Dialogue & Offline Fallback

### How It Works (`src/ai/dialogue.ts` + `src/ai/client.ts`)
- On level start (and after collecting a Code Shard), `GameScene` triggers `hydrateLevelNpcs()` **asynchronously in the background**—never blocking scene initialization or the 60 FPS game loop.
- Builds a compact context prompt incorporating the **NPC's name and personality** (`Elder Moss`, `Keeper`, `Lyra`, `Orrin`, `Vesper`, `Cipher`), **current level & theme**, **detected level hazards/entities**, **player respawn count & remaining lives**, and **collected Code Shards**.
- Sanitization (`sanitizeDialogueLines()`) strips markdown, speaker prefixes, quotes, code fences, and meta-commentary, rejecting malformed or overly short responses before updating the NPC (`setLines(lines, 'ai')`, indicated by a cyan **`✦ AI`** badge on the dialogue plaque).

### Optional Local AI Setup (`.env.local`)
No API keys are hardcoded anywhere in source code, and `.env.local` is gitignored. To enable live AI dialogue during `npm run dev`, copy `.env.example` to `.env.local`:

**Option A — Local FreeLLMAPI Gateway (`http://localhost:3001`):**
```dotenv
VITE_AI_BASE_URL=/llm/v1
VITE_AI_API_KEY=your-unified-key
VITE_AI_MODEL=auto
FREELLMAPI_URL=http://localhost:3001
```

**Option B — Any OpenAI-Compatible `/v1` Provider (e.g., Groq):**
```dotenv
VITE_AI_BASE_URL=/llm/v1
VITE_AI_API_KEY=your-provider-api-key
VITE_AI_MODEL=qwen/qwen3.8-27b
FREELLMAPI_URL=https://api.groq.com/openai
```

### Offline Fallback Proof
Gameplay is **100% independent of AI availability**:
1. Every NPC across all 5 levels (`1-1.json` through `1-5.json`) ships with hand-authored, stage-specific dialogue lines loaded synchronously at spawn (`dialogueSource: 'fallback'`).
2. `src/ai/client.ts` enforces a timeout and catches all network errors, CORS blocks, HTTP `4xx`/`5xx` statuses, and invalid responses, returning `null` without throwing.
3. On any gateway failure, `src/ai/dialogue.ts` activates a `45 s` offline backoff cooldown (avoiding repeated requests against an unreachable port) and preserves authored lines seamlessly.
4. In static production bundles (`npm run build` / `dist/`), `isAiGatewayConfigured()` automatically skips dev-only relative `/llm` proxy requests unless a real production gateway URL is configured—guaranteeing **zero 404 console errors** in offline static deployments.

---

## Project Structure

```text
src/
  main.ts                               Phaser 3 config & scene registration
  types.ts                              Shared Phaser-free types (LevelDef, ThemeName, GameEvents)
  ai/
    client.ts                           OpenAI-compatible client (ask, askJson, askLines)
    dialogue.ts                         Context-aware NPC prompt builder, sanitizer, cache & fallback
  config/                               Canvas dimensions, depth layers, physics tuning, 4 realm themes
  core/
    EventBus.ts                         Typed cross-scene event bus
    Registry.ts                         Data-driven entity factory registry
    textures.ts                         Procedural pixel-art sprites & themed tilesets
    background.ts                       Multi-layer parallax realm backgrounds & particles
    animations.ts                       Hero, enemy, collectible & boss sprite animations
    sfx.ts                              Procedural Web Audio synthesizer (SFX + realm music + mute)
  content/
    player.ts                           EchoPlayer subclass (Echo Jump + holographic VFX)
    index.ts                            Built-in & custom entity registrations
  entities/
    Player.ts, EchoJumpState.ts         Platformer movement, coyote time, jump buffer, Echo Jump state
    CodeShard.ts, Coin.ts, Goal.ts      Collectibles & Core Purification Beacon
    Npc.ts                              RPG dialogue plaque with fallback & ✦ AI indicator
    DisappearingPlatform.ts             Timed holographic phase platform
    MovingHazard.ts, MovingPlatform.ts  Corrupted saw hazard & moving platform lift
    Enemy.ts                            Base stompable enemy contract
    enemies/
      Walker.ts                         Basic patrol enemy
      GuardianBrain.ts                  Phaser-free 2-stomp Corrupted Guardian state machine
      CorruptedGuardian.ts              Armored charging sentinel entity
      CodeGuardianBrain.ts              Phaser-free 3-phase Final Boss state machine
      CodeGuardian.ts                   3-phase Final Boss entity & Core Seal controller
  levels/
    worlds.ts                           World & 5-level progression registry (1-1 through 1-5)
    world1/1-1.json .. 1-5.json         5 validated level definitions
  scenes/                               Boot/Title, LevelSelect, Game, HUD, Pause, Result/Victory
  systems/                              InputManager, SaveManager, GameState, LevelManager
  ui/                                   Button, TuningPanel (~), TouchControls
  utils/                                Math helpers & level JSON validator
scripts/
  validate-levels.ts                    Validates all level JSON schemas, bounds & entity placements
  verify-submission.ts                  Pre-submission gate (identity, secret scan, validate, tsc, test, build)
tests/
  unit/                                 7 Vitest suites (43 unit tests)
  e2e/smoke.spec.ts                     Playwright browser smoke & progression test
```

---

## Scripts & Verification

Run `npm run check` before submitting—it verifies the **Decodify** identity across `package.json`, `index.html`, `README.md`, and `BootScene.ts`, scans `src/` for hardcoded API keys, validates all 5 level JSONs, type-checks TypeScript, runs all 43 unit tests, and builds the production bundle.

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server with hot reload & optional `/llm` AI proxy |
| `npm run check` | Full submission gate: identity check, secret scan, `validate`, `typecheck`, `test`, and `build` |
| `npm run validate` | Validate all 5 level JSON files (`0` errors, `0` warnings) |
| `npm run typecheck` | Run TypeScript compiler check (`tsc --noEmit`) |
| `npm test` | Run all 43 Vitest unit tests across 7 test files |
| `npm run build` | Type-check and build portable static bundle into `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |
| `npm run test:e2e` | Run Playwright E2E suite (`npx playwright install chromium` once if needed) |

---

## Credits & Licensing

- **Base Engine & Starter Architecture:** Official **Decodify** Phaser 3 + TypeScript Starter Kit (*Decode December Online Preliminary Hackathon*).
- **Custom Visuals & Pixel Art:** 100% original procedural HTML5 Canvas pixel-art textures and parallax scenery generated at runtime in `src/core/textures.ts` and `src/core/background.ts` (plus starter kit example assets in `public/assets/`).
- **Audio & Music:** 100% original real-time Web Audio API procedural chiptune compositions and synthesized sound effects authored in `src/core/sfx.ts` (zero external copyrighted audio files).
- **Libraries:** [Phaser 3.90](https://phaser.io/) (MIT), TypeScript, Vite, Vitest, and Playwright.
