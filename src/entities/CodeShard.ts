import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface CodeShardOptions {
  /** Bonus score awarded on pickup. Defaults to 100. */
  points?: number;
}

/**
 * **Code Shard** — an original high-value crystal collectible containing
 * a lost fragment of uncorrupted code.
 *
 * Distinct from standard coins:
 *  - faceted diamond crystal sprite with a pulsing holographic halo
 *  - awards +100 bonus points (configurable via level JSON)
 *  - tracked separately in GameState and the HUD
 *  - recharges the player's mid-air Echo Jump on pickup
 */
export class CodeShard extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;
  readonly bonusPoints: number;
  private halo: Phaser.GameObjects.Ellipse;

  constructor(scene: GameScene, x: number, y: number, options: CodeShardOptions = {}) {
    super(scene, x, y, TEX.codeShard);
    this.bonusPoints = options.points ?? 100;

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items + 1);

    // Join the group before configuring body flags so group defaults don't overwrite them.
    scene.groups.shards.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(20, 22);
    this.body.setOffset(4, 3);

    this.halo = scene.add
      .ellipse(x, y, 26, 26, 0x38bdf8, 0.16)
      .setStrokeStyle(1.5, 0x7ef2d0, 0.55)
      .setDepth(DEPTH.items);

    const phaseDelay = Math.random() * 300;

    // Floating levitation + crystalline tilt
    scene.tweens.add({
      targets: [this, this.halo],
      y: y - 6,
      duration: 850,
      delay: phaseDelay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.tweens.add({
      targets: this,
      angle: { from: -5, to: 5 },
      duration: 1100,
      delay: phaseDelay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.tweens.add({
      targets: this.halo,
      scale: 1.24,
      alpha: 0.34,
      duration: 760,
      delay: phaseDelay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this.halo);
      this.halo.destroy();
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;

    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.killTweensOf(this.halo);

    this.scene.tweens.add({
      targets: this.halo,
      scale: 2.3,
      alpha: 0,
      duration: 240,
      ease: 'Cubic.easeOut',
    });

    this.scene.tweens.add({
      targets: this,
      y: this.y - 24,
      angle: 35,
      scale: 1.85,
      alpha: 0,
      duration: 260,
      ease: 'Back.easeIn',
      onComplete: () => this.destroy(),
    });

    return true;
  }
}
