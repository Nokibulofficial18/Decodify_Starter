import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface MovingHazardOptions {
  /** Horizontal patrol distance in tiles. */
  dx?: number;
  /** Vertical patrol distance in tiles. */
  dy?: number;
  /** Average travel speed in px/s. */
  speed?: number;
}

/**
 * **Moving Hazard** — a spinning corrupted energy saw that patrols a rhythmic
 * path in the Corrupted Core. Deals 1 heart of knockback damage on contact.
 */
export class MovingHazard extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  private aura: Phaser.GameObjects.Arc;

  constructor(scene: GameScene, x: number, y: number, options: MovingHazardOptions = {}) {
    super(scene, x, y, TEX.movingHazard);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.hazards + 2);

    scene.groups.projectiles.add(this);

    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(5, 5);

    this.aura = scene.add
      .circle(x, y, 16, 0xf43f5e, 0.16)
      .setStrokeStyle(1.5, 0xc084fc, 0.5)
      .setDepth(DEPTH.hazards + 1);

    // Continuous blade spin
    scene.tweens.add({
      targets: this,
      angle: 360,
      duration: 1100,
      repeat: -1,
    });

    const dx = (options.dx ?? 0) * GAME.TILE_SIZE;
    const dy = (options.dy ?? 0) * GAME.TILE_SIZE;
    const distance = Math.hypot(dx, dy);
    if (distance >= 1) {
      const speed = Math.max(15, options.speed ?? 78);
      const duration = (distance / speed) * 1000;

      scene.tweens.add({
        targets: [this, this.aura],
        x: x + dx,
        y: y + dy,
        duration,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    this.once('destroy', () => {
      scene.tweens.killTweensOf(this.aura);
      this.aura.destroy();
    });
  }
}
