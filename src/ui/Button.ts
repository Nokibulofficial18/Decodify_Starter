import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { sfx } from '@/core/sfx';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  onClick: () => void;
}

/**
 * Pixel-art carved stone-and-gold menu plaque button with hover glow and synth feedback.
 */
export class Button extends Phaser.GameObjects.Container {
  private outer: Phaser.GameObjects.Rectangle;
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;
  private trim: number;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 256;
    const height = options.height ?? 48;
    this.normal = options.primary ? 0x1e5f4b : 0x192038;
    this.hover = options.primary ? 0x288065 : 0x253054;
    this.trim = options.primary ? 0x7ef2d0 : 0xffd166;

    this.outer = scene.add
      .rectangle(0, 2, width + 6, height + 6, 0x070a14, 0.95)
      .setOrigin(0.5);

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(2, this.trim, options.primary ? 0.9 : 0.45);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.add([this.outer, this.bg, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => {
      this.bg.setFillStyle(this.hover);
      this.bg.setStrokeStyle(2, this.trim, 1);
    });
    this.on('pointerout', () => {
      this.bg.setFillStyle(this.normal);
      this.bg.setStrokeStyle(2, this.trim, options.primary ? 0.9 : 0.45);
    });
    this.on('pointerdown', () => {
      sfx.play('ui');
      this.bg.setFillStyle(this.normal);
      options.onClick();
    });

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 3 : 2, this.trim, selected ? 1 : 0.45);
  }
}
