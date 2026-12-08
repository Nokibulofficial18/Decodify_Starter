import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TUNING } from '@/config/physics';
import { sfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { input } from '@/systems/InputManager';
import { approach } from '@/utils/math';
import type { PlayerSpec } from '@/content/player';

export const PLAYER_ANIM = {
  idle: 'player-idle',
  run: 'player-run',
  jump: 'player-jump',
  fall: 'player-fall',
  hurt: 'player-hurt',
} as const;

/**
 * The reference character controller.
 *
 * All physics and input feel values live in `src/config/physics.ts` and are
 * live-editable with `~`. Jump takeoff dust, landing puffs, running footstep
 * motes, and synth SFX are purely visual/audio layers over the same Arcade body.
 */
export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  readonly spec: PlayerSpec;
  dead = false;

  private coyote = 0;
  private buffer = 0;
  private jumpCutDone = true;
  private invulnUntil = 0;
  private facing = 1;
  private wasOnGround = true;
  private prevVelY = 0;
  private nextStepDustAt = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec.texture, spec.anims.idle[0] ?? 0);
    this.spec = spec;

    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.player);
    this.body.setSize(spec.body.width, spec.body.height);
    this.body.setOffset(spec.body.offsetX, spec.body.offsetY);
    this.body.setCollideWorldBounds(false);
    this.play(PLAYER_ANIM.idle);
  }

  /** Facing direction: 1 = right, -1 = left. */
  get direction(): number {
    return this.facing;
  }

  isInvulnerable(time: number): boolean {
    return time < this.invulnUntil;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;

    const dt = Math.min(delta, 40) / 1000;
    const onGround = this.body.blocked.down;

    // Landing impact puff & thud when touching down from a real fall
    if (!this.wasOnGround && onGround && this.prevVelY > 190) {
      sfx.play('land');
      this.spawnLandingDust();
    }

    // Terminal velocity is enforced here so the tuning panel can change it.
    this.body.setMaxVelocity(TUNING.maxRun * 2.2, TUNING.maxFall);

    // --- coyote time + jump buffer -------------------------------------
    this.coyote = onGround ? TUNING.coyoteMs : Math.max(0, this.coyote - delta);
    if (input.consumeJump()) this.buffer = TUNING.jumpBufferMs;
    else this.buffer = Math.max(0, this.buffer - delta);

    // --- horizontal movement -------------------------------------------
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const target = dir * TUNING.maxRun;
    const accel = onGround ? (dir !== 0 ? TUNING.runAccel : TUNING.runDecel) : TUNING.airAccel;
    this.body.setVelocityX(approach(this.body.velocity.x, target, accel * dt));

    if (dir !== 0) {
      this.facing = dir;
      this.setFlipX(dir < 0);
    }

    // --- jump ------------------------------------------------------------
    if (this.buffer > 0) {
      if (this.coyote > 0) {
        this.body.setVelocityY(-TUNING.jumpVelocity);
        this.buffer = 0;
        this.coyote = 0;
        this.jumpCutDone = false;
        sfx.play('jump');
        this.spawnJumpDust();
      } else if (this.tryAirJump()) {
        this.buffer = 0;
        this.jumpCutDone = false;
      }
    }

    // Release early => shorter hop. Only cut once per jump.
    if (!input.jumpHeld && !this.jumpCutDone && this.body.velocity.y < 0) {
      this.body.setVelocityY(this.body.velocity.y * TUNING.jumpCut);
      this.jumpCutDone = true;
    }

    // --- animation & footstep trail --------------------------------------
    const vx = Math.abs(this.body.velocity.x);
    if (!onGround) {
      this.play(this.body.velocity.y < 0 ? PLAYER_ANIM.jump : PLAYER_ANIM.fall, true);
    } else if (vx > 18) {
      this.play(PLAYER_ANIM.run, true);
      if (vx > 140 && time >= this.nextStepDustAt) {
        this.nextStepDustAt = time + 155;
        this.spawnStepMote();
      }
    } else {
      this.play(PLAYER_ANIM.idle, true);
    }

    // --- invulnerability blink -------------------------------------------
    this.setAlpha(this.isInvulnerable(time) ? 0.45 + 0.25 * Math.sin(time / 55) : 1);

    this.wasOnGround = onGround;
    this.prevVelY = this.body.velocity.y;
  }

  /** A stomp bounce. Refills the jump so chaining feels good. */
  bounce(strength = TUNING.stompBounce): void {
    this.body.setVelocityY(-strength);
    this.jumpCutDone = true;
  }

  /**
   * Extension hook for extra air jumps.
   */
  protected tryAirJump(): boolean {
    return false;
  }

  springBounce(): void {
    this.body.setVelocityY(-TUNING.springVelocity);
    this.jumpCutDone = false;
  }

  /**
   * Take a hit. Returns false when still invulnerable (nothing happened).
   */
  hurt(fromX: number, time: number): boolean {
    if (this.dead || this.isInvulnerable(time)) return false;

    sfx.play('hurt');
    this.invulnUntil = time + TUNING.invulnMs;
    const away = this.x < fromX ? -1 : 1;
    this.body.setVelocity(away * TUNING.knockbackX, -TUNING.knockbackY);
    this.play(PLAYER_ANIM.hurt, true);

    this.setTint(0xff8a8a);
    this.scene.time.delayedCall(150, () => {
      if (this.active && !this.dead) this.clearTint();
    });
    return true;
  }

  /** Death animation. The scene decides when to restart. */
  kill(): void {
    if (this.dead) return;
    this.dead = true;
    sfx.play('hurt');
    this.body.checkCollision.none = true;
    this.body.setVelocity(0, -260);
    this.body.setAllowGravity(true);
    this.play(PLAYER_ANIM.hurt, true);
    this.setTint(0xff6b6b);
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      y: this.y - 48,
      duration: 550,
      delay: 120,
    });
  }

  private spawnJumpDust(): void {
    if (!this.scene.textures.exists(TEX.particle)) return;
    const footY = this.body.bottom - 1;
    const emitter = this.scene.add.particles(this.x, footY, TEX.particle, {
      speed: { min: 35, max: 95 },
      angle: { min: 195, max: 345 },
      lifespan: 240,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.75, end: 0 },
      tint: [0xe2e8f0, 0xb9c9dd],
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(5);
    this.scene.time.delayedCall(300, () => emitter.destroy());
  }

  private spawnLandingDust(): void {
    if (!this.scene.textures.exists(TEX.particle)) return;
    const footY = this.body.bottom - 1;
    for (const side of [-1, 1]) {
      const puff = this.scene.add
        .rectangle(this.x + side * 4, footY - 1, 5, 4, 0xe2e8f0, 0.75)
        .setDepth(DEPTH.effects);
      this.scene.tweens.add({
        targets: puff,
        x: this.x + side * 16,
        y: footY - 5,
        scaleX: 1.4,
        scaleY: 0.4,
        alpha: 0,
        duration: 210,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private spawnStepMote(): void {
    const footY = this.body.bottom - 2;
    const mote = this.scene.add
      .rectangle(this.x - this.facing * 5, footY, 3, 3, 0xdbe7ff, 0.55)
      .setDepth(DEPTH.player - 1);
    this.scene.tweens.add({
      targets: mote,
      x: mote.x - this.facing * 7,
      y: footY - 5,
      alpha: 0,
      duration: 190,
      onComplete: () => mote.destroy(),
    });
  }
}
