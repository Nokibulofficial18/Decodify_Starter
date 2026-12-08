import { askLines, type AskOptions } from '@/ai/client';
import type { DialogueSource } from '@/entities/Npc';
import type { LevelDef, ThemeName } from '@/types';

/**
 * Adaptive AI-powered NPC dialogue service built on `src/ai/client.ts`.
 *
 * Guarantees:
 *  - Never blocks scene creation or the game loop.
 *  - Uses `askLines` against the configured `/llm/v1` or `VITE_AI_BASE_URL` endpoint.
 *  - Validates and sanitizes model lines before touching any NPC.
 *  - Preserves predefined JSON lines on timeout, offline gateway, or malformed output.
 *  - Checks `npc.active` before applying late responses so scene restarts are safe.
 */

export interface NpcLike {
  readonly npcName: string;
  readonly personality?: string;
  readonly fallbackLines: readonly string[];
  active: boolean;
  setLines(lines: string[], source?: DialogueSource): void;
}

export interface PlayerProgressSnapshot {
  lives: number;
  levelDeaths: number;
  levelShards: number;
  levelTotalShards: number;
  coins: number;
}

export interface NpcDialogueContext {
  npcName: string;
  personality: string;
  levelId: string;
  levelName: string;
  theme: ThemeName;
  environmentFeatures: string[];
  progress: PlayerProgressSnapshot;
}

export type LineRequester = (prompt: string, options?: AskOptions) => Promise<string[] | null>;

const BUILTIN_PERSONALITIES: Record<string, string> = {
  'elder moss':
    'warm, wise meadow guardian welcoming the hero to the Forgotten Meadow and teaching Echo Jump and stomping',
  keeper: 'cheerful workshop tinkerer who maintains springs, moving platforms, and contraptions',
  lyra: 'curious crystal geologist and signal tracker studying glowing Code Shards in deep caves',
  orrin: 'pragmatic, dry-witted rift scout stationed past the subterranean chasm to guide explorers',
  vesper: 'solemn, mysterious sanctum watcher guarding fractured temple pathways and crypt secrets',
  archon: 'ancient, encouraging core custodian tending the temple purification beacon',
  cipher: 'resolute last sentinel at the Corrupted Core guiding the hero against the Code Guardian',
};

const THEME_DESCRIPTIONS: Record<ThemeName, string> = {
  meadow: 'overgrown sunlit digital meadow with grassy ledges',
  cave: 'echoing subterranean crystal caverns with stalactite vaults and deep chasms',
  dusk: 'twilight-lit ancient corrupted temple with stone pillars and shifting sanctums',
  core: 'dark digital fortress at the Corrupted Core pulsing with cyan and violet energy portals',
};

export const NPC_SYSTEM_PROMPT = [
  'You write short in-character NPC speech bubble lines for a 2D platformer game called Decodify.',
  'Strict rules:',
  '- Reply with exactly 3 lines separated by newlines.',
  '- Maximum 12 words per line.',
  '- Match the NPC personality, current environment, and player situation.',
  '- Plain text only: no quotes, no speaker name prefixes, no numbering, no markdown.',
].join('\n');

const MAX_LINE_CHARS = 92;
const OFFLINE_BACKOFF_MS = 15_000;

const dialogueCache = new Map<string, string[]>();
let offlineUntil = 0;

export function resolveNpcPersonality(npcName: string, explicit?: string): string {
  if (explicit && explicit.trim().length > 0) return explicit.trim();
  const key = npcName.trim().toLowerCase();
  return (
    BUILTIN_PERSONALITIES[key] ??
    'friendly inhabitant of a corrupted digital world guiding an explorer restoring lost code'
  );
}

export function extractEnvironmentFeatures(level: LevelDef): string[] {
  const features: string[] = [];
  const types = new Set((level.objects ?? []).map((obj) => obj.type));
  const mapChars = new Set(level.map.join(''));

  for (const [char, kind] of Object.entries(level.legend)) {
    if (!mapChars.has(char)) continue;
    if (kind === 'spring') features.push('bounce springs');
    if (kind === 'spike') features.push('spike hazards');
  }

  if (types.has('platform.moving')) features.push('moving platform lifts');
  if (types.has('platform.disappearing')) features.push('phasing disappearing platforms');
  if (types.has('hazard.moving')) features.push('patrolling corrupted energy saws');
  if (types.has('code.shard')) features.push('hidden glowing Code Shards');
  if (types.has('boss.codeGuardian')) features.push('the 3-phase Code Guardian final boss');
  else if (types.has('enemy.guardian')) features.push('armored 2-stomp Corrupted Guardians');
  else if (types.has('enemy.walker')) features.push('patrolling corrupted walkers');

  return features;
}

export function buildNpcDialoguePrompt(ctx: NpcDialogueContext): string {
  const envSetting = THEME_DESCRIPTIONS[ctx.theme] ?? THEME_DESCRIPTIONS.meadow;
  const featureList =
    ctx.environmentFeatures.length > 0
      ? ctx.environmentFeatures.join(', ')
      : 'platforms and hazards';

  const { lives, levelDeaths, levelShards, levelTotalShards, coins } = ctx.progress;

  const statusParts: string[] = [];
  if (levelDeaths === 0) {
    statusParts.push(`first attempt on this stage with ${lives} lives`);
  } else {
    statusParts.push(`respawned after ${levelDeaths} fall(s) with ${lives} life/lives left`);
  }

  if (levelTotalShards > 0) {
    statusParts.push(`Code Shards recovered here: ${levelShards}/${levelTotalShards}`);
  }
  if (coins > 0) {
    statusParts.push(`coins gathered: ${coins}`);
  }

  return [
    `NPC: ${ctx.npcName} (${ctx.personality}).`,
    `Level: "${ctx.levelName}" (${ctx.levelId}), setting: ${envSetting}.`,
    `Nearby elements: ${featureList}.`,
    `Player status: ${statusParts.join('; ')}.`,
    'Write 3 short in-character dialogue lines (max 12 words each) reacting to the setting and player status.',
  ].join('\n');
}

