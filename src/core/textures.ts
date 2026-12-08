import Phaser from 'phaser';
import { seededRandom } from '@/utils/math';
import type { ThemeName } from '@/types';

/**
 * All art in Decodify is **generated at runtime** with the Canvas 2D API
 * in a cohesive pixel-art fantasy style across all three realms:
 *  - Forgotten Meadow (mossy stone & wildflower turf)
 *  - Crystal Caverns (sapphire cavern slate & glowing cyan/amethyst veins)
 *  - Corrupted Temple (carved obsidian-purple masonry & crimson digital runes)
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  guardian: 'guardian',
  codeGuardian: 'boss-code-guardian',
  npc: 'npc',
  coin: 'coin',
  codeShard: 'code-shard',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  disappearingPlatform: 'platform-phase',
  movingHazard: 'hazard-drone',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  tileCaveTop: 'tile-cave-top',
  tileCaveDirt: 'tile-cave-dirt',
  tileCaveOneway: 'tile-cave-oneway',
  tileTempleTop: 'tile-temple-top',
  tileTempleDirt: 'tile-temple-dirt',
  tileTempleOneway: 'tile-temple-oneway',
  tileCoreTop: 'tile-core-top',
  tileCoreDirt: 'tile-core-dirt',
  tileCoreOneway: 'tile-core-oneway',
} as const;

/** Resolve the matching pixel-art tileset keys for a level's theme. */
export function tilesForTheme(theme?: ThemeName): {
  top: string;
  fill: string;
  oneway: string;
} {
  if (theme === 'cave') {
    return { top: TEX.tileCaveTop, fill: TEX.tileCaveDirt, oneway: TEX.tileCaveOneway };
  }
  if (theme === 'dusk') {
    return { top: TEX.tileTempleTop, fill: TEX.tileTempleDirt, oneway: TEX.tileTempleOneway };
  }
  if (theme === 'core') {
    return { top: TEX.tileCoreTop, fill: TEX.tileCoreDirt, oneway: TEX.tileCoreOneway };
  }
  return { top: TEX.tileGrass, fill: TEX.tileDirt, oneway: TEX.tileOneway };
}

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

/* ----------------------------------------------------- Forgotten Meadow */

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#5c3d28';
  ctx.fillRect(0, 0, 32, 32);

  // Subtle carved ruin-stone mortar & warm soil mottling
  ctx.fillStyle = '#472e1e';
  ctx.fillRect(0, 22, 32, 10);
  ctx.fillRect(0, 15, 32, 1);
  ctx.fillRect(15, 0, 1, 15);
  ctx.fillRect(7, 16, 1, 16);

  const rand = seededRandom(7);
  ctx.fillStyle = '#734f36';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(2 + Math.floor(rand() * 26), 4 + Math.floor(rand() * 24), 3, 2);
  }
  ctx.fillStyle = '#3b2416';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(2 + Math.floor(rand() * 26), 8 + Math.floor(rand() * 20), 2, 2);
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  // Lush pixel-art emerald turf + wildflower pixels
  ctx.fillStyle = '#2d7a47';
  ctx.fillRect(0, 0, 32, 10);
  ctx.fillStyle = '#48ad62';
  ctx.fillRect(0, 0, 32, 6);
  ctx.fillStyle = '#7ee081';
  ctx.fillRect(0, 0, 32, 2);

  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 8;
    ctx.fillStyle = '#2d7a47';
    ctx.fillRect(x, 10, 4, 3);
    ctx.fillStyle = '#48ad62';
    ctx.fillRect(x + 1, 9, 2, 3);
  }

  // Tiny wildflower glint
  ctx.fillStyle = '#ffe680';
  ctx.fillRect(6, 3, 2, 2);
  ctx.fillStyle = '#a7f3d0';
  ctx.fillRect(22, 2, 2, 2);
}

function drawOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#6e472b';
  ctx.fillRect(0, 6, 32, 9);
  ctx.fillStyle = '#9c683f';
  ctx.fillRect(0, 6, 32, 4);
  ctx.fillStyle = '#48ad62';
  ctx.fillRect(2, 5, 7, 2);
  ctx.fillRect(21, 5, 8, 2);
  ctx.fillStyle = '#3d2515';
  ctx.fillRect(0, 13, 32, 2);
  ctx.fillRect(6, 15, 3, 4);
  ctx.fillRect(23, 15, 3, 4);
}

