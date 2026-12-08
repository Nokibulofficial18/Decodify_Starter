export type BossPhase = 1 | 2 | 3;

export type BossState =
  | 'dormant'
  | 'patrol'
  | 'telegraph_slam'
  | 'telegraph_volley'
  | 'telegraph_combo'
  | 'combo_followup'
  | 'recover'
  | 'reposition';

export interface CodeGuardianConfig {
  maxHp?: number;
  arenaMinX: number;
  arenaMaxX: number;
  activationRangeX?: number;
}

export interface BossStepInput {
  time: number;
  selfX: number;
  selfY: number;
  blockedLeft: boolean;
  blockedRight: boolean;
  player?: { x: number; y: number; dead: boolean };
}

export interface BossStepOutput {
  activatedJustNow: boolean;
  phase: BossPhase;
  state: BossState;
  dir: -1 | 1;
  velocityX: number;
  shielded: boolean;
  spawnShockwave: boolean;
  shockwaveSpeed: number;
  spawnVolley: boolean;
  spawnComboOrb: boolean;
  edgeCorruptionWarning: boolean;
  edgeCorruptionActive: boolean;
}

export interface BossStompResult {
  outcome: 'damaged' | 'killed' | 'ignored';
  phaseChanged: boolean;
  phase: BossPhase;
  hp: number;
}

/**
 * Pure, framework-free 3-phase combat state machine for **Code Guardian**
 * (Level 5 Final Boss).
 *
 * Phase 1 (HP 6-5): Predictable patrol + telegraphed Ground Shockwave slam.
 * Phase 2 (HP 4-3): Faster movement, aimed Energy Projectile volleys, more frequent shockwaves.
 * Phase 3 (HP 2-1): Rapid movement, Shockwave + Energy Orb combination attack,
 *                   and telegraphed outer-arena edge corruption (reduced safe floor).
 *
 * Post-stomp 1100 ms ward shield + reposition prevents infinite mid-air pogo exploits
 * while giving 520 ms of contact-damage grace so the player bounces off safely.
 */
export class CodeGuardianBrain {
  readonly maxHp: number;
  hp: number;
  state: BossState = 'dormant';
  dir: -1 | 1 = -1;
  activated = false;

  readonly arenaMinX: number;
  readonly arenaMaxX: number;
  private readonly activationRangeX: number;

  private stateUntil = 0;
  private nextAttackAt = 0;
  private invulnUntil = 0;
  private hurtGraceUntil = 0;
  private attackIndex = 0;
  private phase3EnteredAt: number | null = null;

  constructor(config: CodeGuardianConfig) {
    this.maxHp = Math.max(3, config.maxHp ?? 6);
    this.hp = this.maxHp;
    this.arenaMinX = config.arenaMinX;
    this.arenaMaxX = config.arenaMaxX;
    this.activationRangeX = config.activationRangeX ?? 540;
  }

  get phase(): BossPhase {
    const ratio = this.hp / this.maxHp;
    if (ratio > 2 / 3) return 1;
    if (ratio > 1 / 3) return 2;
    return 3;
  }

  isShielded(time: number): boolean {
    return this.hp > 0 && time < this.invulnUntil;
  }

  canHurtPlayer(time: number): boolean {
    return this.hp > 0 && time >= this.hurtGraceUntil;
  }

  onStomped(time: number, playerX?: number): BossStompResult {
    if (this.hp <= 0 || time < this.invulnUntil) {
      return { outcome: 'ignored', phaseChanged: false, phase: this.phase, hp: this.hp };
    }

    this.activated = true;
    const prevPhase = this.phase;
    this.hp = Math.max(0, this.hp - 1);
    const nextPhase = this.phase;

    if (this.hp === 0) {
      return { outcome: 'killed', phaseChanged: false, phase: 3, hp: 0 };
    }

    if (nextPhase !== prevPhase) {
      this.attackIndex = 0;
    }
    if (nextPhase === 3 && this.phase3EnteredAt === null) {
      this.phase3EnteredAt = time;
    }

    // Protect bouncing player for 520 ms & shield boss for 1100 ms against pogo spam
    this.hurtGraceUntil = time + 520;
    this.invulnUntil = time + 1100;
    this.state = 'reposition';
    this.stateUntil = time + 620;
    this.nextAttackAt = time + (nextPhase === 3 ? 1250 : 1550);

    // Dash away from the stomp side toward the wider half of the arena
    const midArena = (this.arenaMinX + this.arenaMaxX) / 2;
    if (playerX !== undefined) {
      this.dir = playerX < midArena ? 1 : -1;
    } else {
      this.dir = (this.dir * -1) as -1 | 1;
    }

    return {
      outcome: 'damaged',
      phaseChanged: nextPhase !== prevPhase,
      phase: nextPhase,
      hp: this.hp,
    };
  }

