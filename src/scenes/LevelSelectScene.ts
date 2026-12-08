import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { sfx } from '@/core/sfx';
import { WORLDS, type World } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import type { LevelDef, ThemeName } from '@/types';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  accentColor: number;
  locked: boolean;
}

const REALM_BADGES: Record<ThemeName, { tag: string; color: number; bg: number }> = {
  meadow: { tag: 'EMERALD GROVE', color: 0x7ee081, bg: 0x162923 },
  cave: { tag: 'CRYSTAL DEPTHS', color: 0x5ce1e6, bg: 0x151c3b },
  dusk: { tag: 'CORRUPTED SANCTUM', color: 0xc084fc, bg: 0x241538 },
  core: { tag: 'CORRUPTED CORE', color: 0x56d9e8, bg: 0x190d30 },
};

/**
 * Pixel-art Realm Selection screen. Preserves all progression rules and the
 * mandatory `U` judge unlock-all shortcut.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    const theme = resolveTheme('cave');
    createBackground(this, theme, GAME.WIDTH);
    this.cameras.main.fadeIn(200, 8, 10, 22);

    this.add
      .text(GAME.WIDTH / 2, 62, 'Select a Realm', {
        fontFamily: GAME.FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#0d1124',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 106, 'Purify each realm beacon to unlock the path forward', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#dbe7ff',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    let worldIndex = 0;
    for (const world of WORLDS) {
      this.add
        .text(GAME.WIDTH / 2, 162 + worldIndex * 210, `◆  ${world.name.toUpperCase()}  ◆`, {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#ffd166',
          stroke: '#090c18',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, localIndex, 162 + worldIndex * 210 + 114);
      });
      worldIndex += 1;
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 32,
        '← → select     ENTER play     1-9 quick play     U unlock all     M mute     ESC title',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#dbe7ff',
          stroke: '#090c18',
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5);

    this.select(0);

    const onWindowKey = (event: KeyboardEvent) => {
      if (event.repeat || !this.scene.isActive()) return;
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') this.move(-1);
      else if (event.code === 'ArrowRight' || event.code === 'KeyD') this.move(1);
      else if (event.code === 'Space') this.startSelected();
    };
    window.addEventListener('keydown', onWindowKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onWindowKey));
    this.events.once('destroy', () => window.removeEventListener('keydown', onWindowKey));

    this.input.keyboard?.on('keydown-ENTER', () => this.startSelected());
    this.input.keyboard?.on('keydown-M', () => sfx.toggleMute());
    this.input.keyboard?.on('keydown-U', () => {
      sfx.play('shard');
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start(SCENES.TITLE));
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(world: World, level: LevelDef, localIndex: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const count = world.levels.length;
    const width = count >= 5 ? 168 : count === 4 ? 204 : 230;
    const height = 178;
    const gap = count >= 5 ? 14 : count === 4 ? 22 : 34;
    const total = count * width + (count - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const badgeInfo = REALM_BADGES[level.theme ?? 'meadow'] ?? REALM_BADGES.meadow;

    const shadow = this.add
      .rectangle(0, 3, width + 6, height + 6, 0x070a14, 0.95)
      .setOrigin(0.5);
    const frame = this.add
      .rectangle(0, 0, width, height, unlocked ? badgeInfo.bg : 0x131826, 0.95)
      .setOrigin(0.5);
    frame.setStrokeStyle(2, badgeInfo.color, unlocked ? 0.45 : 0.18);

    const crestBar = this.add
      .rectangle(0, -height / 2 + 16, width - 8, 22, 0x090d1c, 0.75)
      .setOrigin(0.5);

    const number = this.add
      .text(0, -height / 2 + 16, count >= 5 ? `${level.id}` : `${level.id} · ${badgeInfo.tag}`, {
        fontFamily: GAME.MONO,
        fontSize: '10px',
        fontStyle: 'bold',
        color: unlocked ? '#ffe9a8' : '#64748b',
      })
      .setOrigin(0.5);

    const name = this.add
      .text(0, -18, level.name, {
        fontFamily: GAME.FONT,
        fontSize: count >= 5 ? '18px' : '21px',
        fontStyle: 'bold',
        color: unlocked ? '#ffffff' : '#6e8098',
        align: 'center',
        stroke: '#090c18',
        strokeThickness: 3,
        wordWrap: { width: width - 18 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const shardTotal = (level.objects ?? []).filter((o) => o.type === 'code.shard').length;
    const subInfo = best
      ? `BEST ${best.coins}c · ${best.score} pts`
      : shardTotal > 0
        ? `${shardTotal} Code Shards hidden`
        : 'Uncharted realm';

    const stats = this.add
      .text(0, 32, subInfo, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#cbd5e1',
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 24, unlocked ? '▸ ENTER REALM' : '◆ SEALED', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [
      shadow,
      frame,
      crestBar,
      number,
      name,
      stats,
      badge,
    ]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({
      level,
      container,
      frame,
      accentColor: badgeInfo.color,
      locked: !unlocked,
    });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    const prev = this.selected;
    this.selected = (index + this.cards.length) % this.cards.length;
    if (prev !== this.selected) sfx.play('ui');

    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(
        active ? 3 : 2,
        active ? 0xffd166 : card.accentColor,
        active ? 1 : 0.35,
      );
      card.container.setScale(active ? 1.03 : 1);
    });
  }

  private move(delta: number): void {
    this.select(this.selected + delta);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      sfx.play('hurt');
      this.cameras.main.shake(120, 0.004);
      return;
    }

    sfx.play('ui');
    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