/* ------------------------------------------------------ Crystal Caverns */

function drawCaveDirt(ctx: Ctx): void {
  ctx.fillStyle = '#1e2246';
  ctx.fillRect(0, 0, 32, 32);

  ctx.fillStyle = '#151836';
  ctx.fillRect(0, 20, 32, 12);
  ctx.fillStyle = '#2c3166';
  ctx.fillRect(2, 3, 12, 8);
  ctx.fillRect(17, 13, 12, 7);

  // Glowing cyan & amethyst crystal veins inside cavern stone
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(6, 14, 4, 2);
  ctx.fillRect(9, 16, 2, 3);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(21, 6, 3, 2);
  ctx.fillRect(23, 8, 2, 3);

  ctx.strokeStyle = 'rgba(10, 12, 28, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawCaveTop(ctx: Ctx): void {
  drawCaveDirt(ctx);

  ctx.fillStyle = '#343b7a';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#4f5bd5';
  ctx.fillRect(0, 0, 32, 5);
  ctx.fillStyle = '#5ce1e6';
  ctx.fillRect(0, 0, 32, 2);

  // Embedded crystal facets along top edge
  for (let i = 0; i < 4; i++) {
    const x = 3 + i * 8;
    ctx.fillStyle = i % 2 === 0 ? '#5ce1e6' : '#c084fc';
    ctx.fillRect(x, 2, 3, 3);
    ctx.fillStyle = '#262b5c';
    ctx.fillRect(x, 9, 3, 3);
  }
}

function drawCaveOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#312e81';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#5ce1e6';
  ctx.fillRect(0, 6, 32, 3);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(4, 14, 4, 4);
  ctx.fillRect(14, 14, 4, 6);
  ctx.fillRect(24, 14, 4, 4);
}

/* ----------------------------------------------------- Corrupted Temple */

function drawTempleDirt(ctx: Ctx): void {
  ctx.fillStyle = '#241438';
  ctx.fillRect(0, 0, 32, 32);

  // Carved obsidian temple brick lines
  ctx.fillStyle = '#170b26';
  ctx.fillRect(0, 15, 32, 2);
  ctx.fillRect(15, 0, 2, 15);
  ctx.fillRect(7, 17, 2, 15);

  ctx.fillStyle = '#351e52';
  ctx.fillRect(2, 2, 11, 4);
  ctx.fillRect(11, 19, 16, 4);

  // Corrupted digital rune circuits
  ctx.fillStyle = 'rgba(244, 63, 94, 0.55)';
  ctx.fillRect(5, 8, 5, 2);
  ctx.fillRect(9, 8, 2, 4);
  ctx.fillStyle = 'rgba(192, 132, 252, 0.5)';
  ctx.fillRect(20, 24, 6, 2);

  ctx.strokeStyle = 'rgba(9, 4, 18, 0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawTempleTop(ctx: Ctx): void {
  drawTempleDirt(ctx);

  ctx.fillStyle = '#4a226e';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#6d329c';
  ctx.fillRect(0, 0, 32, 4);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(0, 0, 32, 2);

  // Alternating crimson corruption rune notches
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(4, 4, 4, 2);
  ctx.fillRect(14, 4, 4, 2);
  ctx.fillRect(24, 4, 4, 2);
}

function drawTempleOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#3b1c59';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(0, 6, 32, 2);
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(6, 9, 6, 2);
  ctx.fillRect(20, 9, 6, 2);
  ctx.fillStyle = '#1f0d33';
  ctx.fillRect(4, 14, 4, 4);
  ctx.fillRect(24, 14, 4, 4);
}

/* ------------------------------------------------------ Corrupted Core */

