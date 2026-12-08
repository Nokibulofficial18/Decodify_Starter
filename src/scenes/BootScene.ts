import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import {
  TUNING,
  loadTuningOverrides,
  resetTuning,
  saveTuningOverrides,
} from '@/config/physics';
import { registerAnimations } from '@/core/animations';
import { sfx } from '@/core/sfx';
import { createGameTextures, TEX } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { allLevels, WORLDS } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { seededRandom } from '@/utils/math';

/**
 * Boot: build the generated art and restore tuning, then move on.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: external asset hook + animation registration.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // Procedural Canvas2D pixel-art textures & Web Audio synth ship built-in.
  }

  create(): void {
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

/* -------------------------------------------------------------------------- */
/*  MAIN MENU / TITLE SCENE                                                   */
/* -------------------------------------------------------------------------- */

const PALETTE = {
  deepNavy: 0x10152b,
  skyTop: 0x0a0e1f,
  skyMid: 0x161b3b,
  skyHorizon: 0x261c4f,
  purple: 0x7138c8,
  purpleDark: 0x231746,
  purpleMid: 0x3b2270,
  cyan: 0x56d9e8,
  softWhite: 0xf4f4ff,
  gold: 0xffc857,
  panelDark: 0x0d1226,
  panelFill: 0x151c38,
  panelHover: 0x1f2b54,
  primaryFill: 0x1b2b52,
  primaryHover: 0x253c70,
} as const;

interface MenuEntry {
  container: Phaser.GameObjects.Container;
  drawState: (focused: boolean) => void;
  activate: () => void;
}

interface DriftingCloud {
  gfx: Phaser.GameObjects.Graphics;
  speed: number;
  span: number;
}

type FeelPreset = 'default' | 'snappy' | 'floaty';

export class TitleScene extends Phaser.Scene {
  private menuEntries: MenuEntry[] = [];
  private selectedIndex = 0;
  private transitioning = false;
  private settingsOpen = false;
  private resetArmed = false;
  private modalResetArmed = false;

  private footer!: Phaser.GameObjects.Text;
  private progressLabel!: Phaser.GameObjects.Text;
  private clouds: DriftingCloud[] = [];
  private settingsModal?: Phaser.GameObjects.Container;
  private audioValueText?: Phaser.GameObjects.Text;
  private feelValueText?: Phaser.GameObjects.Text;
  private modalResetText?: Phaser.GameObjects.Text;
  private currentPreset: FeelPreset = 'default';

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    this.menuEntries = [];
    this.clouds = [];
    this.selectedIndex = 0;
    this.transitioning = false;
    this.settingsOpen = false;
    this.resetArmed = false;
    this.modalResetArmed = false;
    this.settingsModal = undefined;

    this.cameras.main.setBackgroundColor(PALETTE.deepNavy);
    this.cameras.main.fadeIn(300, 10, 14, 31);

