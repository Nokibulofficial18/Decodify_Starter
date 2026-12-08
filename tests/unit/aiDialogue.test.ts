import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildNpcDialoguePrompt,
  extractEnvironmentFeatures,
  hydrateLevelNpcs,
  hydrateNpcDialogue,
  isAiGatewayConfigured,
  resetDialogueCache,
  sanitizeDialogueLines,
  type NpcLike,
  type PlayerProgressSnapshot,
} from '@/ai/dialogue';
import type { DialogueSource } from '@/entities/Npc';
import { getLevel } from '@/levels/worlds';

interface MockNpc extends NpcLike {
  lines: string[];
  source: DialogueSource;
}

function createMockNpc(
  name: string,
  fallbackLines: string[],
  personality?: string,
): MockNpc {
  return {
    npcName: name,
    personality,
    fallbackLines,
    lines: [...fallbackLines],
    source: 'fallback',
    active: true,
    setLines(next: string[], source: DialogueSource = 'ai') {
      this.lines = [...next];
      this.source = source;
    },
  };
}

const baseProgress: PlayerProgressSnapshot = {
  lives: 2,
  levelDeaths: 1,
  levelShards: 2,
  levelTotalShards: 3,
  coins: 14,
};

describe('AI-powered adaptive NPC dialogue (src/ai/dialogue.ts + src/ai/client.ts)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetDialogueCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('extracts level environment features and builds context-aware prompts', () => {
    const caverns = getLevel('1-3')!;
    const features = extractEnvironmentFeatures(caverns);

    expect(features).toContain('bounce springs');
    expect(features).toContain('spike hazards');
    expect(features).toContain('moving platform lifts');
    expect(features).toContain('hidden glowing Code Shards');
    expect(features).toContain('armored 2-stomp Corrupted Guardians');

    const prompt = buildNpcDialoguePrompt({
      npcName: 'Lyra',
      personality: 'curious crystal geologist',
      levelId: caverns.id,
      levelName: caverns.name,
      theme: caverns.theme ?? 'cave',
      environmentFeatures: features,
      progress: baseProgress,
    });

    expect(prompt).toContain('Lyra (curious crystal geologist)');
    expect(prompt).toContain('"Crystal Caverns" (1-3)');
    expect(prompt).toContain('subterranean crystal caverns');
    expect(prompt).toContain('respawned after 1 fall(s) with 2 life/lives left');
    expect(prompt).toContain('Code Shards recovered here: 2/3');
  });

  it('sanitizes noisy model lines and rejects invalid/short responses', () => {
    const cleaned = sanitizeDialogueLines(
      [
        'Sure! Here are three lines:',
        'Lyra: "Two shards hum in your pack—one still hides above!"',
        '**Mind the Corrupted Guardians** near the crystal terrace.',
        '"Use your Echo Jump over the spike trough."',
        'Extra fourth line ignored.',
      ],
      'Lyra',
    );

    expect(cleaned).toEqual([
      'Two shards hum in your pack—one still hides above!',
      'Mind the Corrupted Guardians near the crystal terrace.',
      'Use your Echo Jump over the spike trough.',
    ]);

    expect(sanitizeDialogueLines(['```json', '{"bad": true}', '```'], 'Lyra')).toBeNull();
    expect(sanitizeDialogueLines(['Only one valid line here.'], 'Lyra')).toBeNull();
    expect(sanitizeDialogueLines(null, 'Lyra')).toBeNull();
  });

  it('AI-enabled mode: calls src/ai/client.ts (/llm/v1/chat/completions) and upgrades NPC lines', async () => {
    const temple = getLevel('1-4')!;
    const npc = createMockNpc(
      'Vesper',
      ['Default line one.', 'Default line two.'],
      'solemn temple watcher',
    );

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe('/llm/v1/chat/completions');
      expect(init?.method).toBe('POST');
      const body = JSON.parse(String(init?.body)) as {
        messages: Array<{ role: string; content: string }>;
      };
      expect(body.messages[1]?.content).toContain('Corrupted Temple');
      expect(body.messages[1]?.content).toContain('solemn temple watcher');

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: [
                  '1. Shadows stir along the shattered sanctum bridge.',
                  '2. Two Code Shards resonate—seek the bell-tower spire for the last.',
                  '3. Bait each Guardian charge before you strike from above.',
                ].join('\n'),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const status = await hydrateNpcDialogue(npc, temple, baseProgress);
    expect(status).toBe('ai');
    expect(npc.source).toBe('ai');
    expect(npc.lines).toEqual([
      'Shadows stir along the shattered sanctum bridge.',
      'Two Code Shards resonate—seek the bell-tower spire for the last.',
      'Bait each Guardian charge before you strike from above.',
    ]);
    expect(fetchMock).toHaveBeenCalledOnce();

    // Repeated call with same context serves from cache without redundant network call
    const secondNpc = createMockNpc('Vesper', ['Fallback.'], 'solemn temple watcher');
    const cachedStatus = await hydrateNpcDialogue(secondNpc, temple, baseProgress);
    expect(cachedStatus).toBe('cached');
    expect(secondNpc.lines).toEqual(npc.lines);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('Offline mode: preserves predefined fallback lines on network failure, HTTP 500, or timeout', async () => {
    const caverns = getLevel('1-3')!;
    const authored = ['Authored cave hint 1.', 'Authored cave hint 2.'];
    const lyra = createMockNpc('Lyra', authored);
    const orrin = createMockNpc('Orrin', ['Orrin fallback 1.', 'Orrin fallback 2.']);

    const fetchMock = vi.fn(async () => {
      throw new TypeError('fetch failed: ECONNREFUSED');
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await hydrateLevelNpcs([lyra, orrin], caverns, baseProgress);

    // Neither NPC crashes or loses its authored lines, and offline backoff skips hammering the dead port
    expect(lyra.source).toBe('fallback');
    expect(lyra.lines).toEqual(authored);
    expect(orrin.source).toBe('fallback');
    expect(orrin.lines).toEqual(['Orrin fallback 1.', 'Orrin fallback 2.']);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('guards against late AI responses arriving after a scene restart destroys the NPC', async () => {
    const caverns = getLevel('1-3')!;
    const npc = createMockNpc('Lyra', ['Safe fallback 1.', 'Safe fallback 2.']);

    const status = await hydrateNpcDialogue(npc, caverns, baseProgress, async () => {
      // Simulate player pressing R (restart) while the LLM request is in flight
      npc.active = false;
      return ['Late AI line one.', 'Late AI line two.', 'Late AI line three.'];
    });

    expect(status).toBe('fallback');
    expect(npc.source).toBe('fallback');
    expect(npc.lines).toEqual(['Safe fallback 1.', 'Safe fallback 2.']);
  });

  it('disables dev-only /llm proxy path in static PROD bundles while keeping real gateways enabled', () => {
    expect(isAiGatewayConfigured({ PROD: false, VITE_AI_BASE_URL: '/llm' })).toBe(true);
    expect(isAiGatewayConfigured({ PROD: true, VITE_AI_BASE_URL: '' })).toBe(false);
    expect(isAiGatewayConfigured({ PROD: true, VITE_AI_BASE_URL: '/llm' })).toBe(false);
    expect(isAiGatewayConfigured({ PROD: true, VITE_AI_BASE_URL: '/api/ai' })).toBe(true);
    expect(
      isAiGatewayConfigured({ PROD: true, VITE_AI_BASE_URL: 'https://gateway.example.com/v1' }),
    ).toBe(true);
  });
});
