import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { sfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';

/**
 * Pixel-art fantasy Heads-Up Display running in parallel above GameScene.
 *
 * Uses framed stone-and-gold game plaques rather than flat web bars, plus a
 * brief chapter banner when entering a new realm.
 */
export class HudScene extends Phaser.Scene {
  private coinIcon!: Phaser.GameObjects.Image;
  private coinsText!: Phaser.GameObjects.Text;
  private shardIcon!: Phaser.GameObjects.Image;
  private shardsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private echoText!: Phaser.GameObjects.Text;
  private muteText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toastContainer!: Phaser.GameObjects.Container;
  private toastBg!: Phaser.GameObjects.Rectangle;
  private toastBorder!: Phaser.GameObjects.Rectangle;
  private toastText!: Phaser.GameObjects.Text;
  private bossBarContainer?: Phaser.GameObjects.Container;
  private bossTitleText?: Phaser.GameObjects.Text;
  private bossFillBar?: Phaser.GameObjects.Rectangle;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    // --- Left Plaque: Collectibles & Score ---
    this.drawPlaque(12, 8, 286, 40, 0xffd166);

    this.coinIcon = this.add.image(32, 28, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);
    this.coinsText = this.add
      .text(48, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe680',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.shardIcon = this.add
      .image(106, 28, TEX.codeShard)
      .setScale(0.82)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud);

    this.shardsText = this.add
      .text(123, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#7ef2d0',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(182, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e6f0ff',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // --- Center Crest: Realm Name ---
    const realmLabel = level ? `${level.id} · ${level.name.toUpperCase()}` : '';
    this.drawPlaque(GAME.WIDTH / 2 - 120, 8, 240, 34, 0x7c8db5);
    this.add
      .text(GAME.WIDTH / 2, 25, realmLabel, {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    // --- Right Plaque: Echo Rune, Audio, Vitality & Pause ---
    this.drawPlaque(GAME.WIDTH - 280, 8, 268, 40, 0x7ef2d0);

    this.echoText = this.add
      .text(GAME.WIDTH - 266, 28, 'ECHO ◆', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#7ef2d0',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.muteText = this.add
      .text(GAME.WIDTH - 178, 28, '', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#c9d6e8',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => sfx.toggleMute());

    this.livesText = this.add
      .text(GAME.WIDTH - 54, 28, '', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#ff6b8b',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 28, 28, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: '#ffe9a8',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // --- Bottom Lore Scroll Toast ---
    this.toastBg = this.add.rectangle(0, 0, 520, 40, 0x0c1122, 0.92).setOrigin(0.5);
    this.toastBorder = this.add
      .rectangle(0, 0, 516, 36)
      .setStrokeStyle(2, 0xffd166, 0.8)
      .setOrigin(0.5);
    this.toastText = this.add
      .text(0, 0, '', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        color: '#f4f8ff',
        align: 'center',
        wordWrap: { width: 580 },
      })
      .setOrigin(0.5);

    this.toastContainer = this.add
      .container(GAME.WIDTH / 2, GAME.HEIGHT - 58, [
        this.toastBg,
        this.toastBorder,
        this.toastText,
      ])
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();
    this.refreshMute(sfx.isMuted);

    if (level) {
      this.showStageIntro(level.id, level.name);
    }

    this.unsubscribers.push(
      bus.on('coins:changed', () => {
        this.refreshStats();
        this.punchTarget(this.coinIcon, 1, 1.24);
      }),
      bus.on('shards:changed', () => {
        this.refreshStats();
        this.punchTarget(this.shardIcon, 0.82, 1.22);
        this.punchTarget(this.shardsText, 1, 1.2);
      }),
      bus.on('echo:changed', ({ available }) => this.refreshEcho(available)),
      bus.on('audio:muted', ({ muted }) => this.refreshMute(muted)),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => {
        this.refreshStats();
        this.punchTarget(this.livesText, 1, 1.22);
      }),
      bus.on('boss:health', (payload) => this.refreshBossBar(payload)),
      bus.on('toast', ({ text }) => this.showToast(text)),
    );

    if (level?.hint) {
      this.time.delayedCall(450, () => this.showToast(level.hint ?? ''));
    }

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private drawPlaque(x: number, y: number, w: number, h: number, trimColor: number): void {
    const g = this.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    // Outer pixel shadow & stone fill
    g.fillStyle(0x070a14, 0.9);
    g.fillRect(x - 2, y - 2, w + 4, h + 4);
    g.fillStyle(0x131930, 0.88);
    g.fillRect(x, y, w, h);

    // Carved pixel border + corner rivets
    g.lineStyle(2, 0x3b4870, 0.95);
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle(trimColor, 0.95);
    g.fillRect(x + 2, y + 2, 4, 4);
    g.fillRect(x + w - 6, y + 2, 4, 4);
    g.fillRect(x + 2, y + h - 6, 4, 4);
    g.fillRect(x + w - 6, y + h - 6, 4, 4);
  }

  private showStageIntro(id: string, name: string): void {
    const banner = this.add
      .container(GAME.WIDTH / 2, 108)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    const backing = this.add
      .rectangle(0, 0, 340, 56, 0x0b1021, 0.84)
      .setStrokeStyle(2, 0xffd166, 0.85);
    const sub = this.add
      .text(0, -13, `— REALM ${id} —`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#7ef2d0',
      })
      .setOrigin(0.5);
    const title = this.add
      .text(0, 7, name.toUpperCase(), {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#090c18',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    banner.add([backing, sub, title]);

    this.tweens.add({
      targets: banner,
      alpha: 1,
      y: 116,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.time.delayedCall(1250, () => {
          this.tweens.add({
            targets: banner,
            alpha: 0,
            y: 104,
            duration: 300,
            onComplete: () => banner.destroy(),
          });
        });
      },
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    const shardLabel =
      gameState.levelTotalShards > 0
        ? `${gameState.levelShards}/${gameState.levelTotalShards}`
        : `${gameState.shards}`;
    this.shardsText.setText(shardLabel);
    this.scoreText.setText(`PTS ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private refreshEcho(available: boolean): void {
    this.echoText
      .setText(available ? 'ECHO ◆' : 'ECHO ◇')
      .setColor(available ? '#7ef2d0' : '#64748b');
  }

  private refreshMute(muted: boolean): void {
    this.muteText
      .setText(muted ? '♪OFF' : '♪ON')
      .setColor(muted ? '#94a3b8' : '#ffe9a8');
  }

  private refreshBossBar(payload: {
    name: string;
    hp: number;
    maxHp: number;
    phase: 1 | 2 | 3;
    active: boolean;
  }): void {
    if (!payload.active || payload.hp <= 0) {
      if (this.bossBarContainer) {
        const bar = this.bossBarContainer;
        this.bossBarContainer = undefined;
        this.tweens.add({
          targets: bar,
          alpha: 0,
          duration: 280,
          onComplete: () => bar.destroy(),
        });
      }
      return;
    }

    const barW = 290;
    if (!this.bossBarContainer) {
      const bg = this.add
        .rectangle(0, 0, barW + 24, 38, 0x0b0e1f, 0.92)
        .setStrokeStyle(2, 0xa855f7, 0.9);
      const track = this.add
        .rectangle(-barW / 2, 7, barW, 10, 0x1e1b38, 1)
        .setOrigin(0, 0.5);
      this.bossFillBar = this.add
        .rectangle(-barW / 2, 7, barW, 10, 0xf43f5e, 1)
        .setOrigin(0, 0.5);
      this.bossTitleText = this.add
        .text(0, -8, '', {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffc857',
        })
        .setOrigin(0.5);

      this.bossBarContainer = this.add
        .container(GAME.WIDTH / 2, 68, [bg, track, this.bossFillBar, this.bossTitleText])
        .setScrollFactor(0)
        .setDepth(DEPTH.hud);
    }

    const ratio = Phaser.Math.Clamp(payload.hp / Math.max(1, payload.maxHp), 0, 1);
    const phaseColor =
      payload.phase === 1 ? 0x56d9e8 : payload.phase === 2 ? 0xc084fc : 0xf43f5e;
    this.bossTitleText?.setText(
      `☠ ${payload.name} · PHASE ${payload.phase} (${payload.hp}/${payload.maxHp})`,
    );
    this.bossFillBar?.setFillStyle(phaseColor, 1);
    this.bossFillBar?.setDisplaySize(Math.max(4, barW * ratio), 10);
  }

  private punchTarget(
    target: Phaser.GameObjects.Image | Phaser.GameObjects.Text,
    baseScale: number,
    peakScale: number,
  ): void {
    this.tweens.killTweensOf(target);
    target.setScale(baseScale);
    this.tweens.add({
      targets: target,
      scale: peakScale,
      duration: 120,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toastContainer);
    if (!text) {
      this.toastContainer.setAlpha(0);
      return;
    }

    this.toastText.setText(text);
    const w = Math.max(260, Math.ceil(this.toastText.width) + 36);
    const h = Math.max(38, Math.ceil(this.toastText.height) + 18);
    this.toastBg.setSize(w + 4, h + 4);
    this.toastBorder.setSize(w, h);
    this.toastContainer.setAlpha(0);

    this.tweens.add({
      targets: this.toastContainer,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toastContainer, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
