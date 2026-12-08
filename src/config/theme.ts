import type { Theme, ThemeName } from '@/types';

/**
 * Pixel-art fantasy world themes:
 *  - `meadow`: Forgotten Meadow — lush emerald flora, sunlit sky, ancient mossy ruins
 *  - `cave`:   Crystal Caverns — deep sapphire cavern, glowing cyan & amethyst crystals
 *  - `dusk`:   Corrupted Temple — dark royal-purple sanctum, magenta-crimson digital corruption
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x5da9d6,
    skyTop: 0x3b7fb5,
    skyHorizon: 0x9be0cb,
    hillFar: 0x4b8f6d,
    hillNear: 0x2f6b4f,
    cloud: 0xf4fff8,
    accent: 0x7ee081,
    glow: 0xffe680,
    style: 'meadow',
  },
  cave: {
    sky: 0x111633,
    skyTop: 0x090c1f,
    skyHorizon: 0x232457,
    hillFar: 0x1e2552,
    hillNear: 0x2d2463,
    cloud: 0x4d4c8a,
    accent: 0x5ce1e6,
    glow: 0xa855f7,
    style: 'crystal',
  },
  dusk: {
    sky: 0x1c1030,
    skyTop: 0x0f071c,
    skyHorizon: 0x3b1854,
    hillFar: 0x2d1747,
    hillNear: 0x421c5c,
    cloud: 0x83387d,
    accent: 0xf43f5e,
    glow: 0xc084fc,
    style: 'temple',
  },
  core: {
    sky: 0x0b0718,
    skyTop: 0x05030c,
    skyHorizon: 0x240d40,
    hillFar: 0x160c2e,
    hillNear: 0x241145,
    cloud: 0x6b21a8,
    accent: 0x56d9e8,
    glow: 0xa855f7,
    style: 'core',
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}
