import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { GuardianBrain, type GuardianConfig } from '@/entities/enemies/GuardianBrain';
import type { GameScene } from '@/scenes/GameScene';

/**
 * **Corrupted Guardian** — an armored digital sentinel that patrols platforms,
 * locks onto nearby intruders with a telegraph cue, and surges across the ledge.
 *
 * Requires two stomps by default: the first stomp shatters its Corruption Shield;
 * the second stomp defeats it for 200 points (+50 on armor break).
 */
export class CorruptedGuardian extends Enemy {
  readonly brain: GuardianBrain;
  private shieldRing?: Phaser.GameObjects.Ellipse;
  private alertLabel?: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, config: GuardianConfig = {}) {
    super(scene, x, y, TEX.guardian, 0);
    this.brain = new GuardianBrain(config);
    this.points = 200;

    scene.groups.enemies.add(this);

    this.body.setSize(24, 28);
    this.body.setOffset(4, 4);
    this.play('guardian-march');

    if (this.brain.armored) {
      this.shieldRing = scene.add
        .ellipse(x, y + 2, 34, 34, 0xe11d48, 0.1)
        .setStrokeStyle(1.8, 0xfb7185, 0.7)
        .setDepth(DEPTH.enemies - 1);
    }

    this.once('destroy', () => {
      this.shieldRing?.destroy();
      this.shieldRing = undefined;
      this.alertLabel?.destroy();
      this.alertLabel = undefined;
    });
  }

  override canHurtPlayer(time: number): boolean {
    return this.alive && this.brain.canHurtPlayer(time);
  }

  override onStomped(time: number): 'killed' | 'damaged' | 'ignored' {
    if (!this.alive) return 'ignored';
    const result = this.brain.onStomped(time);

    if (result === 'damaged') {
      this.body.setVelocityX(0);
      this.shatterShieldVisual();
      this.setTint(0xffffff);
      this.scene.time.delayedCall(120, () => {
        if (this.active && this.alive) this.setTint(0xff6b8b);
      });
      return 'damaged';
    }

    if (result === 'killed') {
      this.shatterShieldVisual();
      this.alertLabel?.destroy();
      this.alertLabel = undefined;
      this.kill();
      return 'killed';
    }

    return 'ignored';
  }

  protected override tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    const level = gameScene.level;

    const output = this.brain.step({
      time,
      selfX: this.x,
      selfY: this.y,
      blockedLeft: this.body.blocked.left,
      blockedRight: this.body.blocked.right,
      hasGroundAhead: (dir) => {
        if (!level) return true;
        const aheadX = this.x + dir * (this.body.halfWidth + 5);
        const footY = this.body.bottom + 4;
        return level.isSolidAt(aheadX, footY);
      },
      player: gameScene.player,
    });

    this.setVelocityX(output.velocityX);
    this.setFlipX(output.dir > 0);

    if (this.shieldRing) {
      this.shieldRing.setPosition(this.x, this.y + 1);
      const pulse = 1 + 0.07 * Math.sin(time / 140);
      this.shieldRing.setScale(pulse);
    }

    if (this.alertLabel) {
      this.alertLabel.setPosition(this.x, this.y - 24);
    }

    if (output.enteredTelegraph) {
      this.showTelegraph();
    } else if (output.enteredCharge) {
      this.spawnChargeBurst(output.dir);
    }

    // Visual state feedback
    if (output.state === 'charge') {
      this.anims.timeScale = 1.85;
      this.setTint(0xff4d79);
    } else if (output.state === 'stagger') {
      this.anims.timeScale = 0.4;
    } else {
      this.anims.timeScale = this.brain.armored ? 1 : 1.3;
      if (this.brain.armored) this.clearTint();
      else this.setTint(0xff8fa3);
    }
  }

  private showTelegraph(): void {
    this.alertLabel?.destroy();
    const label = this.scene.add
      .text(this.x, this.y - 24, '!', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ff4d79',
        stroke: '#0d1117',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.effects);

    this.alertLabel = label;
    this.setTint(0xff3b6b);

    this.scene.tweens.add({
      targets: label,
      y: this.y - 30,
      scale: 1.25,
      duration: 110,
      yoyo: true,
      onComplete: () => {
        if (this.alertLabel === label) this.alertLabel = undefined;
        label.destroy();
      },
    });
  }

  private spawnChargeBurst(dir: -1 | 1): void {
    const emitter = this.scene.add.particles(this.x - dir * 10, this.y + 8, TEX.particle, {
      speed: { min: 40, max: 110 },
      angle: dir > 0 ? { min: 150, max: 210 } : { min: -30, max: 30 },
      lifespan: 240,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: 0xff4d79,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(5);
    this.scene.time.delayedCall(300, () => emitter.destroy());
  }

  private shatterShieldVisual(): void {
    if (!this.shieldRing) return;
    const ring = this.shieldRing;
    this.shieldRing = undefined;

    this.scene.tweens.add({
      targets: ring,
      scale: 2.1,
      alpha: 0,
      duration: 200,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
  }
}