function drawCoreDirt(ctx: Ctx): void {
  ctx.fillStyle = '#120a24';
  ctx.fillRect(0, 0, 32, 32);

  // Dark digital fortress armor plating & glowing circuit traces
  ctx.fillStyle = '#090414';
  ctx.fillRect(0, 15, 32, 2);
  ctx.fillRect(15, 0, 2, 32);

  ctx.fillStyle = '#1e123b';
  ctx.fillRect(2, 2, 11, 11);
  ctx.fillRect(19, 19, 11, 11);

  // Cyan & violet glowing core traces
  ctx.fillStyle = 'rgba(86, 217, 232, 0.55)';
  ctx.fillRect(4, 7, 7, 2);
  ctx.fillRect(9, 5, 2, 4);
  ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
  ctx.fillRect(21, 23, 7, 2);
  ctx.fillRect(21, 23, 2, 5);

  ctx.strokeStyle = 'rgba(5, 2, 12, 0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
}

function drawCoreTop(ctx: Ctx): void {
  drawCoreDirt(ctx);

  ctx.fillStyle = '#2d1657';
  ctx.fillRect(0, 0, 32, 9);
  ctx.fillStyle = '#4c1d95';
  ctx.fillRect(0, 0, 32, 5);
  ctx.fillStyle = '#56d9e8';
  ctx.fillRect(0, 0, 32, 2);

  // Pulsing energy nodes along fortress floor trim
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(3, 4, 5, 2);
  ctx.fillRect(14, 4, 5, 2);
  ctx.fillRect(24, 4, 5, 2);
  ctx.fillStyle = '#f4f4ff';
  ctx.fillRect(15, 1, 2, 2);
}

function drawCoreOneway(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#1e103d';
  ctx.fillRect(0, 6, 32, 8);
  ctx.fillStyle = '#56d9e8';
  ctx.fillRect(0, 6, 32, 2);
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(2, 9, 8, 2);
  ctx.fillRect(22, 9, 8, 2);
  ctx.fillStyle = '#56d9e8';
  ctx.fillRect(14, 9, 4, 2);
  ctx.fillStyle = '#120826';
  ctx.fillRect(5, 14, 4, 4);
  ctx.fillRect(23, 14, 4, 4);
}

/* -------------------------------------------------- hazards & platforms */

function drawSpike(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#251d38';
  ctx.fillRect(2, 26, 28, 5);
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(x, 26);
    ctx.lineTo(x + 3.5, 11);
    ctx.lineTo(x + 7, 26);
    ctx.closePath();
    ctx.fill();

    // Glowing corrupted crimson tip for instant hazard readability
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(x + 1.8, 18);
    ctx.lineTo(x + 3.5, 11);
    ctx.lineTo(x + 5.2, 18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 3, 15, 1, 8);
  }
}

function drawSpring(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  ctx.fillStyle = '#2d334a';
  ctx.fillRect(3, 27, 26, 5);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, 26);
  ctx.lineTo(23, 23);
  ctx.lineTo(9, 20);
  ctx.lineTo(23, 17);
  ctx.stroke();
  ctx.fillStyle = '#e11d48';
  rounded(ctx, 4, 10, 24, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(9, 12, 14, 2);
}

function drawPlatform(ctx: Ctx): void {
  ctx.clearRect(0, 0, 96, 24);
  ctx.fillStyle = '#2b2547';
  rounded(ctx, 0, 2, 96, 18, 5);
  ctx.fill();
  ctx.fillStyle = '#534685';
  ctx.fillRect(2, 3, 92, 5);
  ctx.fillStyle = '#18142b';
  ctx.fillRect(2, 16, 92, 4);
  // Glowing levitation rune cores along platform
  [14, 48, 82].forEach((x) => {
    ctx.fillStyle = '#7ef2d0';
    ctx.fillRect(x - 3, 10, 6, 3);
  });
}

function drawDisappearingPlatform(ctx: Ctx): void {
  // 64×20 holographic corrupted phase platform (2 tiles wide)
  ctx.clearRect(0, 0, 64, 20);
  ctx.fillStyle = 'rgba(30, 16, 61, 0.92)';
  rounded(ctx, 1, 2, 62, 14, 4);
  ctx.fill();

  ctx.strokeStyle = '#56d9e8';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 3, 60, 12);

  // Segmented holographic phase cells
  ctx.fillStyle = '#a855f7';
  for (let x = 7; x < 56; x += 12) {
    ctx.fillRect(x, 7, 8, 4);
  }
  ctx.fillStyle = '#f4f4ff';
  ctx.fillRect(6, 4, 52, 1);
}

