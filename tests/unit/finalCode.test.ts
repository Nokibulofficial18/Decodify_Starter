import { describe, expect, it } from 'vitest';
import { extractEnvironmentFeatures } from '@/ai/dialogue';
import { CodeGuardianBrain } from '@/entities/enemies/CodeGuardianBrain';
import { allLevels, getLevel, nextLevel } from '@/levels/worlds';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';
import { validateLevel } from '@/utils/validateLevel';

function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe('Level 5 — The Final Code registration and progression', () => {
  it('is registered as 1-5 after 1-4, validates cleanly, and triggers final completion (!nextLevel)', () => {
    const level5 = getLevel('1-5');
    expect(level5).toBeDefined();
    expect(level5!.name).toBe('The Final Code');
    expect(level5!.theme).toBe('core');

    const validation = validateLevel(level5, '1-5.json');
    expect(validation.errors).toEqual([]);
    expect(validation.warnings).toEqual([]);

    expect(nextLevel('1-4')?.id).toBe('1-5');
    expect(nextLevel('1-5')).toBeUndefined();

    const objectTypes = (level5!.objects ?? []).map((o) => o.type);
    expect(objectTypes).toContain('platform.disappearing');
    expect(objectTypes).toContain('hazard.moving');
    expect(objectTypes).toContain('code.shard');
    expect(objectTypes).toContain('boss.codeGuardian');
    expect(objectTypes).toContain('goal');

    const features = extractEnvironmentFeatures(level5!);
    expect(features).toContain('phasing disappearing platforms');
    expect(features).toContain('patrolling corrupted energy saws');
    expect(features).toContain('the 3-phase Code Guardian final boss');
  });

  it('unlocks through normal progression and via the U judge unlockAll shortcut', () => {
    const save = new SaveManager(memoryStorage());
    expect(save.isUnlocked('1-5')).toBe(false);

    // Normal progression: beating 1-4 unlocks nextLevel('1-4') === '1-5'
    const next = nextLevel('1-4');
    expect(next?.id).toBe('1-5');
    save.unlock(next!.id);
    expect(save.isUnlocked('1-5')).toBe(true);

    // Judge U shortcut after reset
    save.reset();
    expect(save.isUnlocked('1-5')).toBe(false);
    save.unlockAll(allLevels().map((l) => l.id));
    expect(save.snapshot.unlocked).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5']);
  });
});

describe('CodeGuardianBrain — 3-phase final boss combat', () => {
  it('remains dormant until player approaches, then executes Phase 1 ground shockwave', () => {
    const boss = new CodeGuardianBrain({
      maxHp: 6,
      arenaMinX: 1984,
      arenaMaxX: 2752,
      activationRangeX: 500,
    });

    const far = boss.step({
      time: 0,
      selfX: 2400,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 400, y: 450, dead: false },
    });
    expect(far.state).toBe('dormant');

    const wake = boss.step({
      time: 100,
      selfX: 2400,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2100, y: 450, dead: false },
    });
    expect(wake.activatedJustNow).toBe(true);
    expect(wake.phase).toBe(1);

    // Trigger Phase 1 slam telegraph after initial delay
    const telegraph = boss.step({
      time: 1600,
      selfX: 2350,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2100, y: 450, dead: false },
    });
    expect(telegraph.state).toBe('telegraph_slam');

    // Slam completes -> fires ground shockwaves
    const slam = boss.step({
      time: 2100,
      selfX: 2350,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2100, y: 450, dead: false },
    });
    expect(slam.spawnShockwave).toBe(true);
    expect(slam.state).toBe('recover');
  });

  it('prevents pogo infinite-stomp exploits and transitions cleanly across Phases 1 -> 2 -> 3 -> defeat', () => {
    const boss = new CodeGuardianBrain({ maxHp: 6, arenaMinX: 1984, arenaMaxX: 2752 });

    // Hit 1 (HP 6 -> 5, still Phase 1)
    const hit1 = boss.onStomped(1000, 2200);
    expect(hit1).toEqual({ outcome: 'damaged', phaseChanged: false, phase: 1, hp: 5 });
    expect(boss.canHurtPlayer(1200)).toBe(false); // safe bounce grace
    expect(boss.isShielded(1500)).toBe(true);
    // Pogo attempt while ward shield is active is ignored
    expect(boss.onStomped(1500, 2200).outcome).toBe('ignored');

    // Hit 2 (HP 5 -> 4, enters Phase 2!)
    const hit2 = boss.onStomped(2200, 2200);
    expect(hit2).toEqual({ outcome: 'damaged', phaseChanged: true, phase: 2, hp: 4 });

    // Phase 2 fires energy projectile volley
    boss.step({
      time: 2900,
      selfX: 2300,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2100, y: 450, dead: false },
    }); // ends reposition
    const p2Telegraph = boss.step({
      time: 3900,
      selfX: 2300,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2100, y: 450, dead: false },
    });
    expect(p2Telegraph.state).toBe('telegraph_volley');
    const p2Volley = boss.step({
      time: 4350,
      selfX: 2300,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2100, y: 450, dead: false },
    });
    expect(p2Volley.spawnVolley).toBe(true);

    // Hit 3 (HP 4 -> 3) & Hit 4 (HP 3 -> 2, enters Phase 3!)
    expect(boss.onStomped(5500, 2200).hp).toBe(3);
    const hit4 = boss.onStomped(6700, 2200);
    expect(hit4).toEqual({ outcome: 'damaged', phaseChanged: true, phase: 3, hp: 2 });

    // Phase 3 telegraphs outer-edge corruption for 900 ms, then activates reduced safe floor + combo attack
    const p3Warn = boss.step({
      time: 7400,
      selfX: 2350,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2150, y: 450, dead: false },
    });
    expect(p3Warn.edgeCorruptionWarning).toBe(true);
    expect(p3Warn.edgeCorruptionActive).toBe(false);

    const p3ComboStart = boss.step({
      time: 8100,
      selfX: 2350,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2150, y: 450, dead: false },
    });
    expect(p3ComboStart.edgeCorruptionActive).toBe(true);
    expect(p3ComboStart.state).toBe('telegraph_combo');

    const p3ComboWave = boss.step({
      time: 8520,
      selfX: 2350,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2150, y: 450, dead: false },
    });
    expect(p3ComboWave.spawnShockwave).toBe(true);
    expect(p3ComboWave.state).toBe('combo_followup');

    const p3ComboOrb = boss.step({
      time: 8860,
      selfX: 2350,
      selfY: 450,
      blockedLeft: false,
      blockedRight: false,
      player: { x: 2150, y: 450, dead: false },
    });
    expect(p3ComboOrb.spawnComboOrb).toBe(true);

    // Hit 5 (HP 2 -> 1) & Final Hit 6 (HP 1 -> 0 -> killed!)
    expect(boss.onStomped(10_000, 2200).hp).toBe(1);
    const finalBlow = boss.onStomped(11_200, 2200);
    expect(finalBlow).toEqual({ outcome: 'killed', phaseChanged: false, phase: 3, hp: 0 });
    expect(boss.canHurtPlayer(12_000)).toBe(false);
  });
});
