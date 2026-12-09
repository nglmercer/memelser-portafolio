/**
 * A tiny, allocation-free spring integrator for "build / unbuild" motion.
 *
 * Each channel holds a value in [0, 1] chasing a target of 0 or 1. The spring
 * is slightly underdamped, so a value overshoots its target once before it
 * settles — buildings stretch a little taller than they end up, then relax.
 * Only unsettled channels are stepped, so a settled scene costs nothing.
 */

export class BuildSprings {
  /** Current value per channel (may overshoot past 1). */
  readonly value: Float32Array;
  /** Velocity per channel. */
  readonly speed: Float32Array;
  readonly length: number;
  /** Stiffness (higher = faster rise). */
  stiffness: number;
  /** Damping ratio scaled by the critical value (1 = no overshoot). */
  dampingRatio: number;
  private readonly targets: Uint8Array;
  private readonly live: number[] = [];
  private readonly liveFlags: Uint8Array;

  constructor(length: number, stiffness = 150, dampingRatio = 0.5) {
    this.length = length;
    this.value = new Float32Array(length);
    this.speed = new Float32Array(length);
    this.targets = new Uint8Array(length);
    this.liveFlags = new Uint8Array(length);
    this.stiffness = stiffness;
    this.dampingRatio = dampingRatio;
  }

  /** Target of a channel: 1 = built, 0 = not built. */
  target(index: number): 0 | 1 {
    return this.targets[index] ? 1 : 0;
  }

  /** Sets a target and wakes the channel if it is not already resting there. */
  setTarget(index: number, target: 0 | 1): void {
    if (this.targets[index] === target) return;
    this.targets[index] = target;
    this.wake(index);
  }

  /** Forces a channel to a resting value (used by seeks that should not animate). */
  settle(index: number, target: 0 | 1): void {
    this.targets[index] = target;
    this.value[index] = target;
    this.speed[index] = 0;
    this.liveFlags[index] = 0;
  }

  /** Wakes every channel in [from, to] so the next step re-evaluates it. */
  wakeRange(from: number, to: number): void {
    const start = Math.max(0, Math.min(this.length - 1, from));
    const end = Math.max(0, Math.min(this.length - 1, to));
    for (let i = start; i <= end; i++) this.wake(i);
  }

  /** Number of channels currently animating. */
  get liveCount(): number {
    return this.live.length;
  }

  private wake(index: number): void {
    // A channel already resting at its target has nothing to do.
    if (this.liveFlags[index]) return;
    if (this.value[index] === this.targets[index] && this.speed[index] === 0) return;
    this.liveFlags[index] = 1;
    this.live.push(index);
  }

  /**
   * Advances every live channel by `dtSeconds`; calls `onChange` for channels
   * that moved. Returns the number of channels that moved.
   */
  step(dtSeconds: number, onChange?: (index: number, value: number) => void): number {
    const live = this.live;
    if (!live.length) return 0;
    // Clamp the step so a long frame (tab switch) cannot blow the integrator up.
    const dt = Math.min(0.05, Math.max(0, dtSeconds));
    const damping = 2 * Math.sqrt(this.stiffness) * this.dampingRatio;
    let moved = 0;
    for (let slot = live.length - 1; slot >= 0; slot--) {
      const index = live[slot];
      const target = this.targets[index];
      const value = this.value[index];
      const speed = this.speed[index];
      const acceleration = this.stiffness * (target - value) - damping * speed;
      const nextSpeed = speed + acceleration * dt;
      let nextValue = value + nextSpeed * dt;
      // Built things never sink below the ground plane.
      if (nextValue < 0) nextValue = 0;
      this.value[index] = nextValue;
      this.speed[index] = nextSpeed;
      onChange?.(index, nextValue);
      moved++;
      if (Math.abs(nextValue - target) < 0.002 && Math.abs(nextSpeed) < 0.02) {
        this.value[index] = target;
        this.speed[index] = 0;
        onChange?.(index, target);
        live[slot] = live[live.length - 1];
        live.pop();
        this.liveFlags[index] = 0;
      }
    }
    return moved;
  }
}
