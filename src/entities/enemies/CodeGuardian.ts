import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import { sfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { Enemy } from '@/entities/Enemy';
import { CodeGuardianBrain } from '@/entities/enemies/CodeGuardianBrain';
import type { GameScene } from '@/scenes/GameScene';

export interface CodeGuardianOptions {
  maxHp?: number;
  /** Left arena boundary in tiles. */
  minTileX?: number;
  /** Right arena boundary in tiles. */
  maxTileX?: number;
}

/**
 * **Code Guardian** — The 3-phase Final Boss guarding the Corrupted Core in Level 5.
 *
 * Seals the Core Purification Beacon (`goal`) while alive, broadcasts its health
 * and phase to `HudScene`, executes telegraphed ground shockwaves, energy orb
 * volleys, and Phase 3 combo attacks + outer-arena floor corruption, and triggers
 * the Core restoration climax when defeated.
 */
export class CodeGuardian extends Enemy {
  readonly brain: CodeGuardianBrain;

  private wardRing: Phaser.GameObjects.Ellipse;
  private telegraphLabel?: Phaser.GameObjects.Text;
  private coreSealGraphic?: Phaser.GameObjects.Ellipse;
  private coreSealLocked = false;
  private spawnedProjectiles = new Set<Phaser.GameObjects.GameObject>();
  private edgeWarnings: Phaser.GameObjects.Rectangle[] = [];
  private edgeHazards: Phaser.GameObjects.Rectangle[] = [];

  constructor(scene: GameScene, x: number, y: number, options: CodeGuardianOptions = {}) {
    // Shift upward by 8 px so the 48×48 boss stands flush on the 32×32 floor grid
    super(scene, x, y - 8, TEX.codeGuardian, 0);

    const arenaMinX =
      options.minTileX !== undefined ? options.minTileX * GAME.TILE_SIZE : x - 14 * GAME.TILE_SIZE;
    const arenaMaxX =
      options.maxTileX !== undefined ? options.maxTileX * GAME.TILE_SIZE : x + 9 * GAME.TILE_SIZE;

    this.brain = new CodeGuardianBrain({
      maxHp: options.maxHp ?? 6,
      arenaMinX,
      arenaMaxX,
    });
    this.points = 1000;

    scene.groups.enemies.add(this);

    this.body.setSize(34, 42);
    this.body.setOffset(7, 6);
    this.play('code-guardian-idle');

    this.wardRing = scene.add
      .ellipse(this.x, this.y, 56, 56, 0x56d9e8, 0.08)
      .setStrokeStyle(2, 0x56d9e8, 0.75)
      .setDepth(DEPTH.enemies - 1)
      .setVisible(false);

    this.once('destroy', () => {
      this.cleanupArenaEffects();
      this.wardRing.destroy();
      this.telegraphLabel?.destroy();
      this.coreSealGraphic?.destroy();
    });
  }

  override canHurtPlayer(time: number): boolean {
    return this.alive && this.brain.canHurtPlayer(time);
  }

  override onStomped(time: number): 'killed' | 'damaged' | 'ignored' {
    if (!this.alive) return 'ignored';
    const gameScene = this.scene as GameScene;
    const res = this.brain.onStomped(time, gameScene.player?.x);

    if (res.outcome === 'ignored') return 'ignored';

    if (res.outcome === 'damaged') {
      sfx.play('bossHit');
      this.setTint(0xffffff);
      this.scene.time.delayedCall(130, () => {
        if (this.active && this.alive) this.applyPhaseTint();
      });

      this.emitBossHud(true);

      if (res.phaseChanged) {
        const msg =
          res.phase === 2
            ? 'CODE GUARDIAN — PHASE 2: OVERCLOCK!'
            : 'CODE GUARDIAN — PHASE 3: CORE CRITICAL!';
        bus.emit('toast', { text: msg });
        this.scene.cameras.main.flash(150, 190, 90, 255);
      }
      return 'damaged';
    }

    // Final blow — Boss defeated!
    this.triggerVictoryClimax();
    return 'killed';
  }

  protected override tick(time: number, _delta: number): void {
    const gameScene = this.scene as GameScene;
    this.ensureCoreBeaconSealed(gameScene);

    const out = this.brain.step({
      time,
      selfX: this.x,
      selfY: this.y,
      blockedLeft: this.body.blocked.left,
      blockedRight: this.body.blocked.right,
      player: gameScene.player,
    });

    if (out.activatedJustNow) {
      this.emitBossHud(true);
      bus.emit('toast', {
        text: 'THE CODE GUARDIAN AWAKENS! Dodge its shockwaves and stomp its exposed core!',
      });
    }

    this.setVelocityX(out.velocityX);
    this.setFlipX(out.dir > 0);

    // Ward shield ring during post-hit invulnerability
    this.wardRing.setPosition(this.x, this.y + 2);
    this.wardRing.setVisible(out.shielded);
    if (out.shielded) {
      this.wardRing.setScale(1 + 0.08 * Math.sin(time / 45));
    }

    // Telegraph visual badge
    if (
      out.state === 'telegraph_slam' ||
      out.state === 'telegraph_volley' ||
      out.state === 'telegraph_combo'
    ) {
      const cue =
        out.state === 'telegraph_slam'
          ? '⚡ SLAM!'
          : out.state === 'telegraph_volley'
            ? '◈ VOLLEY!'
            : '☠ COMBO!';
      this.showTelegraphLabel(cue);
      this.setTint(0xff4d79);
    } else {
      this.clearTelegraphLabel();
      this.applyPhaseTint();
    }

    // Execute attacks
    if (out.spawnShockwave) {
      this.fireGroundShockwaves(out.shockwaveSpeed);
    }
    if (out.spawnVolley) {
      this.fireEnergyVolley(out.dir);
    }
    if (out.spawnComboOrb) {
      this.fireHorizontalOrb(out.dir, 220);
    }

    // Phase 3 reduced safe floor zones
    if (out.edgeCorruptionWarning && this.edgeWarnings.length === 0) {
      this.spawnEdgeCorruptionWarnings();
    }
    if (out.edgeCorruptionActive && this.edgeHazards.length === 0) {
      this.activateEdgeCorruptionHazards();
    }
  }

  private ensureCoreBeaconSealed(gameScene: GameScene): void {
    if (this.coreSealLocked) return;
    const goal = gameScene.level?.goal;
    if (!goal) return;

    this.coreSealLocked = true;
    goal.body.enable = false;
    goal.setAlpha(0.35);

    this.coreSealGraphic = this.scene.add
      .ellipse(goal.x, goal.y - 44, 46, 94, 0xf43f5e, 0.14)
      .setStrokeStyle(2, 0xf43f5e, 0.8)
      .setDepth(DEPTH.items + 1);

    this.scene.tweens.add({
      targets: this.coreSealGraphic,
      scaleX: 1.12,
      alpha: 0.45,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private fireGroundShockwaves(speed: number): void {
    const gameScene = this.scene as GameScene;
    sfx.play('shockwave');
    this.scene.cameras.main.shake(95, 0.004);

    const floorY = this.body.bottom - 7;
    for (const dir of [-1, 1] as const) {
      const wave = this.scene.add
        .rectangle(this.x + dir * 20, floorY, 22, 13, 0x56d9e8, 0.92)
        .setStrokeStyle(2, 0xa855f7, 1)
        .setDepth(DEPTH.hazards + 2);

      this.scene.physics.add.existing(wave);
      gameScene.groups.projectiles.add(wave);

      const body = wave.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      body.setVelocityX(dir * speed);

      this.trackProjectile(wave, 2100);
    }
  }

  private fireEnergyVolley(dir: -1 | 1): void {
    sfx.play('echoJump');
    // Two readable energy orbs: one level, one angled upward
    this.spawnOrb(dir * 205, -8, 0xc084fc);
    this.scene.time.delayedCall(210, () => {
      if (!this.active || !this.alive) return;
      this.spawnOrb(dir * 195, -75, 0x56d9e8);
    });
  }

  private fireHorizontalOrb(dir: -1 | 1, speed: number): void {
    sfx.play('echoJump');
    this.spawnOrb(dir * speed, 0, 0xf43f5e);
  }

  private spawnOrb(vx: number, vy: number, color: number): void {
    const gameScene = this.scene as GameScene;
    const orb = this.scene.add
      .rectangle(this.x + Math.sign(vx) * 20, this.y - 4, 14, 14, color, 0.95)
      .setStrokeStyle(2, 0xffffff, 0.9)
      .setDepth(DEPTH.hazards + 2);

    this.scene.physics.add.existing(orb);
    gameScene.groups.projectiles.add(orb);

    const body = orb.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    body.setVelocity(vx, vy);

    this.scene.tweens.add({
      targets: orb,
      angle: 180,
      duration: 500,
      repeat: -1,
    });

    this.trackProjectile(orb, 2400);
  }

  private trackProjectile(obj: Phaser.GameObjects.GameObject, lifespanMs: number): void {
    this.spawnedProjectiles.add(obj);
    obj.once('destroy', () => this.spawnedProjectiles.delete(obj));

    this.scene.time.delayedCall(lifespanMs, () => {
      if (obj.active) obj.destroy();
    });
  }

  private spawnEdgeCorruptionWarnings(): void {
    const floorY = this.body.bottom - 5;
    for (const cx of [this.brain.arenaMinX + 32, this.brain.arenaMaxX - 32]) {
      const warn = this.scene.add
        .rectangle(cx, floorY, 60, 10, 0xf43f5e, 0.35)
        .setStrokeStyle(1.5, 0xffc857, 0.85)
        .setDepth(DEPTH.hazards + 1);
      this.scene.tweens.add({
        targets: warn,
        alpha: 0.75,
        duration: 180,
        yoyo: true,
        repeat: -1,
      });
      this.edgeWarnings.push(warn);
    }
  }

  private activateEdgeCorruptionHazards(): void {
    this.edgeWarnings.forEach((w) => w.destroy());
    this.edgeWarnings = [];

    const gameScene = this.scene as GameScene;
    const floorY = this.body.bottom - 6;

    for (const cx of [this.brain.arenaMinX + 32, this.brain.arenaMaxX - 32]) {
      const zone = this.scene.add
        .rectangle(cx, floorY, 58, 12, 0xe11d48, 0.88)
        .setStrokeStyle(2, 0xc084fc, 0.95)
        .setDepth(DEPTH.hazards + 2);

      this.scene.physics.add.existing(zone);
      gameScene.groups.projectiles.add(zone);

      const body = zone.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);

      this.edgeHazards.push(zone);
    }
  }

  private triggerVictoryClimax(): void {
    const gameScene = this.scene as GameScene;
    this.cleanupArenaEffects();
    this.clearTelegraphLabel();
    this.wardRing.setVisible(false);

    this.emitBossHud(false);
    sfx.play('win');
    this.scene.cameras.main.flash(240, 190, 255, 250);
    this.scene.cameras.main.shake(220, 0.007);

    // Unseal & illuminate the Core Purification Beacon!
    const goal = gameScene.level?.goal;
    if (goal) {
      this.coreSealGraphic?.destroy();
      this.coreSealGraphic = undefined;
      goal.body.enable = true;
      goal.setAlpha(1);

      const pillar = this.scene.add
        .rectangle(goal.x, goal.y - 140, 38, 280, 0x56d9e8, 0.24)
        .setDepth(DEPTH.items - 1);
      this.scene.tweens.add({
        targets: pillar,
        alpha: 0.08,
        scaleX: 1.3,
        duration: 900,
        yoyo: true,
        repeat: -1,
      });
    }

    // Celebratory disintegration burst
    for (const [offset, tint] of [
      [-14, 0x56d9e8],
      [0, 0xffc857],
      [14, 0xa855f7],
    ] as const) {
      const emitter = this.scene.add.particles(this.x + offset, this.y, TEX.particle, {
        speed: { min: 70, max: 230 },
        angle: { min: 0, max: 360 },
        lifespan: 620,
        scale: { start: 1.1, end: 0 },
        alpha: { start: 1, end: 0 },
        tint,
        emitting: false,
      });
      emitter.setDepth(DEPTH.effects + 1);
      emitter.explode(16);
      this.scene.time.delayedCall(700, () => emitter.destroy());
    }

    bus.emit('toast', {
      text: 'THE CODE GUARDIAN IS FALLEN! Step into the Core Beacon to restore the Lost Code!',
    });

    this.kill();
  }

  private cleanupArenaEffects(): void {
    for (const proj of this.spawnedProjectiles) {
      if (proj.active) proj.destroy();
    }
    this.spawnedProjectiles.clear();
    this.edgeWarnings.forEach((w) => w.destroy());
    this.edgeWarnings = [];
    this.edgeHazards.forEach((h) => h.destroy());
    this.edgeHazards = [];
  }

  private showTelegraphLabel(text: string): void {
    if (!this.telegraphLabel) {
      this.telegraphLabel = this.scene.add
        .text(this.x, this.y - 34, text, {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffc857',
          stroke: '#090c18',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.effects + 1);
    } else {
      this.telegraphLabel.setText(text).setPosition(this.x, this.y - 34).setVisible(true);
    }
  }

  private clearTelegraphLabel(): void {
    this.telegraphLabel?.setVisible(false);
  }

  private applyPhaseTint(): void {
    const phase = this.brain.phase;
    if (phase === 1) this.clearTint();
    else if (phase === 2) this.setTint(0xd8b4fe);
    else this.setTint(0xff6b8b);
  }

  private emitBossHud(active: boolean): void {
    bus.emit('boss:health', {
      name: 'CODE GUARDIAN',
      hp: this.brain.hp,
      maxHp: this.brain.maxHp,
      phase: this.brain.phase,
      active,
    });
  }
}
