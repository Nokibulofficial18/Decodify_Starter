import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { bus } from '@/core/EventBus';
import { sfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { EchoJumpState } from '@/entities/EchoJumpState';
import { Player } from '@/entities/Player';
import type { GameScene } from '@/scenes/GameScene';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR CHARACTER LIVES HERE                                       │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * The hero sheet is 8 frames of 32×32 in this order:
 *
 *   0 idle | 1 2 3 4 run | 5 jump | 6 fall | 7 hurt
 */
export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * Hero controller extended with **Echo Jump**: one mid-air double jump using
 * `Player.tryAirJump()`, refilled on landing (or mid-air Code Shard pickup),
 * leaving a holographic digital echo and pulse ring behind.
 */
export class EchoPlayer extends Player {
  private readonly echo = new EchoJumpState(1);

  get canEchoJump(): boolean {
    return this.echo.available;
  }

  override update(time: number, delta: number): void {
    if (!this.dead && this.echo.syncGround(this.body.blocked.down)) {
      bus.emit('echo:changed', { available: true });
    }
    super.update(time, delta);
  }

  protected override tryAirJump(): boolean {
    if (!this.echo.tryConsume()) return false;

    this.body.setVelocityY(-TUNING.jumpVelocity * TUNING.echoJumpMultiplier);
    sfx.play('echoJump');
    bus.emit('echo:changed', { available: this.echo.available });
    this.spawnEchoEffect();
    return true;
  }

  /** Restore the Echo Jump mid-air (for example, when collecting a Code Shard). */
  rechargeEchoJump(): boolean {
    const restored = this.echo.refill();
    if (restored) {
      bus.emit('echo:changed', { available: true });
    }
    return restored;
  }

  private spawnEchoEffect(): void {
    // 1. Holographic cyan afterimage ghost of the hero's current pose
    const ghost = this.scene.add
      .sprite(this.x, this.y, this.texture.key, this.frame.name)
      .setFlipX(this.flipX)
      .setTint(0x5ce1e6)
      .setAlpha(0.72)
      .setDepth(DEPTH.player - 1);

    this.scene.tweens.add({
      targets: ghost,
      y: this.y + 10,
      scaleX: 1.24,
      scaleY: 0.84,
      alpha: 0,
      duration: 240,
      ease: 'Quad.easeOut',
      onComplete: () => ghost.destroy(),
    });

    // 2. Expanding digital shockwave ring beneath feet
    const ring = this.scene.add
      .ellipse(this.x, this.y + 12, 16, 7)
      .setStrokeStyle(2, 0x7ef2d0, 0.9)
      .setDepth(DEPTH.effects);

    this.scene.tweens.add({
      targets: ring,
      scaleX: 2.6,
      scaleY: 2.1,
      alpha: 0,
      duration: 220,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });

    // 3. Cyan data-mote particle burst
    const emitter = this.scene.add.particles(this.x, this.y + 10, TEX.particle, {
      speed: { min: 45, max: 145 },
      angle: { min: 15, max: 165 },
      lifespan: 300,
      gravityY: 180,
      scale: { start: 0.75, end: 0 },
      alpha: { start: 0.95, end: 0 },
      tint: [0x7ef2d0, 0x38bdf8],
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(7);
    this.scene.time.delayedCall(380, () => emitter.destroy());

    // 4. Brief digital glint on the hero (unless currently showing hurt tint)
    if (!this.isInvulnerable(this.scene.time.now)) {
      this.setTint(0xa5f3fc);
      this.scene.time.delayedCall(110, () => {
        if (this.active && !this.dead && !this.isInvulnerable(this.scene.time.now)) {
          this.clearTint();
        }
      });
    }
  }
}

/** Factory used by GameScene to spawn the playable hero. */
export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new EchoPlayer(scene, x, y, PLAYER_SPEC);
}
