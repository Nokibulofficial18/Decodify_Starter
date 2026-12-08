import { beforeEach, describe, expect, it } from 'vitest';
import { resolveTheme } from '@/config/theme';
import { bus } from '@/core/EventBus';
import { sfx } from '@/core/sfx';
import { EchoJumpState } from '@/entities/EchoJumpState';
import { GuardianBrain } from '@/entities/enemies/GuardianBrain';
import { allLevels } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { validateLevel } from '@/utils/validateLevel';
import type { GameEvents } from '@/types';

describe('EchoJumpState (Echo Jump mechanic)', () => {
  it('allows exactly one air jump while airborne and resets on landing', () => {
    const echo = new EchoJumpState(1);
    expect(echo.available).toBe(true);

    // Spend air jump while airborne
    expect(echo.tryConsume()).toBe(true);
    expect(echo.available).toBe(false);
    expect(echo.tryConsume()).toBe(false);

    // Still airborne -> remains spent
    expect(echo.syncGround(false)).toBe(false);
    expect(echo.available).toBe(false);

    // Landing restores the Echo Jump
    expect(echo.syncGround(true)).toBe(true);
    expect(echo.available).toBe(true);
    expect(echo.syncGround(true)).toBe(false);
  });

  it('supports mid-air Code Shard recharge without exceeding max charges', () => {
    const echo = new EchoJumpState(1);
    expect(echo.refill()).toBe(false);

    echo.tryConsume();
    expect(echo.available).toBe(false);
    expect(echo.refill()).toBe(true);
    expect(echo.remaining).toBe(1);
  });
});

describe('GameState Code Shard tracking and HUD events', () => {
  beforeEach(() => {
    bus.clear();
    gameState.reset();
  });

  it('awards bonus points and emits shards:changed and score:changed events', () => {
    const shardPayloads: Array<GameEvents['shards:changed']> = [];
    const scores: number[] = [];

    bus.on('shards:changed', (payload) => shardPayloads.push(payload));
    bus.on('score:changed', ({ score }) => scores.push(score));

    gameState.startRun('1-3');
    gameState.startLevel('1-3', 3);
    gameState.addShard(100);

    expect(gameState.shards).toBe(1);
    expect(gameState.levelShards).toBe(1);
    expect(gameState.score).toBe(100);
    expect(shardPayloads).toEqual([{ shards: 1, levelShards: 1, levelTotalShards: 3 }]);
    expect(scores).toEqual([100]);

    // Advancing to the next level preserves run shards/score but resets per-level counters
    gameState.startLevel('1-4', 3);
    expect(gameState.shards).toBe(1);
    expect(gameState.levelShards).toBe(0);
    expect(gameState.levelTotalShards).toBe(3);
  });
});

