export type GuardianState = 'patrol' | 'telegraph' | 'charge' | 'stagger' | 'cooldown';

export interface GuardianConfig {
  armorHits?: number;
  patrolSpeed?: number;
  enragedPatrolSpeed?: number;
  chargeSpeed?: number;
  enragedChargeSpeed?: number;
  aggroRangeX?: number;
  aggroRangeY?: number;
  telegraphMs?: number;
  chargeMs?: number;
  cooldownMs?: number;
  staggerMs?: number;
}

export interface GuardianStepInput {
  time: number;
  selfX: number;
  selfY: number;
  blockedLeft: boolean;
  blockedRight: boolean;
  hasGroundAhead: (dir: -1 | 1) => boolean;
  player?: { x: number; y: number; dead: boolean };
}

export interface GuardianStepOutput {
  state: GuardianState;
  dir: -1 | 1;
  velocityX: number;
  enteredTelegraph: boolean;
  enteredCharge: boolean;
}

/**
 * Pure, framework-free state machine for the **Corrupted Guardian** enemy.
 *
 * Behaviour loop:
 *  - Patrols solid platforms while respecting walls and cliff edges.
 *  - Locks onto nearby players on the same elevation with a readable `telegraph` pause.
 *  - Surges horizontally (`charge`), braking safely at ledges before entering `cooldown`.
 *  - Absorbs an initial stomp with its Corruption Armor (`armorHp: 2 -> 1`),
 *    entering a brief `stagger` window before patrolling faster when unarmored.
 */
export class GuardianBrain {
  state: GuardianState = 'patrol';
  dir: -1 | 1 = -1;
  armorHp: number;

  private stateUntil = 0;
  private invulnUntil = 0;

  private readonly patrolSpeed: number;
  private readonly enragedPatrolSpeed: number;
  private readonly chargeSpeed: number;
  private readonly enragedChargeSpeed: number;
  private readonly aggroRangeX: number;
  private readonly aggroRangeY: number;
  private readonly telegraphMs: number;
  private readonly chargeMs: number;
  private readonly cooldownMs: number;
  private readonly staggerMs: number;

  constructor(config: GuardianConfig = {}) {
    this.armorHp = Math.max(1, config.armorHits ?? 2);
    this.patrolSpeed = config.patrolSpeed ?? 54;
    this.enragedPatrolSpeed = config.enragedPatrolSpeed ?? 76;
    this.chargeSpeed = config.chargeSpeed ?? 134;
    this.enragedChargeSpeed = config.enragedChargeSpeed ?? 156;
    this.aggroRangeX = config.aggroRangeX ?? 185;
    this.aggroRangeY = config.aggroRangeY ?? 60;
    this.telegraphMs = config.telegraphMs ?? 220;
    this.chargeMs = config.chargeMs ?? 620;
    this.cooldownMs = config.cooldownMs ?? 850;
    this.staggerMs = config.staggerMs ?? 450;
  }

  /** True while the Guardian still has extra armor above its final hit point. */
  get armored(): boolean {
    return this.armorHp > 1;
  }

  canHurtPlayer(time: number): boolean {
    return this.armorHp > 0 && time >= this.invulnUntil && this.state !== 'stagger';
  }

  onStomped(time: number): 'killed' | 'damaged' | 'ignored' {
    if (this.armorHp <= 0 || time < this.invulnUntil) return 'ignored';

    this.armorHp -= 1;
    if (this.armorHp <= 0) return 'killed';

    this.invulnUntil = time + this.staggerMs;
    this.state = 'stagger';
    this.stateUntil = time + this.staggerMs;
    return 'damaged';
  }

  step(input: GuardianStepInput): GuardianStepOutput {
    const { time, selfX, selfY, blockedLeft, blockedRight, hasGroundAhead, player } = input;
    let enteredTelegraph = false;
    let enteredCharge = false;

    if (this.state === 'stagger') {
      if (time < this.stateUntil) {
        return { state: this.state, dir: this.dir, velocityX: 0, enteredTelegraph, enteredCharge };
      }
      this.state = 'cooldown';
      this.stateUntil = time + 360;
    }

    if (this.state === 'telegraph') {
      if (time < this.stateUntil) {
        return { state: this.state, dir: this.dir, velocityX: 0, enteredTelegraph, enteredCharge };
      }
      const blocked = (this.dir < 0 && blockedLeft) || (this.dir > 0 && blockedRight);
      if (!blocked && hasGroundAhead(this.dir)) {
        this.state = 'charge';
        this.stateUntil = time + this.chargeMs;
        enteredCharge = true;
      } else {
        this.state = 'patrol';
      }
    }

    if (this.state === 'charge') {
      const blocked = (this.dir < 0 && blockedLeft) || (this.dir > 0 && blockedRight);
      const safeAhead = hasGroundAhead(this.dir);
      if (blocked || !safeAhead || time >= this.stateUntil) {
        if (blocked || !safeAhead) {
          this.dir = (this.dir * -1) as -1 | 1;
        }
        this.state = 'cooldown';
        this.stateUntil = time + this.cooldownMs;
      } else {
        const speed = this.armored ? this.chargeSpeed : this.enragedChargeSpeed;
        return {
          state: this.state,
          dir: this.dir,
          velocityX: this.dir * speed,
          enteredTelegraph,
          enteredCharge,
        };
      }
    }

    if (this.state === 'cooldown' && time >= this.stateUntil) {
      this.state = 'patrol';
    }

    // Patrol & cooldown shared wall/ledge navigation
    if (blockedLeft) this.dir = 1;
    else if (blockedRight) this.dir = -1;

    if (!hasGroundAhead(this.dir)) {
      this.dir = (this.dir * -1) as -1 | 1;
    }

    // Check proximity aggro lock-on when actively patrolling
    if (this.state === 'patrol' && player && !player.dead) {
      const dx = player.x - selfX;
      const dy = Math.abs(player.y - selfY);
      if (Math.abs(dx) <= this.aggroRangeX && Math.abs(dx) > 10 && dy <= this.aggroRangeY) {
        const targetDir: -1 | 1 = dx < 0 ? -1 : 1;
        const targetBlocked = (targetDir < 0 && blockedLeft) || (targetDir > 0 && blockedRight);
        if (!targetBlocked && hasGroundAhead(targetDir)) {
          this.dir = targetDir;
          this.state = 'telegraph';
          this.stateUntil = time + this.telegraphMs;
          enteredTelegraph = true;
          return {
            state: this.state,
            dir: this.dir,
            velocityX: 0,
            enteredTelegraph,
            enteredCharge,
          };
        }
      }
    }

    const canWalk = hasGroundAhead(this.dir);
    const speed = this.armored ? this.patrolSpeed : this.enragedPatrolSpeed;
    return {
      state: this.state,
      dir: this.dir,
      velocityX: canWalk ? this.dir * speed : 0,
      enteredTelegraph,
      enteredCharge,
    };
  }
}