  step(input: BossStepInput): BossStepOutput {
    const { time, selfX, blockedLeft, blockedRight, player } = input;
    let activatedJustNow = false;
    let spawnShockwave = false;
    let spawnVolley = false;
    let spawnComboOrb = false;

    const currentPhase = this.phase;
    if (currentPhase === 3 && this.phase3EnteredAt === null && this.hp > 0) {
      this.phase3EnteredAt = time;
    }

    const edgeCorruptionWarning =
      this.hp > 0 &&
      this.phase3EnteredAt !== null &&
      time - this.phase3EnteredAt < 900;
    const edgeCorruptionActive =
      this.hp > 0 &&
      this.phase3EnteredAt !== null &&
      time - this.phase3EnteredAt >= 900;

    // Effective safe patrol bounds (narrowed inward by 64 px in Phase 3)
    const margin = edgeCorruptionActive || edgeCorruptionWarning ? 68 : 20;
    const minX = this.arenaMinX + margin;
    const maxX = this.arenaMaxX - margin;

    if (!this.activated) {
      if (player && !player.dead && Math.abs(player.x - selfX) <= this.activationRangeX) {
        this.activated = true;
        activatedJustNow = true;
        this.state = 'patrol';
        this.nextAttackAt = time + 1400;
      } else {
        return {
          activatedJustNow: false,
          phase: currentPhase,
          state: 'dormant',
          dir: this.dir,
          velocityX: 0,
          shielded: false,
          spawnShockwave: false,
          shockwaveSpeed: 0,
          spawnVolley: false,
          spawnComboOrb: false,
          edgeCorruptionWarning: false,
          edgeCorruptionActive: false,
        };
      }
    }

    const patrolSpeed = currentPhase === 1 ? 72 : currentPhase === 2 ? 106 : 134;
    const shockwaveSpeed = currentPhase === 1 ? 165 : currentPhase === 2 ? 205 : 228;
    const cooldownMs = currentPhase === 1 ? 2350 : currentPhase === 2 ? 1800 : 1400;

    // --- State Transitions ---
    if (this.state === 'reposition') {
      if (blockedLeft || selfX <= minX) this.dir = 1;
      else if (blockedRight || selfX >= maxX) this.dir = -1;

      if (time >= this.stateUntil) {
        this.state = 'patrol';
      } else {
        return {
          activatedJustNow,
          phase: currentPhase,
          state: this.state,
          dir: this.dir,
          velocityX: this.dir * (patrolSpeed * 1.45),
          shielded: this.isShielded(time),
          spawnShockwave,
          shockwaveSpeed,
          spawnVolley,
          spawnComboOrb,
          edgeCorruptionWarning,
          edgeCorruptionActive,
        };
      }
    }

    if (this.state === 'telegraph_slam') {
      if (time >= this.stateUntil) {
        spawnShockwave = true;
        this.state = 'recover';
        this.stateUntil = time + (currentPhase === 1 ? 850 : 700);
        this.nextAttackAt = time + cooldownMs;
      }
      return {
        activatedJustNow,
        phase: currentPhase,
        state: this.state,
        dir: this.dir,
        velocityX: 0,
        shielded: this.isShielded(time),
        spawnShockwave,
        shockwaveSpeed,
        spawnVolley,
        spawnComboOrb,
        edgeCorruptionWarning,
        edgeCorruptionActive,
      };
    }

    if (this.state === 'telegraph_volley') {
      if (player && !player.dead) {
        this.dir = player.x < selfX ? -1 : 1;
      }
      if (time >= this.stateUntil) {
        spawnVolley = true;
        this.state = 'recover';
        this.stateUntil = time + 680;
        this.nextAttackAt = time + cooldownMs;
      }
      return {
        activatedJustNow,
        phase: currentPhase,
        state: this.state,
        dir: this.dir,
        velocityX: 0,
        shielded: this.isShielded(time),
        spawnShockwave,
        shockwaveSpeed,
        spawnVolley,
        spawnComboOrb,
        edgeCorruptionWarning,
        edgeCorruptionActive,
      };
    }

    if (this.state === 'telegraph_combo') {
      if (player && !player.dead) {
        this.dir = player.x < selfX ? -1 : 1;
      }
      if (time >= this.stateUntil) {
        spawnShockwave = true;
        this.state = 'combo_followup';
        this.stateUntil = time + 320;
      }
      return {
        activatedJustNow,
        phase: currentPhase,
        state: this.state,
        dir: this.dir,
        velocityX: 0,
        shielded: this.isShielded(time),
        spawnShockwave,
        shockwaveSpeed,
        spawnVolley,
        spawnComboOrb,
        edgeCorruptionWarning,
        edgeCorruptionActive,
      };
    }

    if (this.state === 'combo_followup') {
      if (player && !player.dead) {
        this.dir = player.x < selfX ? -1 : 1;
      }
      if (time >= this.stateUntil) {
        spawnComboOrb = true;
        this.state = 'recover';
        this.stateUntil = time + 780;
        this.nextAttackAt = time + cooldownMs;
      }
      return {
        activatedJustNow,
        phase: currentPhase,
        state: this.state,
        dir: this.dir,
        velocityX: 0,
        shielded: this.isShielded(time),
        spawnShockwave,
        shockwaveSpeed,
        spawnVolley,
        spawnComboOrb,
        edgeCorruptionWarning,
        edgeCorruptionActive,
      };
    }

    if (this.state === 'recover') {
      if (time < this.stateUntil) {
        return {
          activatedJustNow,
          phase: currentPhase,
          state: this.state,
          dir: this.dir,
          velocityX: 0,
          shielded: this.isShielded(time),
          spawnShockwave,
          shockwaveSpeed,
          spawnVolley,
          spawnComboOrb,
          edgeCorruptionWarning,
          edgeCorruptionActive,
        };
      }
      this.state = 'patrol';
    }

    // --- Active Patrol & Attack Triggering ---
    if (blockedLeft || selfX <= minX) this.dir = 1;
    else if (blockedRight || selfX >= maxX) this.dir = -1;

    if (time >= this.nextAttackAt && player && !player.dead) {
      this.dir = player.x < selfX ? -1 : 1;
      this.attackIndex += 1;

      if (currentPhase === 1) {
        this.state = 'telegraph_slam';
        this.stateUntil = time + 480;
      } else if (currentPhase === 2) {
        if (this.attackIndex % 2 === 1) {
          this.state = 'telegraph_volley';
          this.stateUntil = time + 420;
        } else {
          this.state = 'telegraph_slam';
          this.stateUntil = time + 420;
        }
      } else {
        // Phase 3: Combination Attacks + alternating rapid volleys
        if (this.attackIndex % 2 === 1) {
          this.state = 'telegraph_combo';
          this.stateUntil = time + 390;
        } else {
          this.state = 'telegraph_volley';
          this.stateUntil = time + 360;
        }
      }

      return {
        activatedJustNow,
        phase: currentPhase,
        state: this.state,
        dir: this.dir,
        velocityX: 0,
        shielded: this.isShielded(time),
        spawnShockwave,
        shockwaveSpeed,
        spawnVolley,
        spawnComboOrb,
        edgeCorruptionWarning,
        edgeCorruptionActive,
      };
    }

    return {
      activatedJustNow,
      phase: currentPhase,
      state: 'patrol',
      dir: this.dir,
      velocityX: this.dir * patrolSpeed,
      shielded: this.isShielded(time),
      spawnShockwave,
      shockwaveSpeed,
      spawnVolley,
      spawnComboOrb,
      edgeCorruptionWarning,
      edgeCorruptionActive,
    };
  }
}