function drawMovingHazard(ctx: Ctx): void {
  // 28×28 spinning corrupted data saw / energy drone
  ctx.clearRect(0, 0, 28, 28);

  // 8-point saw blades
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const outerAngle = (i * Math.PI) / 4;
    const innerAngle = outerAngle + Math.PI / 8;
    const ox = 14 + Math.cos(outerAngle) * 13;
    const oy = 14 + Math.sin(outerAngle) * 13;
    const ix = 14 + Math.cos(innerAngle) * 7.5;
    const iy = 14 + Math.sin(innerAngle) * 7.5;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();

  // Dark obsidian ring + glowing violet/white core
  circle(ctx, 14, 14, 8);
  ctx.fillStyle = '#170b2b';
  ctx.fill();
  circle(ctx, 14, 14, 5);
  ctx.fillStyle = '#c084fc';
  ctx.fill();
  circle(ctx, 14, 14, 2.4);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

/* ---------------------------------------------------------------- items */

function drawCoin(ctx: Ctx): void {
  ctx.clearRect(0, 0, 24, 24);
  circle(ctx, 12, 12, 10);
  ctx.fillStyle = '#9e6308';
  ctx.fill();
  circle(ctx, 12, 12, 8.5);
  ctx.fillStyle = '#ffd166';
  ctx.fill();
  circle(ctx, 12, 12, 6);
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  // Golden pixel rune slot & bright specular highlight
  ctx.fillStyle = '#fffbeb';
  ctx.fillRect(11, 7, 2, 10);
  ctx.fillRect(8, 7, 2, 2);
}

function drawCodeShard(ctx: Ctx): void {
  ctx.clearRect(0, 0, 28, 28);

  circle(ctx, 14, 14, 13);
  ctx.fillStyle = 'rgba(92, 225, 230, 0.25)';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 2);
  ctx.lineTo(24, 14);
  ctx.lineTo(14, 26);
  ctx.lineTo(4, 14);
  ctx.closePath();
  ctx.fillStyle = '#0e7490';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 4);
  ctx.lineTo(22, 14);
  ctx.lineTo(14, 24);
  ctx.lineTo(6, 14);
  ctx.closePath();
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 4);
  ctx.lineTo(14, 14);
  ctx.lineTo(6, 14);
  ctx.closePath();
  ctx.fillStyle = '#7ef2d0';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(22, 14);
  ctx.lineTo(14, 24);
  ctx.closePath();
  ctx.fillStyle = '#a855f7';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(14, 9);
  ctx.lineTo(18, 14);
  ctx.lineTo(14, 19);
  ctx.lineTo(10, 14);
  ctx.closePath();
  ctx.fillStyle = '#f0fdff';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(11, 7, 2, 2);
}

function drawGoal(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 96);
  // Carved ancient stone plinth
  ctx.fillStyle = '#2d264c';
  ctx.fillRect(4, 86, 24, 10);
  ctx.fillStyle = '#4c417a';
  ctx.fillRect(6, 82, 20, 5);

  // Obelisk beacon pillar
  ctx.fillStyle = '#38305e';
  ctx.fillRect(12, 14, 8, 70);
  ctx.fillStyle = '#5ce1e6';
  ctx.fillRect(15, 18, 2, 62);

  // Glowing floating crystal finial
  ctx.beginPath();
  ctx.moveTo(16, 1);
  ctx.lineTo(22, 9);
  ctx.lineTo(16, 17);
  ctx.lineTo(10, 9);
  ctx.closePath();
  ctx.fillStyle = '#7ef2d0';
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 7, 2, 4);

  // Royal rune pennant banner
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.moveTo(20, 18);
  ctx.lineTo(31, 25);
  ctx.lineTo(20, 33);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(21, 24, 5, 2);
}

/* ----------------------------------------------------------- characters */

