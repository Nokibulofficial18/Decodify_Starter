import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { sfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export type DialogueSource = 'fallback' | 'ai';

export interface NpcOptions {
  name: string;
  lines: string[];
  /** Optional character persona/role used by adaptive AI dialogue. */
  personality?: string;
  /** Optional texture key. Defaults to the built-in rune-keeper sprite. */
  texture?: string;
}

/**
 * A friendly realm NPC with an RPG-styled pixel-art dialogue plaque.
 *
 * Predefined `lines` from level JSON load immediately as the offline default;
 * async AI dialogue upgrades them via `setLines(lines, 'ai')`.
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
  private bubble?: Phaser.GameObjects.Container;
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
        fontStyle: 'bold',
        color: '#ffe9a8',
        stroke: '#0d1117',
        strokeThickness: 3,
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

  setLines(lines: string[], source: DialogueSource = 'ai'): void {
    if (lines.length === 0) return;
    this.lines = [...lines];
    this.source = source;
    this.lineIndex = 0;

    if (this.label.active) {
      this.label
        .setText(source === 'ai' ? `${this.npcName} · AI` : this.npcName)
        .setColor(source === 'ai' ? '#7ef2d0' : '#ffe9a8');
    }
  }

  resetToFallback(): void {
    this.setLines([...this.fallbackLines], 'fallback');
  }

  talk(time: number): void {
    if (time < this.nextTalkAt) return;
    this.nextTalkAt = time + 1200;

    const currentIdx = this.lineIndex % this.lines.length;
    const line = this.lines[currentIdx];
    this.lineIndex += 1;

    sfx.play('talk');
    this.showBubble(line, currentIdx + 1, this.lines.length);
  }

  private showBubble(line: string, index: number, total: number): void {
    this.bubble?.destroy();

    const gameScene = this.scene as GameScene;
    const worldWidth = gameScene.level?.widthPx ?? GAME.WIDTH;
    const clampedX = Phaser.Math.Clamp(this.x, 122, Math.max(122, worldWidth - 122));
    const isAi = this.source === 'ai';
    const borderColor = isAi ? 0x5ce1e6 : 0xffd166;

    const headerStr = isAi
      ? `◆ ${this.npcName.toUpperCase()} [AI]`
      : `◆ ${this.npcName.toUpperCase()}`;

    const bodyText = this.scene.add
      .text(0, 0, line, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#f4f8ff',
        align: 'left',
        lineSpacing: 3,
        wordWrap: { width: 196 },
      })
      .setOrigin(0.5, 0);

    const boxW = Math.max(168, Math.ceil(bodyText.width) + 26);
    const boxH = Math.ceil(bodyText.height) + 34;

    const outer = this.scene.add
      .rectangle(0, -boxH / 2, boxW + 4, boxH + 4, 0x090c18, 0.96)
      .setOrigin(0.5);
    const panel = this.scene.add
      .rectangle(0, -boxH / 2, boxW, boxH, 0x151b33, 0.96)
      .setStrokeStyle(2, borderColor, 0.92)
      .setOrigin(0.5);

    const header = this.scene.add
      .text(-boxW / 2 + 10, -boxH + 7, headerStr, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        fontStyle: 'bold',
        color: isAi ? '#7ef2d0' : '#ffd166',
      })
      .setOrigin(0, 0);

    const pageTag = this.scene.add
      .text(boxW / 2 - 10, -boxH + 7, `${index}/${total} ▸`, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        color: '#9fb4cc',
      })
      .setOrigin(1, 0);

    bodyText.setPosition(0, -boxH + 23);

    // Pointer notch aimed down toward the NPC sprite
    const tailOffsetX = Phaser.Math.Clamp(this.x - clampedX, -boxW / 2 + 14, boxW / 2 - 14);
    const tail = this.scene.add
      .triangle(tailOffsetX, 4, 0, 0, 10, 0, 5, 7, borderColor, 0.95)
      .setOrigin(0.5);

    const container = this.scene.add
      .container(clampedX, this.y - 24, [outer, panel, header, pageTag, bodyText, tail])
      .setDepth(DEPTH.npcs + 1)
      .setAlpha(0);

    this.bubble = container;

    this.scene.tweens.add({
      targets: container,
      alpha: 1,
      y: container.y - 7,
      duration: 150,
      ease: 'Back.easeOut',
    });

    this.scene.time.delayedCall(3800, () => {
      if (this.bubble !== container) return;
      this.scene.tweens.add({
        targets: container,
        alpha: 0,
        duration: 220,
        onComplete: () => {
          if (this.bubble === container) this.bubble = undefined;
          container.destroy();
        },
      });
    });
  }
}
