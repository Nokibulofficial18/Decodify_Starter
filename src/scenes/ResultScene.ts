import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/**
 * End-of-level, game-over, and final campaign victory screen.
 *
 * Completing the final stage (`!next`) triggers the **Lost Code Restored**
 * victory celebration with epilogue lore, replay, and return-to-menu actions.
 */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const finalVictory = complete && !next;
    const best = save.bestFor(data.levelId);

    const theme = resolveTheme(level?.theme);
    createBackground(this, theme, GAME.WIDTH);
    this.cameras.main.fadeIn(240, 8, 10, 22);

    this.add
      .rectangle(
        0,
        0,
        GAME.WIDTH,
        GAME.HEIGHT,
        finalVictory ? 0x0b1026 : complete ? 0x091a16 : 0x1e0d16,
        0.82,
      )
      .setOrigin(0)
      .setDepth(DEPTH.background + 2);

    if (finalVictory && this.textures.exists(TEX.particle)) {
      const celebration = this.add.particles(0, 0, TEX.particle, {
        x: { min: 40, max: GAME.WIDTH - 40 },
        y: GAME.HEIGHT + 10,
        speedY: { min: -115, max: -45 },
        speedX: { min: -24, max: 24 },
        lifespan: 3600,
        frequency: 110,
        quantity: 2,
        scale: { start: 0.9, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: [0x56d9e8, 0xffc857, 0xa855f7],
      });
      celebration.setDepth(DEPTH.overlay - 2);
    }

    const panelW = finalVictory ? 560 : 460;
    const panelH = finalVictory ? 464 : 412;
    this.add
      .rectangle(GAME.WIDTH / 2, 268, panelW, panelH, 0x11172e, 0.95)
      .setStrokeStyle(2, finalVictory ? 0xffc857 : complete ? 0x7ef2d0 : 0xff6b8b, 0.85)
      .setDepth(DEPTH.overlay - 1);

    if (finalVictory) {
      const shardLeft = this.add
        .image(GAME.WIDTH / 2 - 252, 94, TEX.codeShard)
        .setScale(1.35)
        .setDepth(DEPTH.overlay);
      const shardRight = this.add
        .image(GAME.WIDTH / 2 + 252, 94, TEX.codeShard)
        .setScale(1.35)
        .setDepth(DEPTH.overlay);
      this.tweens.add({
        targets: [shardLeft, shardRight],
        y: 87,
        duration: 850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const heading = finalVictory
      ? 'THE LOST CODE RESTORED'
      : complete
        ? 'LEVEL COMPLETE'
        : 'GAME OVER';

    this.add
      .text(GAME.WIDTH / 2, finalVictory ? 94 : 118, heading, {
        fontFamily: GAME.FONT,
        fontSize: finalVictory ? '36px' : '52px',
        fontStyle: 'bold',
        color: finalVictory ? '#ffc857' : complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#090c18',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(
        GAME.WIDTH / 2,
        finalVictory ? 136 : 172,
        finalVictory
          ? '◆   DECODIFY CAMPAIGN VICTORY   ◆'
          : (level?.name ?? data.levelId),
        {
          fontFamily: finalVictory ? GAME.MONO : GAME.FONT,
          fontSize: finalVictory ? '14px' : '20px',
          fontStyle: finalVictory ? 'bold' : 'normal',
          color: finalVictory ? '#56d9e8' : '#eaf3ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    if (finalVictory) {
      this.add
        .text(
          GAME.WIDTH / 2,
          174,
          'The Code Guardian has fallen and the Corrupted Core shines pure once more.\nAcross meadow, cavern, and temple, the digital world is whole again!',
          {
            fontFamily: GAME.FONT,
            fontSize: '14px',
            color: '#e6f0ff',
            align: 'center',
            lineSpacing: 4,
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const shardCount = data.shards ?? 0;
    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          ...(shardCount > 0 ? [`Code Shards       ${shardCount}`] : []),
          `Score             ${data.score}`,
          `Lives remaining   ${data.lives}`,
        ]
      : [
          `Coins collected   ${data.coins}`,
          ...(shardCount > 0 ? [`Code Shards       ${shardCount}`] : []),
          `Score             ${data.score}`,
        ];

    this.add
      .text(GAME.WIDTH / 2, finalVictory ? 216 : 230, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: finalVictory ? '15px' : '17px',
        color: '#dbe7ff',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      this.add
        .text(
          GAME.WIDTH / 2,
          finalVictory ? 318 : 322,
          `best on this level   ${best.coins} coins  ·  ${best.score} pts`,
          {
            fontFamily: GAME.MONO,
            fontSize: '12px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 392, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      }).setDepth(DEPTH.overlay);
      new Button(this, GAME.WIDTH / 2, 452, 'Retry this level', {
        onClick: () => this.retry(),
      }).setDepth(DEPTH.overlay);
    } else if (finalVictory) {
      new Button(this, GAME.WIDTH / 2, 366, 'Return to Main Menu', {
        primary: true,
        onClick: () => this.toTitle(),
      }).setDepth(DEPTH.overlay);
      new Button(this, GAME.WIDTH / 2 - 134, 428, 'Replay Finale', {
        width: 220,
        onClick: () => this.retry(),
      }).setDepth(DEPTH.overlay);
      new Button(this, GAME.WIDTH / 2 + 134, 428, 'Level Select', {
        width: 220,
        onClick: () => this.toSelect(),
      }).setDepth(DEPTH.overlay);
    } else {
      new Button(this, GAME.WIDTH / 2, 392, 'Try again', {
        primary: true,
        onClick: () => this.retry(),
      }).setDepth(DEPTH.overlay);
      new Button(this, GAME.WIDTH / 2, 452, 'Level select', {
        onClick: () => this.toSelect(),
      }).setDepth(DEPTH.overlay);
    }

    const footerHint =
      complete && next
        ? 'ENTER  next      R  retry      ESC  level select'
        : finalVictory
          ? 'ENTER  main menu      R  replay finale      ESC  level select'
          : 'ENTER / ESC  level select      R  retry';

    this.add
      .text(GAME.WIDTH / 2, GAME.HEIGHT - 22, footerHint, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: '#c9d6e8',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else if (finalVictory) this.toTitle();
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private toTitle(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.TITLE);
  }
}
