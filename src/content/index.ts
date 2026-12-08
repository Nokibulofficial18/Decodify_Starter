import { registerEntity } from '@/core/Registry';
import { CodeShard } from '@/entities/CodeShard';
import { Coin } from '@/entities/Coin';
import { DisappearingPlatform } from '@/entities/DisappearingPlatform';
import { Goal } from '@/entities/Goal';
import { MovingHazard } from '@/entities/MovingHazard';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { CodeGuardian } from '@/entities/enemies/CodeGuardian';
import { CorruptedGuardian } from '@/entities/enemies/CorruptedGuardian';
import { Walker } from '@/entities/enemies/Walker';

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    personality: typeof spec.personality === 'string' ? spec.personality : undefined,
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- CUSTOM MECHANICS ___ */

registerEntity('code.shard', (scene, spec) => {
  return new CodeShard(scene, spec.x, spec.y, {
    points: typeof spec.points === 'number' ? spec.points : undefined,
  });
});

registerEntity('enemy.guardian', (scene, spec) => {
  return new CorruptedGuardian(scene, spec.x, spec.y, {
    armorHits: typeof spec.armor === 'number' ? spec.armor : undefined,
  });
});

registerEntity('platform.disappearing', (scene, spec) => {
  return new DisappearingPlatform(scene, spec.x, spec.y, {
    holdMs: typeof spec.holdMs === 'number' ? spec.holdMs : undefined,
    respawnMs: typeof spec.respawnMs === 'number' ? spec.respawnMs : undefined,
  });
});

registerEntity('hazard.moving', (scene, spec) => {
  return new MovingHazard(scene, spec.x, spec.y, {
    dx: typeof spec.dx === 'number' ? spec.dx : 0,
    dy: typeof spec.dy === 'number' ? spec.dy : 0,
    speed: typeof spec.speed === 'number' ? spec.speed : 78,
  });
});

registerEntity('boss.codeGuardian', (scene, spec) => {
  return new CodeGuardian(scene, spec.x, spec.y, {
    maxHp: typeof spec.hp === 'number' ? spec.hp : 6,
    minTileX: typeof spec.minTileX === 'number' ? spec.minTileX : undefined,
    maxTileX: typeof spec.maxTileX === 'number' ? spec.maxTileX : undefined,
  });
});
