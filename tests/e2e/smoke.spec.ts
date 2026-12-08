import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end browser verification suite for Decodify.
 *
 * Verifies:
 *  - Redesigned Main Menu boot & visual canvas fit across Desktop, Tablet, and Mobile
 *  - Enter-to-play keyboard launch
 *  - Clicking PLAY GAME with the mouse
 *  - Touch-tapping PLAY GAME on a mobile viewport
 *  - Opening/interacting with the SETTINGS overlay and R×2 save reset shortcut
 *  - Opening LEVEL SELECT and using the U judge unlock-all shortcut
 *  - Level 1-1 completion -> save persistence -> advancing to 1-2
 *  - Zero pageerror and zero console.error messages
 */

const SHOT_DIR = process.env.MENU_SHOT_DIR;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function mapCanvasPoint(
  page: Page,
  logicalX: number,
  logicalY: number,
): Promise<{ x: number; y: number }> {
  const box = await page.locator('#game canvas').boundingBox();
  expect(box).not.toBeNull();
  return {
    x: box!.x + (logicalX / 960) * box!.width,
    y: box!.y + (logicalY / 540) * box!.height,
  };
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

test('boots, starts 1-1 via Enter on Main Menu, and survives movement input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Main Menu mouse clicks: SETTINGS modal, R×2 reset, LEVEL SELECT (U unlock), and PLAY GAME', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await bootToTitle(page);

  if (SHOT_DIR) {
    await page.screenshot({ path: path.join(SHOT_DIR, 'main_menu_desktop.png') });
  }

  // 1. Click SETTINGS button (logical x=296, y=368)
  const settingsPt = await mapCanvasPoint(page, 296, 368);
  await page.mouse.click(settingsPt.x, settingsPt.y);
  await page.waitForTimeout(250);

  if (SHOT_DIR) {
    await page.screenshot({ path: path.join(SHOT_DIR, 'main_menu_settings.png') });
  }

  // Toggle SOUND & MUSIC inside modal (logical x=480, y=198)
  const audioRowPt = await mapCanvasPoint(page, 480, 198);
  await page.mouse.click(audioRowPt.x, audioRowPt.y);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => localStorage.getItem('decodify.muted.v1'))).toBe('1');
  // Unmute back
  await page.mouse.click(audioRowPt.x, audioRowPt.y);
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => localStorage.getItem('decodify.muted.v1'))).toBe('0');

  // Close SETTINGS modal with Escape
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // 2. Click LEVEL SELECT button (logical x=296, y=308) -> press U -> press Escape
  const selectPt = await mapCanvasPoint(page, 296, 308);
  await page.mouse.click(selectPt.x, selectPt.y);
  await page.waitForTimeout(450);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('KeyU');
  await page.waitForTimeout(300);
  const unlocked = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return raw?.unlocked ?? [];
  });
  expect(unlocked).toEqual(['1-1', '1-2', '1-3', '1-4', '1-5']);

  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('Title');

  // 3. Test R×2 shortcut resets saved progress back to ['1-1']
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(120);
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(150);
  const afterReset = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return raw?.unlocked ?? [];
  });
  expect(afterReset).toEqual(['1-1']);

  // 4. Click PLAY GAME button (logical x=296, y=238) -> transitions into Game + Hud
  const playPt = await mapCanvasPoint(page, 296, 238);
  await page.mouse.click(playPt.x, playPt.y);
  await page.waitForTimeout(600);
  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('Main Menu scales cleanly across Tablet and Mobile viewports and supports touch tap', async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await bootToTitle(page);

  // Tablet portrait fit check
  const tabletBox = await page.locator('#game canvas').boundingBox();
  expect(tabletBox).not.toBeNull();
  expect(tabletBox!.x).toBeGreaterThanOrEqual(-1);
  expect(tabletBox!.y).toBeGreaterThanOrEqual(0);
  expect(tabletBox!.x + tabletBox!.width).toBeLessThanOrEqual(769);
  expect(tabletBox!.y + tabletBox!.height).toBeLessThanOrEqual(1025);

  if (SHOT_DIR) {
    await page.screenshot({ path: path.join(SHOT_DIR, 'main_menu_tablet.png') });
  }

  // Mobile landscape fit check + real touchscreen tap on PLAY GAME
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(250);
  const mobileBox = await page.locator('#game canvas').boundingBox();
  expect(mobileBox).not.toBeNull();
  expect(mobileBox!.x).toBeGreaterThanOrEqual(0);
  expect(mobileBox!.y).toBeGreaterThanOrEqual(-1);
  expect(mobileBox!.x + mobileBox!.width).toBeLessThanOrEqual(845);
  expect(mobileBox!.y + mobileBox!.height).toBeLessThanOrEqual(391);

  if (SHOT_DIR) {
    await page.screenshot({ path: path.join(SHOT_DIR, 'main_menu_mobile.png') });
  }

  const tapPt = await mapCanvasPoint(page, 296, 238);
  await page.touchscreen.tap(tapPt.x, tapPt.y);
  await page.waitForTimeout(600);
  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');

  expect(errors, errors.join('\n')).toEqual([]);
  await context.close();
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});
