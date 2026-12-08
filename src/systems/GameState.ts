import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, shards, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  /** Code Shards collected across the whole run. */
  shards = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  /** Code Shards collected in the current level attempt. */
  levelShards = 0;
  /** Total Code Shards placed in the current level. */
  levelTotalShards = 0;
  /** Deaths suffered on the current level during this run. */
  levelDeaths = 0;
  currentLevelId = '';

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.shards = 0;
    this.score = 0;
    this.levelDeaths = 0;
    this.currentLevelId = '';
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string, totalShards = 0): void {
    if (this.currentLevelId !== levelId) {
      this.levelDeaths = 0;
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelShards = 0;
    this.levelTotalShards = totalShards;
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addShard(bonusPoints = 100): void {
    this.shards += 1;
    this.levelShards += 1;
    this.addScore(bonusPoints);
    bus.emit('shards:changed', {
      shards: this.shards,
      levelShards: this.levelShards,
      levelTotalShards: this.levelTotalShards,
    });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    this.levelDeaths += 1;
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.shards = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelShards = 0;
    this.levelTotalShards = 0;
    this.levelDeaths = 0;
    this.currentLevelId = '';
  }
}

export const gameState = new GameState();