    this.buildAtmosphericBackdrop();
    this.buildSanctuaryDiorama();
    this.buildLogoHeader();
    this.buildMainMenuStack();
    this.buildControlsFooter();
    this.bindKeyboard();
  }

  override update(_time: number, delta: number): void {
    const dt = delta / 1000;
    for (const cloud of this.clouds) {
      cloud.gfx.x -= cloud.speed * dt;
      if (cloud.gfx.x < -cloud.span) {
        cloud.gfx.x += GAME.WIDTH + cloud.span * 2;
      }
    }
  }

  /* ------------------------------------------------ 1. Parallax Environment */

  private buildAtmosphericBackdrop(): void {
    // Stepped pixel-art night sky bands (no web CSS gradients)
    const sky = this.add.graphics().setDepth(DEPTH.background);
    const bands: Array<{ y: number; h: number; color: number; alpha?: number }> = [
      { y: 0, h: 120, color: PALETTE.skyTop },
      { y: 114, h: 8, color: PALETTE.deepNavy },
      { y: 122, h: 128, color: PALETTE.deepNavy },
      { y: 244, h: 8, color: PALETTE.skyMid },
      { y: 252, h: 132, color: PALETTE.skyMid },
      { y: 378, h: 8, color: PALETTE.skyHorizon },
      { y: 386, h: 154, color: PALETTE.skyHorizon },
    ];
    for (const b of bands) {
      sky.fillStyle(b.color, b.alpha ?? 1);
      sky.fillRect(0, b.y, GAME.WIDTH, b.h);
    }

    // Twinkling pixel starfield
    const rand = seededRandom(42);
    for (let i = 0; i < 52; i++) {
      const sx = Math.floor(rand() * GAME.WIDTH);
      const sy = 14 + Math.floor(rand() * 290);
      const size = rand() > 0.78 ? 3 : 2;
      const tint =
        rand() > 0.7 ? PALETTE.cyan : rand() > 0.45 ? PALETTE.gold : PALETTE.softWhite;
      const baseAlpha = 0.3 + rand() * 0.55;
      const star = this.add
        .rectangle(sx, sy, size, size, tint, baseAlpha)
        .setDepth(DEPTH.background + 1);

      if (i % 3 === 0) {
        this.tweens.add({
          targets: star,
          alpha: Math.max(0.12, baseAlpha - 0.35),
          duration: 1100 + Math.floor(rand() * 1400),
          delay: Math.floor(rand() * 900),
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // Glowing arcane moon & runic halo over the right sanctuary
    const moonX = 742;
    const moonY = 122;
    const moonHalo = this.add
      .circle(moonX, moonY, 82, PALETTE.purple, 0.16)
      .setDepth(DEPTH.background + 2);
    const moonInnerHalo = this.add
      .circle(moonX, moonY, 54, PALETTE.cyan, 0.18)
      .setDepth(DEPTH.background + 2);

    this.tweens.add({
      targets: [moonHalo, moonInnerHalo],
      scale: 1.08,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const moonGfx = this.add.graphics().setDepth(DEPTH.background + 3);
    moonGfx.fillStyle(PALETTE.softWhite, 0.92);
    moonGfx.fillCircle(moonX, moonY, 30);
    moonGfx.fillStyle(PALETTE.deepNavy, 0.9);
    moonGfx.fillCircle(moonX - 10, moonY - 5, 24);
    moonGfx.lineStyle(1.5, PALETTE.cyan, 0.45);
    moonGfx.strokeCircle(moonX, moonY, 42);

    // Slowly drifting pixel-stepped night clouds
    const cloudConfigs = [
      { x: 150, y: 112, w: 132, color: 0x1e244d, alpha: 0.55, speed: 9 },
      { x: 520, y: 84, w: 156, color: 0x272159, alpha: 0.45, speed: 13 },
      { x: 840, y: 158, w: 120, color: 0x2f2366, alpha: 0.5, speed: 11 },
      { x: 340, y: 186, w: 108, color: 0x1d234a, alpha: 0.45, speed: 7 },
    ];
    for (const cfg of cloudConfigs) {
      const cg = this.add.graphics().setPosition(cfg.x, cfg.y).setDepth(DEPTH.clouds);
      cg.fillStyle(cfg.color, cfg.alpha);
      cg.fillRect(-cfg.w / 2, 0, cfg.w, 10);
      cg.fillRect(-cfg.w / 3, -8, (cfg.w * 2) / 3, 8);
      cg.fillRect(-cfg.w / 5, -14, (cfg.w * 2) / 5, 6);
      this.clouds.push({ gfx: cg, speed: cfg.speed, span: cfg.w });
    }

    // Parallax Layer A: Distant jagged mountain peaks & ancient spires
    const farRidge = this.add.graphics().setDepth(DEPTH.hills);
    farRidge.fillStyle(0x141936, 1);
    const peaks = [
      [-40, 250, 190],
      [130, 390, 155],
      [320, 560, 175],
      [490, 740, 210],
      [680, 990, 185],
    ];
    for (const [x1, x2, h] of peaks) {
      const mid = (x1 + x2) / 2;
      farRidge.fillTriangle(x1, GAME.HEIGHT, mid, GAME.HEIGHT - h, x2, GAME.HEIGHT);
    }

    // Distant glowing temple monolith silhouettes
    farRidge.fillStyle(0x1c1842, 1);
    farRidge.fillRect(88, GAME.HEIGHT - 216, 34, 110);
    farRidge.fillTriangle(88, GAME.HEIGHT - 216, 105, GAME.HEIGHT - 236, 122, GAME.HEIGHT - 216);
    farRidge.fillRect(512, GAME.HEIGHT - 204, 28, 96);
    farRidge.fillStyle(PALETTE.cyan, 0.45);
    farRidge.fillRect(102, GAME.HEIGHT - 198, 6, 22);
    farRidge.fillStyle(PALETTE.purple, 0.5);
    farRidge.fillRect(523, GAME.HEIGHT - 188, 6, 18);

    // Parallax Layer B: Midground mystic hills & glowing crystal clusters
    const midHills = this.add.graphics().setDepth(DEPTH.hills + 1);
    midHills.fillStyle(PALETTE.purpleDark, 1);
    midHills.fillEllipse(140, GAME.HEIGHT - 22, 420, 165);
    midHills.fillEllipse(470, GAME.HEIGHT - 10, 390, 145);
    midHills.fillEllipse(810, GAME.HEIGHT - 28, 440, 185);

    // Midground glowing crystal spires
    const drawCrystalCluster = (cx: number, baseY: number, scale: number) => {
      midHills.fillStyle(PALETTE.purple, 0.72);
      midHills.fillTriangle(
        cx - 12 * scale,
        baseY,
        cx - 3 * scale,
        baseY - 36 * scale,
        cx + 6 * scale,
        baseY,
      );
      midHills.fillStyle(PALETTE.cyan, 0.8);
      midHills.fillTriangle(
        cx - 2 * scale,
        baseY,
        cx + 7 * scale,
        baseY - 28 * scale,
        cx + 15 * scale,
        baseY,
      );
    };
    drawCrystalCluster(74, GAME.HEIGHT - 96, 1);
    drawCrystalCluster(556, GAME.HEIGHT - 74, 0.85);
    drawCrystalCluster(896, GAME.HEIGHT - 104, 1.1);

    // Slowly rising magical firefly & rune particles across the valley
    if (this.textures.exists(TEX.particle)) {
      const particles = this.add.particles(0, 0, TEX.particle, {
        x: { min: 20, max: GAME.WIDTH - 20 },
        y: { min: 140, max: GAME.HEIGHT - 40 },
        speedX: { min: -10, max: 10 },
        speedY: { min: -22, max: -7 },
        lifespan: 4200,
        frequency: 210,
        quantity: 1,
        scale: { start: 0.5, end: 0 },
        alpha: { start: 0.65, end: 0 },
        tint: [PALETTE.cyan, PALETTE.purple, PALETTE.gold],
      });
      particles.setDepth(DEPTH.clouds + 1);
    }
  }

  /* ------------------------------------------- 2. Living Character Diorama */

  private buildSanctuaryDiorama(): void {
    // Build a grounded pixel-art crystal sanctuary terrace on the right side
    // using actual 32×32 game tiles so the menu connects directly to gameplay.
    const startColX = 568;
    const topRowY = 408;
    const cols = 10;

    for (let i = 0; i < cols; i++) {
      const tx = startColX + i * 32;
      this.add.image(tx, topRowY, TEX.tileCaveTop).setDepth(DEPTH.tiles);
      this.add.image(tx, topRowY + 32, TEX.tileCaveDirt).setDepth(DEPTH.tiles);
      this.add.image(tx, topRowY + 64, TEX.tileCaveDirt).setDepth(DEPTH.tiles);
    }

    // Raised 3-tile altar dais on the right end for the Purification Beacon
    for (let i = 6; i < 9; i++) {
      const tx = startColX + i * 32;
      this.add.image(tx, topRowY - 32, TEX.tileTempleTop).setDepth(DEPTH.tiles + 1);
    }

    const terraceSurfaceY = topRowY - 16; // 392 px (exact top edge of main terrace)
    const daisSurfaceY = topRowY - 48; // 360 px (exact top edge of raised dais)

    // Vertical arcane light beam rising from the beacon obelisk
    const beaconX = startColX + 7 * 32; // 792 px
    const beam = this.add
      .rectangle(beaconX, daisSurfaceY - 110, 34, 220, PALETTE.cyan, 0.09)
      .setDepth(DEPTH.items - 2);
    this.tweens.add({
      targets: beam,
      alpha: 0.18,
      scaleX: 1.18,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const beacon = this.add
      .image(beaconX, daisSurfaceY, TEX.goal)
      .setOrigin(0.5, 1)
      .setScale(1.15)
      .setDepth(DEPTH.items);

    const beaconHalo = this.add
      .circle(beaconX, daisSurfaceY - 98, 22, PALETTE.cyan, 0.2)
      .setStrokeStyle(1.5, PALETTE.cyan, 0.65)
      .setDepth(DEPTH.items - 1);

    this.tweens.add({
      targets: beaconHalo,
      scale: 1.32,
      alpha: 0.38,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: beacon,
      scaleX: 1.19,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Soft spotlight aura behind the hero on the crystal terrace
    const heroX = 648;
    const heroGlow = this.add
      .ellipse(heroX, terraceSurfaceY - 36, 92, 68, PALETTE.cyan, 0.12)
      .setDepth(DEPTH.player - 2);
    this.tweens.add({
      targets: heroGlow,
      scale: 1.14,
      alpha: 0.2,
      duration: 1500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Grounded hero sprite in idle state with subtle breathing life
    // Note: in the 32×32 frame, boots sit 2 px above bottom (y=30), so +6 px at 3× scale
    // places the boot soles flush on `terraceSurfaceY`.
    const hero = this.add
      .sprite(heroX, terraceSurfaceY + 6, PLAYER_SPEC.texture, 0)
      .setOrigin(0.5, 1)
      .setScale(3)
      .setDepth(DEPTH.player);
    hero.play('player-idle');

    this.tweens.add({
      targets: hero,
      scaleY: 2.9,
      scaleX: 3.06,
      duration: 1050,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Friendly companion NPC sage watching the beacon from the terrace edge
    const companion = this.add
      .image(724, terraceSurfaceY + 4, TEX.npc)
      .setOrigin(0.5, 1)
      .setScale(1.8)
      .setFlipX(true)
      .setDepth(DEPTH.npcs);
    this.tweens.add({
      targets: companion,
      y: terraceSurfaceY + 2,
      duration: 1300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Floating magical Code Shards with glowing rune rings
    this.spawnFloatingShard(584, 304, 1.45, 0);
    this.spawnFloatingShard(844, 272, 1.25, 380);
  }

  private spawnFloatingShard(x: number, y: number, scale: number, delay: number): void {
    const halo = this.add
      .circle(x, y, 18 * scale, PALETTE.purple, 0.2)
      .setStrokeStyle(1.5, PALETTE.cyan, 0.55)
      .setDepth(DEPTH.items);
    const shard = this.add
      .image(x, y, TEX.codeShard)
      .setScale(scale)
      .setDepth(DEPTH.items + 1);

    this.tweens.add({
      targets: [shard, halo],
      y: y - 9,
      duration: 1150,
      delay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: halo,
      scale: 1.22,
      alpha: 0.36,
      duration: 900,
      delay,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /* ------------------------------------------------- 3. Title & Logo Crest */

  private buildLogoHeader(): void {
    const centerX = GAME.WIDTH / 2;
    const logoGroup = this.add.container(centerX, 96).setDepth(DEPTH.hud);

    // Subtle arcane crest backing behind logo
    const crestGfx = this.add.graphics();
    crestGfx.fillStyle(PALETTE.panelDark, 0.62);
    crestGfx.fillRect(-252, -56, 504, 128);
    crestGfx.lineStyle(2, PALETTE.purple, 0.55);
    crestGfx.strokeRect(-252, -56, 504, 128);
    crestGfx.lineStyle(1, PALETTE.cyan, 0.35);
    crestGfx.strokeRect(-246, -50, 492, 116);

    // Corner golden pixel rivets
    crestGfx.fillStyle(PALETTE.gold, 0.95);
    for (const [rx, ry] of [
      [-250, -54],
      [246, -54],
      [-250, 66],
      [246, 66],
    ]) {
      crestGfx.fillRect(rx, ry, 4, 4);
    }

    // Decorative top rune filigree + mini Code Shard crown
    crestGfx.lineStyle(2, PALETTE.cyan, 0.55);
    crestGfx.lineBetween(-130, -56, -22, -56);
    crestGfx.lineBetween(22, -56, 130, -56);
    const crownShard = this.add.image(0, -56, TEX.codeShard).setScale(0.95);

    // Layered pixel-art typography for DECODIFY (preserves exact 'DECODIFY' text)
    const titleShadow = this.add
      .text(0, -10, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#7138c8',
        stroke: '#070a16',
        strokeThickness: 12,
      })
      .setOrigin(0.5);

    const titleMain = this.add
      .text(0, -14, 'DECODIFY', {
        fontFamily: GAME.FONT,
        fontSize: '68px',
        fontStyle: 'bold',
        color: '#f4f4ff',
        stroke: '#10152b',
        strokeThickness: 10,
      })
      .setOrigin(0.5);

    // Subtitle ribbon plaque: THE LOST CODE
    const subRibbon = this.add.graphics();
    subRibbon.fillStyle(0x161233, 0.96);
    subRibbon.fillRect(-156, 34, 312, 28);
    subRibbon.lineStyle(2, PALETTE.gold, 0.88);
    subRibbon.strokeRect(-156, 34, 312, 28);

    const subtitle = this.add
      .text(0, 48, '◆   THE LOST CODE   ◆', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#ffc857',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    logoGroup.add([crestGfx, crownShard, titleShadow, titleMain, subRibbon, subtitle]);

    // Gentle floating breath animation on the logo crest
    this.tweens.add({
      targets: logoGroup,
      y: 99,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  /* ---------------------------------------------------- 4. Main Menu Stack */

  private buildMainMenuStack(): void {
    const menuX = 296;

    // 1. Primary Hero Action: PLAY GAME
    this.createMenuPlaque({
      x: menuX,
      y: 238,
      width: 292,
      height: 56,
      label: 'PLAY GAME',
      primary: true,
      onActivate: () => this.startPrimaryPlay(),
    });

    // 2. Secondary Action: LEVEL SELECT
    const totalLevels = allLevels().length;
    const unlockedCount = allLevels().filter((l) => save.isUnlocked(l.id)).length;
    this.createMenuPlaque({
      x: menuX,
      y: 308,
      width: 272,
      height: 46,
      label: 'LEVEL SELECT',
      badge: `${unlockedCount}/${totalLevels}`,
      primary: false,
      onActivate: () => this.openLevelSelect(),
    });

    // 3. Secondary Action: SETTINGS
    this.createMenuPlaque({
      x: menuX,
      y: 368,
      width: 272,
      height: 46,
      label: 'SETTINGS',
      primary: false,
      onActivate: () => this.openSettingsModal(),
    });

    // Saved campaign status line beneath buttons
    this.progressLabel = this.add
      .text(menuX, 416, this.describeSavedProgress(), {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
        stroke: '#090c18',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.focusMenu(0, false);
  }

  private createMenuPlaque(opts: {
    x: number;
    y: number;
    width: number;
    height: number;
    label: string;
    badge?: string;
    primary: boolean;
    onActivate: () => void;
  }): void {
    const { x, y, width, height, label, badge, primary, onActivate } = opts;
    const index = this.menuEntries.length;

    const pulseAura = primary
      ? this.add
          .rectangle(0, 0, width + 10, height + 10, PALETTE.gold, 0.12)
          .setStrokeStyle(1.5, PALETTE.gold, 0.4)
      : undefined;

    if (pulseAura) {
      this.tweens.add({
        targets: pulseAura,
        scaleX: 1.03,
        scaleY: 1.08,
        alpha: 0.25,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const bg = this.add.graphics();
    const chevron = this.add
      .text(-width / 2 + 20, 0, '▶', {
        fontFamily: GAME.MONO,
        fontSize: primary ? '16px' : '13px',
        fontStyle: 'bold',
        color: primary ? '#ffc857' : '#56d9e8',
      })
      .setOrigin(0, 0.5);

    const text = this.add
      .text(badge ? -12 : 4, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: primary ? '22px' : '17px',
        fontStyle: 'bold',
        color: '#f4f4ff',
        stroke: '#090c18',
        strokeThickness: primary ? 4 : 3,
      })
      .setOrigin(0.5);

    const children: Phaser.GameObjects.GameObject[] = [];
    if (pulseAura) children.push(pulseAura);
    children.push(bg, chevron, text);

    if (badge) {
      const badgeText = this.add
        .text(width / 2 - 18, 0, badge, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#56d9e8',
          stroke: '#090c18',
          strokeThickness: 3,
        })
        .setOrigin(1, 0.5);
      children.push(badgeText);
    }

    const container = this.add
      .container(x, y, children)
      .setSize(width, height)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true });

    const drawState = (focused: boolean) => {
      bg.clear();
      // Drop shadow
      bg.fillStyle(0x060914, 0.95);
      bg.fillRect(-width / 2 - 2, -height / 2 + 2, width + 4, height + 4);

      // Plaque body
      const fill = primary
        ? focused
          ? PALETTE.primaryHover
          : PALETTE.primaryFill
        : focused
          ? PALETTE.panelHover
          : PALETTE.panelFill;
      bg.fillStyle(fill, 0.96);
      bg.fillRect(-width / 2, -height / 2, width, height);

      // Top highlight bevel
      bg.fillStyle(0xffffff, focused ? 0.1 : 0.05);
      bg.fillRect(-width / 2 + 3, -height / 2 + 3, width - 6, 4);

      // Outer & inner pixel borders
      const borderColor = primary
        ? PALETTE.gold
        : focused
          ? PALETTE.cyan
          : PALETTE.purple;
      bg.lineStyle(focused ? 3 : 2, borderColor, focused || primary ? 1 : 0.65);
      bg.strokeRect(-width / 2, -height / 2, width, height);

      if (primary || focused) {
        bg.lineStyle(1, primary ? PALETTE.cyan : PALETTE.gold, 0.45);
        bg.strokeRect(-width / 2 + 4, -height / 2 + 4, width - 8, height - 8);
      }

      // Corner pixel rivets
      bg.fillStyle(primary || focused ? PALETTE.gold : PALETTE.cyan, 0.95);
      for (const [rx, ry] of [
        [-width / 2 + 3, -height / 2 + 3],
        [width / 2 - 7, -height / 2 + 3],
        [-width / 2 + 3, height / 2 - 7],
        [width / 2 - 7, height / 2 - 7],
      ]) {
        bg.fillRect(rx, ry, 4, 4);
      }

      chevron.setAlpha(focused || primary ? 1 : 0.28);
      chevron.setX(focused ? -width / 2 + 22 : -width / 2 + 17);
      text.setColor(primary && focused ? '#fff7d6' : '#f4f4ff');
    };

    container.on('pointerover', () => {
      if (this.settingsOpen || this.transitioning) return;
      this.focusMenu(index, true);
    });

    container.on('pointerdown', () => {
      if (this.settingsOpen || this.transitioning) return;
      this.focusMenu(index, false);
      this.tweens.add({
        targets: container,
        scaleX: 0.96,
        scaleY: 0.96,
        duration: 65,
        yoyo: true,
        onComplete: () => onActivate(),
      });
    });

    this.menuEntries.push({ container, drawState, activate: onActivate });
  }

  private focusMenu(index: number, playSound: boolean): void {
    if (this.menuEntries.length === 0) return;
    const normalized = (index + this.menuEntries.length) % this.menuEntries.length;
    if (playSound && normalized !== this.selectedIndex) {
      sfx.play('ui');
    }
    this.selectedIndex = normalized;

    this.menuEntries.forEach((entry, i) => {
      const active = i === this.selectedIndex;
      entry.drawState(active);
      entry.container.setScale(active ? 1.02 : 1);
    });
  }

  /* ---------------------------------------------------- 5. Controls Footer */

  private buildControlsFooter(): void {
    const centerX = GAME.WIDTH / 2;
    const footerY = 492;
    const boxW = 864;
    const boxH = 46;

    const plaque = this.add.graphics().setDepth(DEPTH.hud);
    plaque.fillStyle(0x090d1d, 0.9);
    plaque.fillRect(centerX - boxW / 2, footerY - boxH / 2, boxW, boxH);
    plaque.lineStyle(2, PALETTE.purple, 0.55);
    plaque.strokeRect(centerX - boxW / 2, footerY - boxH / 2, boxW, boxH);
    plaque.fillStyle(PALETTE.cyan, 0.85);
    plaque.fillRect(centerX - boxW / 2 + 3, footerY - boxH / 2 + 3, 3, 3);
    plaque.fillRect(centerX + boxW / 2 - 6, footerY - boxH / 2 + 3, 3, 3);

    this.add
      .text(
        centerX,
        footerY - 9,
        'MOVE: A/D or ←→    ·    JUMP / ECHO: SPACE    ·    MENU: ↑↓ + ENTER    ·    AUDIO: M    ·    TUNING: ~',
        {
          fontFamily: GAME.MONO,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#f4f4ff',
        },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);

    this.footer = this.add
      .text(centerX, footerY + 10, this.defaultFooterText(), {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud + 1);
  }

  /* ----------------------------------------------------- 6. Settings Modal */

  private openSettingsModal(): void {
    if (this.settingsOpen || this.transitioning) return;
    sfx.play('ui');
    this.settingsOpen = true;
    this.modalResetArmed = false;

    const cx = GAME.WIDTH / 2;
    const cy = GAME.HEIGHT / 2;
    const modalW = 470;
    const modalH = 340;

    const backdrop = this.add
      .rectangle(cx, cy, GAME.WIDTH, GAME.HEIGHT, 0x050814, 0.78)
      .setInteractive()
      .on('pointerdown', () => this.closeSettingsModal());

    const frame = this.add.graphics();
    frame.fillStyle(0x070a16, 0.98);
    frame.fillRect(cx - modalW / 2 - 4, cy - modalH / 2 - 4, modalW + 8, modalH + 8);
    frame.fillStyle(0x131936, 0.98);
    frame.fillRect(cx - modalW / 2, cy - modalH / 2, modalW, modalH);
    frame.lineStyle(2, PALETTE.cyan, 0.9);
    frame.strokeRect(cx - modalW / 2, cy - modalH / 2, modalW, modalH);
    frame.lineStyle(1, PALETTE.gold, 0.45);
    frame.strokeRect(cx - modalW / 2 + 5, cy - modalH / 2 + 5, modalW - 10, modalH - 10);

    // Swallow clicks inside the modal panel so they don't hit the backdrop
    const panelBlocker = this.add
      .rectangle(cx, cy, modalW, modalH, 0x000000, 0.001)
      .setInteractive();

    const title = this.add
      .text(cx, cy - modalH / 2 + 30, '◆  SETTINGS & TUNING  ◆', {
        fontFamily: GAME.FONT,
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#ffc857',
        stroke: '#090c18',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    // Row 1: Audio & Music Toggle
    const audioRow = this.buildModalOptionRow(
      cx,
      cy - 72,
      'SOUND & MUSIC [M]',
      sfx.isMuted ? 'MUTED' : 'ENABLED',
      () => {
        const muted = sfx.toggleMute();
        if (!muted) sfx.play('ui');
        this.audioValueText?.setText(muted ? 'MUTED' : 'ENABLED');
        this.audioValueText?.setColor(muted ? '#ff8fa3' : '#56d9e8');
      },
    );
    this.audioValueText = audioRow.valueText;
    this.audioValueText.setColor(sfx.isMuted ? '#ff8fa3' : '#56d9e8');

    // Row 2: Physics Feel Preset (integrates directly with TUNING)
    const feelRow = this.buildModalOptionRow(
      cx,
      cy - 14,
      'MOVEMENT FEEL',
      this.currentPreset.toUpperCase(),
      () => {
        this.cyclePhysicsPreset();
        sfx.play('ui');
        this.feelValueText?.setText(this.currentPreset.toUpperCase());
      },
    );
    this.feelValueText = feelRow.valueText;

    // Row 3: Reset Saved Progress
    const resetRow = this.buildModalOptionRow(
      cx,
      cy + 44,
      'SAVED PROGRESS',
      'RESET SAVE',
      () => {
        sfx.play('ui');
        if (!this.modalResetArmed) {
          this.modalResetArmed = true;
          this.modalResetText?.setText('CONFIRM?').setColor('#ff8fa3');
          return;
        }
        save.reset();
        this.modalResetArmed = false;
        this.modalResetText?.setText('CLEARED').setColor('#7ef2d0');
        this.refreshProgressDisplay();
      },
    );
    this.modalResetText = resetRow.valueText;
    this.modalResetText.setColor('#ffc857');

    const note = this.add
      .text(cx, cy + 94, 'Tip: Press ~ during any level to open the full live physics tuner.', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5);

    // Close button
    const closeBg = this.add
      .rectangle(cx, cy + 134, 190, 40, PALETTE.primaryFill, 1)
      .setStrokeStyle(2, PALETTE.gold, 0.9)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => closeBg.setFillStyle(PALETTE.primaryHover))
      .on('pointerout', () => closeBg.setFillStyle(PALETTE.primaryFill))
      .on('pointerdown', () => this.closeSettingsModal());

    const closeLabel = this.add
      .text(cx, cy + 134, 'DONE  [ESC]', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#f4f4ff',
      })
      .setOrigin(0.5);

    this.settingsModal = this.add
      .container(0, 0, [
        backdrop,
        panelBlocker,
        frame,
        title,
        ...audioRow.objects,
        ...feelRow.objects,
        ...resetRow.objects,
        note,
        closeBg,
        closeLabel,
      ])
      .setDepth(DEPTH.overlay);
  }

  private buildModalOptionRow(
    cx: number,
    y: number,
    label: string,
    initialValue: string,
    onClick: () => void,
  ): {
    objects: Phaser.GameObjects.GameObject[];
    valueText: Phaser.GameObjects.Text;
  } {
    const rowW = 406;
    const rowH = 44;
    const rowBg = this.add
      .rectangle(cx, y, rowW, rowH, 0x1a2248, 0.95)
      .setStrokeStyle(1.5, PALETTE.purple, 0.7)
      .setInteractive({ useHandCursor: true })
      .on('pointerover', () => {
        rowBg.setFillStyle(0x243063, 1);
        rowBg.setStrokeStyle(2, PALETTE.cyan, 0.95);
      })
      .on('pointerout', () => {
        rowBg.setFillStyle(0x1a2248, 0.95);
        rowBg.setStrokeStyle(1.5, PALETTE.purple, 0.7);
      })
      .on('pointerdown', onClick);

    const labelText = this.add
      .text(cx - rowW / 2 + 16, y, label, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#f4f4ff',
      })
      .setOrigin(0, 0.5);

    const valueText = this.add
      .text(cx + rowW / 2 - 16, y, initialValue, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#56d9e8',
      })
      .setOrigin(1, 0.5);

    return { objects: [rowBg, labelText, valueText], valueText };
  }

  private cyclePhysicsPreset(): void {
    if (this.currentPreset === 'default') {
      this.currentPreset = 'snappy';
      resetTuning();
      TUNING.runAccel = 2900;
      TUNING.runDecel = 3600;
      saveTuningOverrides();
    } else if (this.currentPreset === 'snappy') {
      this.currentPreset = 'floaty';
      resetTuning();
      TUNING.gravity = 1650;
      TUNING.coyoteMs = 145;
      saveTuningOverrides();
    } else {
      this.currentPreset = 'default';
      resetTuning();
    }
  }

  private closeSettingsModal(): void {
    if (!this.settingsOpen) return;
    sfx.play('ui');
    this.settingsOpen = false;
    this.settingsModal?.destroy();
    this.settingsModal = undefined;
  }

  /* ------------------------------------------- 7. Input & Scene Navigation */

  private bindKeyboard(): void {
    // Note: InputManager calls preventDefault() on movement/jump keys on window,
    // which causes Phaser's KeyboardPlugin to skip them. A scene-scoped window
    // listener guarantees ↑/↓/W/S/Space menu navigation always works reliably.
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.repeat || !this.scene.isActive()) return;
      if (event.code === 'ArrowUp' || event.code === 'KeyW') {
        if (!this.settingsOpen && !this.transitioning) {
          this.focusMenu(this.selectedIndex - 1, true);
        }
      } else if (event.code === 'ArrowDown' || event.code === 'KeyS') {
        if (!this.settingsOpen && !this.transitioning) {
          this.focusMenu(this.selectedIndex + 1, true);
        }
      } else if (event.code === 'Space') {
        this.activateFocused();
      }
    };

    window.addEventListener('keydown', onWindowKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onWindowKey));
    this.events.once('destroy', () => window.removeEventListener('keydown', onWindowKey));

    this.input.keyboard?.on('keydown-ENTER', () => this.activateFocused());

    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.settingsOpen) this.closeSettingsModal();
    });

    this.input.keyboard?.on('keydown-M', () => {
      const muted = sfx.toggleMute();
      if (this.audioValueText?.active) {
        this.audioValueText
          .setText(muted ? 'MUTED' : 'ENABLED')
          .setColor(muted ? '#ff8fa3' : '#56d9e8');
      }
    });

    this.input.keyboard?.on('keydown-R', () => {
      if (!this.settingsOpen && !this.transitioning) this.resetProgressShortcut();
    });
  }

  private activateFocused(): void {
    if (this.transitioning) return;
    if (this.settingsOpen) {
      this.closeSettingsModal();
      return;
    }
    this.menuEntries[this.selectedIndex]?.activate();
  }

  /**
   * PLAY GAME: starts gameplay directly in `GameScene` on the player's next
   * uncompleted unlocked realm (or `1-1` Forgotten Meadow on a fresh/completed save).
   */
  private startPrimaryPlay(): void {
    if (this.transitioning) return;
    this.transitioning = true;

    const levels = allLevels();
    const nextUnbeaten = levels.find((l) => save.isUnlocked(l.id) && !save.bestFor(l.id));
    const targetLevel = nextUnbeaten ?? levels[0];
    const levelId = targetLevel?.id ?? '1-1';

    sfx.play('ui');
    sfx.startMusic(targetLevel?.theme ?? 'meadow');
    gameState.startRun(levelId);

    this.cameras.main.fadeOut(160, 10, 14, 31);
    this.time.delayedCall(165, () => {
      this.scene.start(SCENES.GAME, { levelId });
    });
  }

  private openLevelSelect(): void {
    if (this.transitioning) return;
    this.transitioning = true;

    sfx.play('ui');
    sfx.startMusic('meadow');

    this.cameras.main.fadeOut(160, 10, 14, 31);
    this.time.delayedCall(165, () => {
      this.scene.start(SCENES.LEVEL_SELECT);
    });
  }

  private resetProgressShortcut(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      sfx.play('ui');
      this.footer.setText('Press R again to erase saved progress').setColor('#ffb4b4');
      this.time.delayedCall(2500, () => {
        if (!this.resetArmed) return;
        this.resetArmed = false;
        this.footer.setText(this.defaultFooterText()).setColor('#9fb4cc');
      });
      return;
    }

    save.reset();
    sfx.play('shard');
    this.resetArmed = false;
    this.footer.setText('Saved progress erased.').setColor('#7ef2d0');
    this.refreshProgressDisplay();
  }

  private refreshProgressDisplay(): void {
    if (this.progressLabel?.active) {
      this.progressLabel.setText(this.describeSavedProgress());
    }
    // Refresh unlocked badge on LEVEL SELECT button by restarting cleanly if needed
    const total = WORLDS.flatMap((w) => w.levels).length;
    const unlocked = WORLDS.flatMap((w) => w.levels).filter((l) => save.isUnlocked(l.id)).length;
    const selectContainer = this.menuEntries[1]?.container;
    const badgeChild = selectContainer?.list.find(
      (obj) => obj instanceof Phaser.GameObjects.Text && /\d+\/\d+/.test(obj.text),
    ) as Phaser.GameObjects.Text | undefined;
    badgeChild?.setText(`${unlocked}/${total}`);
  }

  private describeSavedProgress(): string {
    const levels = allLevels();
    const unlocked = levels.filter((l) => save.isUnlocked(l.id));
    const cleared = levels.filter((l) => Boolean(save.bestFor(l.id)));
    if (cleared.length === 0) {
      return '◆ Ready to begin: Realm 1-1 Forgotten Meadow';
    }
    if (cleared.length >= levels.length) {
      return `◆ All ${levels.length} Realms Purified · Select any realm or replay`;
    }
    const next = unlocked[unlocked.length - 1];
    return `◆ Campaign Progress: ${cleared.length}/${levels.length} Cleared · Next: ${next?.name ?? '1-1'}`;
  }

  private defaultFooterText(): string {
    return 'DECODIFY: THE LOST CODE   ·   Press R twice to reset saved progress';
  }
}
