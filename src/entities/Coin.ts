import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A collectible golden rune coin. Bobs gently with a subtle coin-turn shimmer,
 * and pops with a sparkle ring when collected.
 */
export class Coin extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  collected = false;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.coin);
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(DEPTH.items);
    scene.groups.coins.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(3, 3);

    const delay = Math.random() * 400;

    scene.tweens.add({
      targets: this,
      y: y - 4,
      duration: 700,
      delay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.tweens.add({
      targets: this,
      scaleX: 0.72,
      duration: 920,
      delay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);

    const ring = this.scene.add
      .ellipse(this.x, this.y, 14, 14)
      .setStrokeStyle(2, 0xffe680, 0.85)
      .setDepth(DEPTH.effects);

    this.scene.tweens.add({
      targets: ring,
      scale: 2,
      alpha: 0,
      duration: 210,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });

    this.scene.tweens.add({
      targets: this,
      y: this.y - 20,
      alpha: 0,
      scaleX: 1.65,
      scaleY: 1.65,
      duration: 220,
      ease: 'Back.easeIn',
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