function drawNpc(ctx: Ctx): void {
  ctx.clearRect(0, 0, 32, 32);
  // Glowing crystal lantern antenna
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(15, 3, 2, 5);
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(14, 1, 4, 4);

  // Fantasy sage cloak & hood
  ctx.fillStyle = '#264673';
  rounded(ctx, 6, 7, 20, 21, 7);
  ctx.fill();
  ctx.fillStyle = '#3b82f6';
  rounded(ctx, 8, 8, 16, 9, 5);
  ctx.fill();
  // Golden stole trim
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(9, 22, 14, 2);

  // Spirit visor face
  ctx.fillStyle = '#0f172a';
  rounded(ctx, 9, 13, 14, 7, 3);
  ctx.fill();
  ctx.fillStyle = '#7ef2d0';
  ctx.fillRect(11, 15, 3, 3);
  ctx.fillRect(18, 15, 3, 3);

  // Boots
  ctx.fillStyle = '#1e293b';
  rounded(ctx, 8, 27, 6, 4, 2);
  ctx.fill();
  rounded(ctx, 18, 27, 6, 4, 2);
  ctx.fill();
}

function drawWalker(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, squash: number, footShift: number) => {
    const h = 18 + squash;
    const top = 30 - h;

    // Corrupted dorsal spikes
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(ox + 11, top - 3, 3, 4);
    ctx.fillRect(ox + 18, top - 3, 3, 4);

    // Shadow-violet body with pixel highlight
    ctx.fillStyle = '#5b21b6';
    rounded(ctx, ox + 5, top, 22, h, 7);
    ctx.fill();
    ctx.fillStyle = '#8b5cf6';
    rounded(ctx, ox + 8, top + 2, 16, 6, 4);
    ctx.fill();

    // Glowing corrupted eyes
    ctx.fillStyle = '#110c1d';
    ctx.fillRect(ox + 9, top + 7, 14, 5);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(ox + 11, top + 8, 3, 3);
    ctx.fillRect(ox + 18, top + 8, 3, 3);

    // Feet
    ctx.fillStyle = '#2e1065';
    rounded(ctx, ox + 7 + footShift, 27, 7, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - footShift, 27, 7, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 2, -1);
}

