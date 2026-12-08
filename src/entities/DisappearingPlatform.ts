import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface DisappearingPlatformOptions {
  /** Milliseconds the platform flickers before phasing out after being stepped on. */
  holdMs?: number;
  /** Milliseconds before the platform re-materializes. */
  respawnMs?: number;
}

type PhaseState = 'solid' | 'warning' | 'vanished';

/**
 * **Disappearing Platform** — a corrupted holographic 2-tile platform in the
 * Corrupted Path. Stepping on it triggers a clear destabilization flicker
 * before it phases out, then re-materializes shortly after.
 */
export class DisappearingPlatform extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  private readonly homeX: number;
  private readonly holdMs: number;
  private readonly respawnMs: number;
  private phaseState: PhaseState = 'solid';
  private stateUntil = 0;

  constructor(scene: GameScene, x: number, y: number, options: DisappearingPlatformOptions = {}) {
    super(scene, x, y, TEX.disappearingPlatform);
    this.homeX = x;
    this.holdMs = Math.max(250, options.holdMs ?? 680);
    this.respawnMs = Math.max(600, options.respawnMs ?? 1600);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.platforms);

    scene.groups.platforms.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(64, 15);
    this.body.setOffset(0, 2);
    // One-way top face so jumping up from underneath never snags
    this.body.checkCollision.down = false;
    this.body.checkCollision.left = false;
    this.body.checkCollision.right = false;

    scene.events.on('update', this.handleSceneUpdate);
    this.once('destroy', () => {
      scene.events.off('update', this.handleSceneUpdate);
    });
  }

  get currentState(): PhaseState {
    return this.phaseState;
  }

  private handleSceneUpdate = (time: number): void => {
    if (!this.active || !this.body) return;
    const gameScene = this.scene as GameScene;
    const player = gameScene.player;

    if (this.phaseState === 'solid') {
      if (!player || player.dead) return;
      const pBody = player.body;
      const standingOnTop =
        pBody.blocked.down &&
        Math.abs(pBody.bottom - this.body.top) <= 6 &&
        pBody.right > this.body.left + 2 &&
        pBody.left < this.body.right - 2;

      if (standingOnTop) {
        this.phaseState = 'warning';
        this.stateUntil = time + this.holdMs;
        this.setTint(0xff4d79);
      }
      return;
    }

    if (this.phaseState === 'warning') {
      this.x = this.homeX + Math.sin(time / 22) * 2;
      this.setAlpha(0.65 + 0.3 * Math.sin(time / 35));

      if (time >= this.stateUntil) {
        this.phaseState = 'vanished';
        this.stateUntil = time + this.respawnMs;
        this.x = this.homeX;
        this.body.enable = false;
        this.setAlpha(0.18).setTint(0x56d9e8);
        this.spawnPhaseMotes(0xa855f7);
      }
      return;
    }

    if (this.phaseState === 'vanished' && time >= this.stateUntil) {
      this.phaseState = 'solid';
      this.body.enable = true;
      this.setAlpha(1).clearTint();
      this.spawnPhaseMotes(0x56d9e8);
    }
  };

  private spawnPhaseMotes(tint: number): void {
    if (!this.scene.textures.exists(TEX.particle)) return;
    const emitter = this.scene.add.particles(this.homeX, this.y, TEX.particle, {
      x: { min: -24, max: 24 },
      speedY: { min: -45, max: 25 },
      speedX: { min: -30, max: 30 },
      lifespan: 260,
      scale: { start: 0.65, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(6);
    this.scene.time.delayedCall(320, () => emitter.destroy());
  }
}
