import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export type DialogueSource = 'fallback' | 'ai';

export interface NpcOptions {
  name: string;
  lines: string[];
  /** Optional character persona/role used by adaptive AI dialogue. */
  personality?: string;
  /** Optional texture key. Defaults to the built-in robot. */
  texture?: string;
}

/**
 * A friendly NPC with a speech bubble.
 *
 * Predefined `lines` from level JSON always load immediately as the offline
 * default; async AI dialogue can upgrade them via `setLines(lines, 'ai')`.
 */
export class Npc extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly npcName: string;
  readonly personality?: string;
  readonly fallbackLines: readonly string[];

  private lines: string[];
  private source: DialogueSource = 'fallback';
  private lineIndex = 0;
  private nextTalkAt = 0;
  private bubble?: Phaser.GameObjects.Text;
  private label: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, options: NpcOptions) {
    super(scene, x, y, options.texture ?? TEX.npc);
    this.npcName = options.name;
    this.personality = options.personality;
    const initialLines = options.lines.length > 0 ? [...options.lines] : ['...'];
    this.fallbackLines = initialLines;
    this.lines = [...initialLines];

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.npcs);
    this.body.setSize(26, 28);
    this.body.setOffset(3, 4);
    scene.groups.npcs.add(this);

    this.label = scene.add
      .text(x, y + 19, this.npcName, {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.npcs);

    this.once('destroy', () => {
      this.label.destroy();
      this.bubble?.destroy();
    });
  }

  get dialogueSource(): DialogueSource {
    return this.source;
  }

  get currentLines(): readonly string[] {
    return this.lines;
  }

  /**
   * Replace the dialogue and restart at the first line.
   *
   * Backwards-compatible with single-argument `setLines(lines)` while allowing
   * the AI service to tag upgraded dialogue (`source = 'ai'`) or restore
   * predefined lines (`resetToFallback()`).
   */
  setLines(lines: string[], source: DialogueSource = 'ai'): void {
    if (lines.length === 0) return;
    this.lines = [...lines];
    this.source = source;
    this.lineIndex = 0;

    if (this.label.active) {
      this.label
        .setText(source === 'ai' ? `${this.npcName} · AI` : this.npcName)
        .setColor(source === 'ai' ? '#7ef2d0' : '#dbe7ff');
    }
  }

  /** Restore the original predefined dialogue from level JSON. */
  resetToFallback(): void {
    this.setLines([...this.fallbackLines], 'fallback');
  }

  /** Show the next line. Ignored if the player is still reading. */
  talk(time: number): void {
    if (time < this.nextTalkAt) return;
    this.nextTalkAt = time + 1200;

    const line = this.lines[this.lineIndex % this.lines.length];
    this.lineIndex += 1;
    this.showBubble(line);
  }

  private showBubble(line: string): void {
    this.bubble?.destroy();

    const gameScene = this.scene as GameScene;
    const worldWidth = gameScene.level?.widthPx ?? GAME.WIDTH;
    const clampedX = Phaser.Math.Clamp(this.x, 112, Math.max(112, worldWidth - 112));

    const bubble = this.scene.add
      .text(clampedX, this.y - 24, line, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#0d1117',
        backgroundColor: this.source === 'ai' ? '#e6fff9' : '#f4f8ff',
        padding: { x: 8, y: 6 },
        align: 'center',
        wordWrap: { width: 204 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs + 1)
      .setAlpha(0);

    this.bubble = bubble;

    this.scene.tweens.add({
      targets: bubble,
      alpha: 1,
      y: bubble.y - 6,
      duration: 140,
      ease: 'Back.easeOut',
    });

    this.scene.time.delayedCall(3600, () => {
      if (this.bubble !== bubble) return;
      this.scene.tweens.add({
        targets: bubble,
        alpha: 0,
        duration: 200,
        onComplete: () => {
          if (this.bubble === bubble) this.bubble = undefined;
          bubble.destroy();
        },
      });
    });
  }
}