function drawGuardian(ctx: Ctx): void {
  ctx.clearRect(0, 0, 64, 32);
  const frame = (ox: number, bob: number, stride: number) => {
    const top = 6 + bob;

    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(ox + 7, top + 4);
    ctx.lineTo(ox + 4, top - 3);
    ctx.lineTo(ox + 12, top + 2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox + 25, top + 4);
    ctx.lineTo(ox + 28, top - 3);
    ctx.lineTo(ox + 20, top + 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e1b3a';
    rounded(ctx, ox + 4, top + 1, 24, 22, 6);
    ctx.fill();

    ctx.fillStyle = '#3b2d6e';
    rounded(ctx, ox + 6, top + 3, 20, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(ox + 5, top + 5, 3, 7);
    ctx.fillRect(ox + 24, top + 5, 3, 7);

    ctx.fillStyle = '#090d16';
    rounded(ctx, ox + 7, top + 8, 18, 7, 2);
    ctx.fill();

    ctx.fillStyle = '#ff3b6b';
    circle(ctx, ox + 12, top + 11.5, 2.3);
    ctx.fill();
    circle(ctx, ox + 20, top + 11.5, 2.3);
    ctx.fill();
    ctx.fillStyle = '#7ef2d0';
    ctx.fillRect(ox + 11, top + 11, 2, 1.5);
    ctx.fillRect(ox + 19, top + 11, 2, 1.5);

    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(ox + 14, top + 17, 4, 3);

    ctx.fillStyle = '#141229';
    rounded(ctx, ox + 6 + stride, 27, 8, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 18 - stride, 27, 8, 4, 2);
    ctx.fill();
  };
  frame(0, 0, 1);
  frame(32, 1, -1);
}

function drawCodeGuardian(ctx: Ctx): void {
  // Final Boss: two 48×48 frames side by side (96×48 total)
  ctx.clearRect(0, 0, 96, 48);
  const frame = (ox: number, bob: number, stride: number) => {
    const top = 6 + bob;

    // Floating arcane crown spires
    ctx.fillStyle = '#56d9e8';
    ctx.fillRect(ox + 22, 1 + bob, 4, 5);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(ox + 14, 3 + bob, 3, 4);
    ctx.fillRect(ox + 31, 3 + bob, 3, 4);

    // Sweeping dark-violet battle horns
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(ox + 10, top + 7);
    ctx.lineTo(ox + 3, top - 3);
    ctx.lineTo(ox + 16, top + 3);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox + 38, top + 7);
    ctx.lineTo(ox + 45, top - 3);
    ctx.lineTo(ox + 32, top + 3);
    ctx.closePath();
    ctx.fill();

    // Heavy armored obsidian-indigo citadel torso
    ctx.fillStyle = '#140e2b';
    rounded(ctx, ox + 7, top + 2, 34, 32, 7);
    ctx.fill();

    // Royal violet mantle & pauldrons
    ctx.fillStyle = '#3b1d70';
    rounded(ctx, ox + 5, top + 5, 38, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#56d9e8';
    ctx.fillRect(ox + 6, top + 7, 4, 8);
    ctx.fillRect(ox + 38, top + 7, 4, 8);

    // Visor helm slit
    ctx.fillStyle = '#06040f';
    rounded(ctx, ox + 12, top + 9, 24, 9, 3);
    ctx.fill();

    // Blazing dual cyber-archon eyes
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(ox + 15, top + 12, 6, 3);
    ctx.fillRect(ox + 27, top + 12, 6, 3);
    ctx.fillStyle = '#56d9e8';
    ctx.fillRect(ox + 17, top + 12, 2, 2);
    ctx.fillRect(ox + 29, top + 12, 2, 2);

    // Glowing diamond Core Reactor in chestplate
    ctx.beginPath();
    ctx.moveTo(ox + 24, top + 20);
    ctx.lineTo(ox + 30, top + 26);
    ctx.lineTo(ox + 24, top + 32);
    ctx.lineTo(ox + 18, top + 26);
    ctx.closePath();
    ctx.fillStyle = '#56d9e8';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox + 23, top + 25, 2, 2);

    // Armored greaves
    ctx.fillStyle = '#0d0920';
    rounded(ctx, ox + 10 + stride, 41, 11, 6, 2);
    ctx.fill();
    rounded(ctx, ox + 27 - stride, 41, 11, 6, 2);
    ctx.fill();
  };

  frame(0, 0, 2);
  frame(48, 1, -2);
}

function drawHero(ctx: Ctx): void {
  // Fantasy Code-Seeker: azure traveler hood/tunic, glowing cyan visor eyes, crimson rune scarf
  const cloak = '#2563eb';
  const cloakLight = '#60a5fa';
  const tunicDark = '#1e3a8a';
  const face = '#0f172a';
  const eyeGlow = '#7ef2d0';
  const scarf = '#f43f5e';
  const gold = '#ffd166';
  const boot = '#1e1b3a';

  const drawFrame = (index: number) => {
    const ox = index * HERO_FRAME_SIZE;
    ctx.save();
    ctx.clearRect(ox, 0, 32, 32);

    const isRun = index >= 1 && index <= 4;
    const phase = isRun ? index - 1 : 0;
    const bob = isRun && phase % 2 === 1 ? 1 : 0;
    const hurt = index === 7;

    let footA = 26;
    let footB = 26;
    let offA = -6;
    let offB = 2;

    if (isRun) {
      const swing = [0, 2, 0, -2][phase] ?? 0;
      const lift = [0, 1, 0, 1][phase] ?? 0;
      offA = -6 + swing;
      offB = 2 - swing;
      footA = 26 - lift;
      footB = 26 - (1 - lift);
    } else if (index === 5) {
      footA = 24;
      footB = 24;
      offA = -5;
      offB = 1;
    } else if (index === 6) {
      offA = -8;
      offB = 4;
    } else if (hurt) {
      footA = 25;
      footB = 25;
      offA = -8;
      offB = 4;
    }

    // Trailing crimson scarf tail (flutters dynamically during run/jump/fall)
    ctx.fillStyle = scarf;
    const tailY = index === 6 ? 14 : 17 + bob;
    const tailLen = isRun || index === 5 || index === 6 ? 6 : 4;
    ctx.fillRect(ox + 4, tailY, tailLen, 3);
    ctx.fillRect(ox + 3, tailY + 2, 3, 2);

    // Boots
    ctx.fillStyle = boot;
    rounded(ctx, ox + 16 + offA, footA, 6, 4, 2);
    ctx.fill();
    rounded(ctx, ox + 16 + offB, footB, 6, 4, 2);
    ctx.fill();

    // Hooded cloak & tunic body
    ctx.fillStyle = cloak;
    rounded(ctx, ox + 8, 6 + bob, 16, 21, 6);
    ctx.fill();
    // Hood crest highlight
    ctx.fillStyle = cloakLight;
    rounded(ctx, ox + 9, 6 + bob, 14, 6, 4);
    ctx.fill();
    ctx.fillRect(ox + 10, 4 + bob, 5, 3);

    // Lower tunic & golden belt buckle
    ctx.fillStyle = tunicDark;
    rounded(ctx, ox + 8, 20 + bob, 16, 7, 4);
    ctx.fill();
    ctx.fillStyle = gold;
    ctx.fillRect(ox + 15, 20 + bob, 3, 2);

    // Shadowed hood face opening
    ctx.fillStyle = face;
    rounded(ctx, ox + 11, 10 + bob, 12, 7, 3);
    ctx.fill();

    // Glowing rune eyes
    if (hurt) {
      ctx.fillStyle = '#ff8fa3';
      ctx.fillRect(ox + 13, 12 + bob, 3, 2);
      ctx.fillRect(ox + 19, 12 + bob, 3, 2);
    } else {
      ctx.fillStyle = eyeGlow;
      ctx.fillRect(ox + 13, 12 + bob, 3, 3);
      ctx.fillRect(ox + 19, 12 + bob, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + 14, 12 + bob, 1, 1);
      ctx.fillRect(ox + 20, 12 + bob, 1, 1);
    }

    // Crimson scarf collar
    ctx.fillStyle = scarf;
    rounded(ctx, ox + 8, 17 + bob, 16, 3, 1.5);
    ctx.fill();

    // Sleeves / gauntlets
    ctx.fillStyle = cloakLight;
    if (index === 5) {
      rounded(ctx, ox + 22, 9 + bob, 4, 7, 2);
      ctx.fill();
    } else {
      rounded(ctx, ox + 6, 15 + bob, 3, 6, 1.5);
      ctx.fill();
      rounded(ctx, ox + 23, 15 + bob, 3, 6, 1.5);
      ctx.fill();
    }

    // Crisp dark pixel outline
    ctx.strokeStyle = 'rgba(10, 14, 28, 0.7)';
    ctx.lineWidth = 1;
    rounded(ctx, ox + 8, 6 + bob, 16, 21, 6);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < HERO_FRAME_COUNT; i++) drawFrame(i);
}

/* ---------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);

  makeCanvas(scene, TEX.tileCaveDirt, 32, 32, drawCaveDirt);
  makeCanvas(scene, TEX.tileCaveTop, 32, 32, drawCaveTop);
  makeCanvas(scene, TEX.tileCaveOneway, 32, 32, drawCaveOneway);

  makeCanvas(scene, TEX.tileTempleDirt, 32, 32, drawTempleDirt);
  makeCanvas(scene, TEX.tileTempleTop, 32, 32, drawTempleTop);
  makeCanvas(scene, TEX.tileTempleOneway, 32, 32, drawTempleOneway);

  makeCanvas(scene, TEX.tileCoreDirt, 32, 32, drawCoreDirt);
  makeCanvas(scene, TEX.tileCoreTop, 32, 32, drawCoreTop);
  makeCanvas(scene, TEX.tileCoreOneway, 32, 32, drawCoreOneway);

  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.disappearingPlatform, 64, 20, drawDisappearingPlatform);
  makeCanvas(scene, TEX.movingHazard, 28, 28, drawMovingHazard);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.codeShard, 28, 28, drawCodeShard);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.guardian, 64, 32, drawGuardian);
  makeCanvas(scene, TEX.codeGuardian, 96, 48, drawCodeGuardian);

  // Crisp square pixel particle for cohesive pixel-art bursts
  makeCanvas(scene, TEX.particle, 6, 6, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 6, 6);
  });

  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
  addStripFrames(scene, TEX.guardian, 2, 32);
  addStripFrames(scene, TEX.codeGuardian, 2, 48);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