describe('GuardianBrain (Corrupted Guardian enemy)', () => {
  it('patrols solid terrain and turns around at walls and ledges', () => {
    const brain = new GuardianBrain({ patrolSpeed: 50 });

    const normal = brain.step({
      time: 0,
      selfX: 200,
      selfY: 100,
      blockedLeft: false,
      blockedRight: false,
      hasGroundAhead: () => true,
    });
    expect(normal.state).toBe('patrol');
    expect(normal.velocityX).toBe(-50);

    const wallTurn = brain.step({
      time: 16,
      selfX: 190,
      selfY: 100,
      blockedLeft: true,
      blockedRight: false,
      hasGroundAhead: () => true,
    });
    expect(wallTurn.dir).toBe(1);
    expect(wallTurn.velocityX).toBe(50);

    const ledgeTurn = brain.step({
      time: 32,
      selfX: 240,
      selfY: 100,
      blockedLeft: false,
      blockedRight: false,
      hasGroundAhead: (dir) => dir < 0,
    });
    expect(ledgeTurn.dir).toBe(-1);
    expect(ledgeTurn.velocityX).toBe(-50);
  });

  it('telegraphs before charging a nearby player and brakes safely at ledges', () => {
    const brain = new GuardianBrain({
      patrolSpeed: 50,
      chargeSpeed: 130,
      telegraphMs: 200,
      chargeMs: 600,
    });

    const lockOn = brain.step({
      time: 100,
      selfX: 200,
      selfY: 100,
      blockedLeft: false,
      blockedRight: false,
      hasGroundAhead: () => true,
      player: { x: 320, y: 105, dead: false },
    });
    expect(lockOn.state).toBe('telegraph');
    expect(lockOn.enteredTelegraph).toBe(true);
    expect(lockOn.dir).toBe(1);
    expect(lockOn.velocityX).toBe(0);

    // After telegraph duration elapses, surges into charge
    const surge = brain.step({
      time: 310,
      selfX: 200,
      selfY: 100,
      blockedLeft: false,
      blockedRight: false,
      hasGroundAhead: () => true,
      player: { x: 320, y: 105, dead: false },
    });
    expect(surge.state).toBe('charge');
    expect(surge.enteredCharge).toBe(true);
    expect(surge.velocityX).toBe(130);

    // Reaching a cliff edge cancels the charge safely into cooldown
    const cliffBrake = brain.step({
      time: 450,
      selfX: 290,
      selfY: 100,
      blockedLeft: false,
      blockedRight: false,
      hasGroundAhead: (dir) => dir < 0,
    });
    expect(cliffBrake.state).toBe('cooldown');
    expect(cliffBrake.dir).toBe(-1);
  });

  it('absorbs first stomp with armor, protects bouncing player during stagger, and dies on second stomp', () => {
    const brain = new GuardianBrain({ armorHits: 2, staggerMs: 450, patrolSpeed: 50, enragedPatrolSpeed: 75 });
    expect(brain.armored).toBe(true);
    expect(brain.canHurtPlayer(1000)).toBe(true);

    // First stomp shatters armor
    expect(brain.onStomped(1000)).toBe('damaged');
    expect(brain.armored).toBe(false);
    expect(brain.canHurtPlayer(1100)).toBe(false);
    expect(brain.onStomped(1100)).toBe('ignored');

    // After stagger expires, patrols faster while unarmored
    const unarmoredStep = brain.step({
      time: 1900,
      selfX: 200,
      selfY: 100,
      blockedLeft: false,
      blockedRight: false,
      hasGroundAhead: () => true,
    });
    expect(Math.abs(unarmoredStep.velocityX)).toBe(75);
    expect(brain.canHurtPlayer(1900)).toBe(true);

    // Second stomp defeats the Guardian
    expect(brain.onStomped(2000)).toBe('killed');
    expect(brain.canHurtPlayer(2000)).toBe(false);
  });
});

describe('New levels integrate Code Shards and Corrupted Guardians cleanly', () => {
  it('validates all registered levels and confirms custom entities in 1-3 and 1-4', () => {
    const levels = allLevels();
    expect(levels.map((l) => l.id)).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5']);

    for (const level of levels) {
      const result = validateLevel(level, level.id);
      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
    }

    for (const id of ['1-3', '1-4']) {
      const level = levels.find((l) => l.id === id)!;
      const types = new Set((level.objects ?? []).map((o) => o.type));
      expect(types.has('code.shard')).toBe(true);
      expect(types.has('enemy.guardian')).toBe(true);
    }
  });

  it('resolves distinct pixel-art fantasy realm themes and keeps audio safe in headless environments', () => {
    expect(resolveTheme('meadow').style).toBe('meadow');
    expect(resolveTheme('cave').style).toBe('crystal');
    expect(resolveTheme('dusk').style).toBe('temple');
    expect(resolveTheme('core').style).toBe('core');

    const mutedEvents: boolean[] = [];
    const off = bus.on('audio:muted', ({ muted }) => mutedEvents.push(muted));

    // Safe no-ops when Web Audio is absent in Node
    expect(() => sfx.play('jump')).not.toThrow();
    expect(() => sfx.startMusic('cave')).not.toThrow();

    const toggled = sfx.toggleMute();
    expect(mutedEvents).toEqual([toggled]);
    sfx.toggleMute();
    off();
    sfx.stopMusic();
  });
});
