const SPAN = 50, LEAST = 0.55, STEP = 0.15;

/**
 * Watches how long pictures take and says how large they may be, so weak devices stay smooth.
 * A smaller picture is only kept when it helps: the processor may be the limit, or a phone that
 * saves power and shows 30 pictures a second whatever we do.
 */
export class Pace {
  /** Share of the full width and height. */
  scale = 1;
  /** Called once when the device can't keep up even so. */
  weak: (() => void) | null = null;
  private times: number[] = [];
  /** Usual time before the picture was made smaller, 0 when nothing is being tried. */
  private was = 0;
  private from = 1;
  private rest = 0;
  private calm = 0;
  private patience = 20;
  private bad = 0;
  private vain = 0;

  /** Give it the seconds since the last picture. True when the scale has changed. */
  feed(dt: number): boolean {
    if (dt > 0.25) return false;
    if (this.rest > 0) {
      this.rest -= dt;
      return false;
    }
    this.times.push(dt);
    if (this.times.length < SPAN) return false;
    const m = this.times.sort((a, b) => a - b)[SPAN >> 1]!;
    this.times.length = 0;
    if (this.was && m < this.was * 0.93) this.was = 0;
    if (m > 1 / 42) {
      this.calm = 0;
      if (this.scale > LEAST + 0.01) {
        if (!this.was) {
          this.was = m;
          this.from = this.scale;
        }
        return this.set(this.scale - STEP);
      }
      // As small as it gets and still slow. Below 28 a second no power saving explains it.
      if (m > 0.036 || !this.was) this.fail();
      this.rest = 30;
      if (!this.was) return false;
      // The last steps changed nothing, so take them back, and wait longer before the next try.
      this.was = 0;
      this.rest *= 4 ** this.vain++;
      return this.set(this.from);
    }
    this.was = 0;
    if (this.scale < 1 && m < 1 / 55) {
      this.calm += m * SPAN;
      if (this.calm > this.patience) {
        // Smooth for a while: try a sharper picture, but less and less often.
        this.calm = 0;
        this.patience *= 2;
        return this.set(this.scale + STEP);
      }
    } else this.calm = 0;
    return false;
  }

  private fail(): void {
    if (++this.bad === 2) this.weak?.();
  }
  private set(v: number): boolean {
    this.scale = Math.min(1, Math.max(LEAST, v));
    return true;
  }
}
