/**
 * Pure, framework-free state tracker for the Echo Jump ability.
 *
 * Kept separate from Phaser so unit tests can verify ground resets, single
 * mid-air consumption, and shard recharges directly in Node.
 */
export class EchoJumpState {
  private charges: number;

  constructor(readonly maxCharges = 1) {
    this.charges = maxCharges;
  }

  get available(): boolean {
    return this.charges > 0;
  }

  get remaining(): number {
    return this.charges;
  }

  /**
   * Sync with physics ground contact. Landing refills all air-jump charges.
   * Returns `true` when availability changed.
   */
  syncGround(onGround: boolean): boolean {
    if (!onGround) return false;
    return this.refill();
  }

  /**
   * Spend one air-jump charge. Returns `true` when the Echo Jump activates.
   */
  tryConsume(): boolean {
    if (this.charges <= 0) return false;
    this.charges -= 1;
    return true;
  }

  /**
   * Restore charges up to `maxCharges` (on landing or mid-air Code Shard pickup).
   * Returns `true` when at least one spent charge was restored.
   */
  refill(): boolean {
    if (this.charges >= this.maxCharges) return false;
    this.charges = this.maxCharges;
    return true;
  }
}
