import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import { seededRandom } from '@/utils/math';
import type { Theme } from '@/types';

/**
 * Multi-layer pixel-art fantasy parallax backdrop tailored to each realm:
 *  - Forgotten Meadow (`meadow`): sunlit sky bands, pine ridges, mossy ruin monoliths, golden pollen
 *  - Crystal Caverns (`crystal`): cavern roof silhouettes, glowing blue/purple crystal spires, spores
 *  - Corrupted Temple (`temple`): eclipsed rune moon, shattered dark-purple obelisks, corrupted glitch motes
 *
 * Pre-rendered onto static scroll-factor Graphics layers plus a tiny low-rate particle emitter
 * so per-frame CPU/GPU overhead remains negligible at 60 FPS.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const style = theme.style ?? 'meadow';
  scene.cameras.main.setBackgroundColor(theme.sky);

  // --- Layer 0: Pixel-art sky gradient bands & celestial body (pinned) ---
  const skyLayer = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.background + 1);

  if (theme.skyTop !== undefined) {
    skyLayer.fillStyle(theme.skyTop, 1);
    skyLayer.fillRect(0, 0, GAME.WIDTH, 150);
    skyLayer.fillStyle(theme.sky, 1);
    skyLayer.fillRect(0, 142, GAME.WIDTH, 8);
  }
  if (theme.skyHorizon !== undefined) {
    skyLayer.fillStyle(theme.skyHorizon, 0.55);
    skyLayer.fillRect(0, GAME.HEIGHT - 190, GAME.WIDTH, 190);
    skyLayer.fillStyle(theme.skyHorizon, 0.85);
    skyLayer.fillRect(0, GAME.HEIGHT - 95, GAME.WIDTH, 95);
  }

  // Pixel stars / cavern sparkles in sky
  const starRand = seededRandom(style === 'meadow' ? 11 : style === 'crystal' ? 29 : 47);
  if (style !== 'meadow') {
    for (let i = 0; i < 38; i++) {
      const sx = Math.floor(starRand() * GAME.WIDTH);
      const sy = Math.floor(starRand() * 290);
      const size = starRand() > 0.72 ? 3 : 2;
      const color = starRand() > 0.5 ? (theme.accent ?? 0xffffff) : (theme.glow ?? 0xffffff);
      skyLayer.fillStyle(color, 0.35 + starRand() * 0.45);
      skyLayer.fillRect(sx, sy, size, size);
    }
  }

  // Celestial focal point (Golden Sun / Subterranean Core / Corrupted Eclipse Moon)
  const orbX = GAME.WIDTH - 156;
  const orbY = 108;
  if (style === 'meadow') {
    skyLayer.fillStyle(0xfff3b0, 0.22);
    skyLayer.fillCircle(orbX, orbY, 82);
    skyLayer.fillStyle(0xffe680, 0.42);
    skyLayer.fillCircle(orbX, orbY, 50);
    skyLayer.fillStyle(0xffffff, 0.75);
    skyLayer.fillCircle(orbX, orbY, 30);
  } else if (style === 'crystal') {
    skyLayer.fillStyle(0xa855f7, 0.16);
    skyLayer.fillCircle(orbX, orbY, 84);
    skyLayer.fillStyle(0x5ce1e6, 0.24);
    skyLayer.fillCircle(orbX, orbY, 48);
    // Floating diamond cavern core
    skyLayer.fillStyle(0x7ef2d0, 0.5);
    skyLayer.fillTriangle(orbX, orbY - 26, orbX + 20, orbY, orbX - 20, orbY);
    skyLayer.fillTriangle(orbX, orbY + 26, orbX + 20, orbY, orbX - 20, orbY);
  } else if (style === 'core') {
    // Corrupted Core glowing singularity portal in the fortress sky
    skyLayer.fillStyle(0xa855f7, 0.16);
    skyLayer.fillCircle(orbX, orbY, 92);
    skyLayer.fillStyle(0x56d9e8, 0.22);
    skyLayer.fillCircle(orbX, orbY, 64);
    skyLayer.fillStyle(0x070412, 0.96);
    skyLayer.fillCircle(orbX, orbY, 42);
    skyLayer.lineStyle(2, 0x56d9e8, 0.75);
    skyLayer.strokeCircle(orbX, orbY, 48);
    skyLayer.lineStyle(2, 0xa855f7, 0.65);
    skyLayer.strokeCircle(orbX, orbY, 68);
    // Orbiting digital data shards
    skyLayer.fillStyle(0x56d9e8, 0.85);
    skyLayer.fillRect(orbX - 58, orbY - 6, 8, 8);
    skyLayer.fillRect(orbX + 52, orbY + 4, 8, 8);
    skyLayer.fillStyle(0xa855f7, 0.85);
    skyLayer.fillRect(orbX - 6, orbY - 60, 7, 7);
    skyLayer.fillRect(orbX + 2, orbY + 54, 7, 7);
  } else {
    // Corrupted Temple eclipsed rune moon
    skyLayer.fillStyle(0xf43f5e, 0.22);
    skyLayer.fillCircle(orbX, orbY, 74);
    skyLayer.fillStyle(0xc084fc, 0.38);
    skyLayer.fillCircle(orbX, orbY, 48);
    skyLayer.fillStyle(theme.skyTop ?? 0x0f071c, 0.94);
    skyLayer.fillCircle(orbX - 8, orbY - 4, 38);
    // Digital corruption pixel fragments around eclipse
    skyLayer.fillStyle(0xf43f5e, 0.7);
    skyLayer.fillRect(orbX + 34, orbY - 26, 6, 6);
    skyLayer.fillRect(orbX - 48, orbY + 18, 5, 5);
    skyLayer.fillRect(orbX + 24, orbY + 32, 8, 4);
  }

  // --- Layer 1: Clouds / Cavern Mist / Corrupted Drift (scrollFactor 0.1) ---
  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, style === 'meadow' ? 0.78 : 0.32);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 250) {
    const y = 68 + ((seed = (seed * 7 + 5) % 11) / 11) * 104;
    if (style === 'temple') {
      // Angular digital mist bands
      clouds.fillRect(x - 60, y, 130, 10);
      clouds.fillRect(x - 30, y - 10, 84, 10);
    } else {
      clouds.fillRoundedRect(x - 65, y - 10, 140, 24, 8);
      clouds.fillRoundedRect(x - 30, y - 22, 88, 20, 8);
    }
  }

  // --- Layer 2: Distant Ridges / Stalactites / Temple Spires (scrollFactor 0.22) ---
  const farWidth = widthPx * 0.22 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.22).setDepth(DEPTH.hills);
  const farRand = seededRandom(101);

  if (style === 'meadow') {
    far.fillStyle(theme.hillFar, 1);
    for (let x = -80; x < farWidth + 220; x += 170) {
      far.fillEllipse(x, GAME.HEIGHT - 12, 320, 230);
      // Distant ancient ruin tower silhouette
      if (farRand() > 0.55) {
        far.fillRect(x - 16, GAME.HEIGHT - 170, 32, 70);
        far.fillRect(x - 22, GAME.HEIGHT - 178, 10, 10);
        far.fillRect(x + 12, GAME.HEIGHT - 178, 10, 10);
      }
    }
  } else if (style === 'crystal') {
    far.fillStyle(theme.hillFar, 1);
    for (let x = -60; x < farWidth + 200; x += 130) {
      const peakH = 150 + Math.floor(farRand() * 95);
      far.fillTriangle(x - 95, GAME.HEIGHT, x, GAME.HEIGHT - peakH, x + 95, GAME.HEIGHT);
      // Distant cavern ceiling stalactites
      const topH = 45 + Math.floor(farRand() * 65);
      far.fillTriangle(x - 50, 0, x + 20, topH, x + 85, 0);
    }
  } else if (style === 'core') {
    // Towering dark digital fortress citadel & glowing energy portals
    far.fillStyle(theme.hillFar, 1);
    for (let x = -40; x < farWidth + 220; x += 140) {
      const h = 185 + Math.floor(farRand() * 95);
      far.fillRect(x - 36, GAME.HEIGHT - h, 72, h);
      far.fillRect(x - 18, GAME.HEIGHT - h - 24, 36, 24);
      // Glowing cyan & violet circuit conduits along fortress towers
      far.fillStyle(0x56d9e8, 0.42);
      far.fillRect(x - 2, GAME.HEIGHT - h + 16, 4, h - 40);
      far.fillStyle(0xa855f7, 0.38);
      far.fillRect(x - 20, GAME.HEIGHT - h + 42, 40, 3);
      far.fillStyle(theme.hillFar, 1);
    }
  } else {
    // Corrupted Temple broken obelisks & arches
    far.fillStyle(theme.hillFar, 1);
    for (let x = -40; x < farWidth + 200; x += 150) {
      const h = 160 + Math.floor(farRand() * 80);
      far.fillRect(x - 26, GAME.HEIGHT - h, 52, h);
      far.fillTriangle(x - 26, GAME.HEIGHT - h, x, GAME.HEIGHT - h - 26, x + 26, GAME.HEIGHT - h);
      // Glowing rune window inside distant obelisk
      far.fillStyle(theme.glow ?? 0xc084fc, 0.35);
      far.fillRect(x - 4, GAME.HEIGHT - h + 24, 8, 28);
      far.fillStyle(theme.hillFar, 1);
    }
  }

  // --- Layer 3: Mid-Ground Hills, Trees, Glowing Crystals & Ruins (scrollFactor 0.45) ---
  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  const nearRand = seededRandom(203);

  if (style === 'meadow') {
    near.fillStyle(theme.hillNear, 1);
    for (let x = 20; x < nearWidth + 240; x += 220) {
      near.fillEllipse(x, GAME.HEIGHT + 16, 400, 210);
      // Pixel pine tree silhouettes on hills
      for (const offset of [-54, 42]) {
        const tx = x + offset;
        const baseY = GAME.HEIGHT - 82 + Math.abs(offset) * 0.15;
        near.fillTriangle(tx - 18, baseY, tx, baseY - 36, tx + 18, baseY);
        near.fillTriangle(tx - 14, baseY - 20, tx, baseY - 52, tx + 14, baseY - 20);
      }
    }
  } else if (style === 'crystal') {
    near.fillStyle(theme.hillNear, 1);
    for (let x = 0; x < nearWidth + 240; x += 190) {
      near.fillEllipse(x, GAME.HEIGHT + 24, 340, 195);
      // Glowing blue & purple crystal clusters sprouting from cavern ridges
      const cx = x + (nearRand() > 0.5 ? 24 : -24);
      const cy = GAME.HEIGHT - 68;
      near.fillStyle(0x38bdf8, 0.5);
      near.fillTriangle(cx - 14, cy + 20, cx - 4, cy - 34, cx + 8, cy + 20);
      near.fillStyle(0xa855f7, 0.52);
      near.fillTriangle(cx + 2, cy + 20, cx + 16, cy - 24, cx + 26, cy + 20);
      near.fillStyle(0x7ef2d0, 0.7);
      near.fillTriangle(cx - 6, cy + 20, cx, cy - 18, cx + 6, cy + 20);
      near.fillStyle(theme.hillNear, 1);
    }
  } else if (style === 'core') {
    // Ancient digital structures & glowing portal arches
    near.fillStyle(theme.hillNear, 1);
    for (let x = 20; x < nearWidth + 240; x += 210) {
      near.fillRect(x - 84, GAME.HEIGHT - 84, 168, 90);
      near.fillRect(x - 52, GAME.HEIGHT - 168, 20, 88);
      near.fillRect(x + 32, GAME.HEIGHT - 168, 20, 88);
      near.fillRect(x - 56, GAME.HEIGHT - 178, 112, 14);
      // Glowing portal core inside archway
      near.fillStyle(0x56d9e8, 0.22);
      near.fillRect(x - 28, GAME.HEIGHT - 160, 56, 76);
      near.fillStyle(0xa855f7, 0.55);
      near.fillRect(x - 6, GAME.HEIGHT - 196, 12, 10);
      near.fillStyle(0x56d9e8, 0.65);
      near.fillRect(x + 62, GAME.HEIGHT - 134, 7, 7);
      near.fillStyle(theme.hillNear, 1);
    }
  } else {
    // Corrupted Temple pillars & floating digital corruption cubes
    near.fillStyle(theme.hillNear, 1);
    for (let x = 20; x < nearWidth + 240; x += 200) {
      near.fillRect(x - 90, GAME.HEIGHT - 74, 180, 80);
      near.fillRect(x - 32, GAME.HEIGHT - 148, 22, 80);
      near.fillRect(x + 14, GAME.HEIGHT - 130, 22, 62);
      // Floating corrupted glitch pixels above ruined pillars
      near.fillStyle(0xf43f5e, 0.55);
      near.fillRect(x - 26, GAME.HEIGHT - 166, 8, 8);
      near.fillStyle(0xc084fc, 0.5);
      near.fillRect(x + 20, GAME.HEIGHT - 148, 6, 6);
      near.fillStyle(theme.hillNear, 1);
    }
  }

  // --- Layer 4: Subtle Ambient Atmospheric Motes (pinned to camera, ultra-cheap) ---
  if (scene.textures.exists(TEX.particle)) {
    const moteTints =
      style === 'meadow'
        ? [0xffe680, 0xb7f0c8]
        : style === 'crystal'
          ? [0x5ce1e6, 0xc084fc, 0x7ef2d0]
          : style === 'core'
            ? [0x56d9e8, 0xa855f7, 0xf43f5e]
            : [0xf43f5e, 0xa855f7, 0xff8ba5];

    const motes = scene.add.particles(0, 0, TEX.particle, {
      x: { min: 0, max: GAME.WIDTH },
      y: { min: 40, max: GAME.HEIGHT - 20 },
      speedX: { min: -14, max: 14 },
      speedY: style === 'meadow' ? { min: -10, max: 10 } : { min: -24, max: -6 },
      lifespan: 3400,
      frequency: 260,
      quantity: 1,
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.55, end: 0 },
      tint: moteTints,
    });
    motes.setScrollFactor(0).setDepth(DEPTH.clouds + 1);
  }
}