/**
 * Validate and clean raw lines from the LLM so prose dumps, code fences,
 * meta-commentary, or overly long lines never break speech bubble layout.
 */
export function sanitizeDialogueLines(
  rawLines: string[] | null | undefined,
  npcName: string,
): string[] | null {
  if (!Array.isArray(rawLines) || rawLines.length === 0) return null;

  const escapedName = npcName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const speakerPrefix = new RegExp(`^${escapedName}\\s*:\\s*`, 'i');
  const metaPattern =
    /^(?:sure[!,.]?|certainly[!,.]?|here(?:'s| are)\b|as an ai\b|```|[{[\]}]$)/i;

  const cleaned: string[] = [];

  for (const raw of rawLines) {
    if (typeof raw !== 'string') continue;
    let line = raw
      .replace(/[*_`~]/g, '')
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!line || line.startsWith('```') || metaPattern.test(line)) continue;

    line = line
      .replace(speakerPrefix, '')
      .replace(/^["'“”‘’]+|["'“”‘’]+$/g, '')
      .trim();

    if (line.length < 3) continue;
    if (/^[{}[\]]/.test(line)) continue;

    if (line.length > MAX_LINE_CHARS) {
      const slice = line.slice(0, MAX_LINE_CHARS - 1);
      const lastSpace = slice.lastIndexOf(' ');
      line = `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`;
    }

    cleaned.push(line);
    if (cleaned.length >= 3) break;
  }

  return cleaned.length >= 2 ? cleaned : null;
}

/**
 * In a static production bundle (`vite build` / `vite preview`), Vite's `/llm`
 * dev proxy does not exist. Avoid firing guaranteed-404 relative `/llm` POSTs
 * unless `VITE_AI_BASE_URL` points to a real deployed gateway endpoint.
 */
export function isAiGatewayConfigured(
  metaEnv: { PROD?: boolean; VITE_AI_BASE_URL?: string } | undefined = import.meta.env,
): boolean {
  if (metaEnv?.PROD) {
    const baseUrl = String(metaEnv.VITE_AI_BASE_URL ?? '').trim();
    if (!baseUrl || baseUrl === '/llm' || baseUrl.startsWith('/llm/')) {
      return false;
    }
  }
  return true;
}

function cacheKey(ctx: NpcDialogueContext): string {
  const deathBucket = Math.min(2, ctx.progress.levelDeaths);
  return `${ctx.levelId}::${ctx.npcName.toLowerCase()}::d${deathBucket}::s${ctx.progress.levelShards}`;
}

/**
 * Request adaptive dialogue for a single NPC and apply it asynchronously if valid.
 * Returns `'ai'` when AI lines were applied, `'cached'` when served from session
 * cache, or `'fallback'` when predefined lines were kept.
 */
export async function hydrateNpcDialogue(
  npc: NpcLike,
  level: LevelDef,
  progress: PlayerProgressSnapshot,
  requester: LineRequester = askLines,
): Promise<'ai' | 'cached' | 'fallback'> {
  if (!npc.active) return 'fallback';

  const ctx: NpcDialogueContext = {
    npcName: npc.npcName,
    personality: resolveNpcPersonality(npc.npcName, npc.personality),
    levelId: level.id,
    levelName: level.name,
    theme: level.theme ?? 'meadow',
    environmentFeatures: extractEnvironmentFeatures(level),
    progress,
  };

  const key = cacheKey(ctx);
  const cached = dialogueCache.get(key);
  if (cached) {
    if (npc.active) npc.setLines(cached, 'ai');
    return 'cached';
  }

  if (requester === askLines && !isAiGatewayConfigured()) {
    return 'fallback';
  }

  if (Date.now() < offlineUntil) {
    return 'fallback';
  }

  const prompt = buildNpcDialoguePrompt(ctx);
  const raw = await requester(prompt, {
    system: NPC_SYSTEM_PROMPT,
    temperature: 0.75,
  });

  if (raw === null) {
    offlineUntil = Date.now() + OFFLINE_BACKOFF_MS;
    return 'fallback';
  }

  const valid = sanitizeDialogueLines(raw, npc.npcName);
  if (!valid) return 'fallback';

  dialogueCache.set(key, valid);
  if (!npc.active) return 'fallback';

  npc.setLines(valid, 'ai');
  return 'ai';
}

/**
 * Fire-and-forget hydration for all NPCs in a level. If the first request
 * discovers an offline gateway, subsequent NPCs stay on their predefined
 * fallback lines without redundant failed requests.
 */
export async function hydrateLevelNpcs(
  npcs: Iterable<NpcLike>,
  level: LevelDef,
  progress: PlayerProgressSnapshot,
  requester: LineRequester = askLines,
): Promise<void> {
  for (const npc of npcs) {
    if (!npc.active) continue;
    await hydrateNpcDialogue(npc, level, progress, requester);
  }
}

/** Clear cached lines and offline backoff (used by tests and fresh runs). */
export function resetDialogueCache(): void {
  dialogueCache.clear();
  offlineUntil = 0;
}
