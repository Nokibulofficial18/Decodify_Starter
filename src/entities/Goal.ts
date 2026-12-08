import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The purification beacon exit obelisk. Anchored at its bottom so it always
 * stands cleanly on the floor of the tile it was placed in, with a glowing
 * rune halo around its floating crystal finial.
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private aura: Phaser.GameObjects.Ellipse;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    this.aura = scene.add
      .ellipse(x, this.y - 84, 28, 28, 0x5ce1e6, 0.18)
      .setStrokeStyle(1.5, 0x7ef2d0, 0.55)
      .setDepth(DEPTH.items - 1);

    scene.tweens.add({
      targets: this,
      scaleX: 1.04,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    scene.tweens.add({
      targets: this.aura,
      scale: 1.35,
      alpha: 0.36,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this.aura);
      this.aura.destroy();
    });
  }
}
