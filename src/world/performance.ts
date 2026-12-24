const FRAME = 1000 / 60;
/** How far a display refresh may be from the ideal moment and still count as on time. */
const TOLERANCE = 3.5;

/**
 * Paces rendering to about 60 fps on any display. Fast monitors render every
 * n-th refresh, which keeps the spacing even instead of dropping odd frames.
 */
export class FramePacer {
  private next = 0;

  due(now: number) {
    if (now < this.next - TOLERANCE) return false;
    const late = now - this.next;
    this.next = late < TOLERANCE || late > FRAME ? now + FRAME : this.next + FRAME;
    return true;
  }
}

export type Quality = {
  /** Multiplier for the render resolution. */
  scale: number;
  /** Frames between shadow updates while something is moving. */
  shadowEvery: number;
  /** Frames between updates of the live billboard. */
  mirrorEvery: number;
};

const LEVELS: readonly Quality[] = [
  { scale: 1, shadowEvery: 1, mirrorEvery: 3 },
  { scale: 0.85, shadowEvery: 1, mirrorEvery: 4 },
  { scale: 0.72, shadowEvery: 2, mirrorEvery: 6 },
  { scale: 0.6, shadowEvery: 2, mirrorEvery: 8 },
  { scale: 0.5, shadowEvery: 3, mirrorEvery: 12 },
];
const WINDOW = 30;
const SLOW = 21;
const VERY_SLOW = 30;
/** Smooth windows required before a higher level is tried again. */
const PATIENCE = 16;

/** Trades image quality for frame rate, based on measured frame times. */
export class QualityGovernor {
  private level = 0;
  private ceiling = 0;
  private sum = 0;
  private count = 0;
  private smooth = 0;
  private origin: { level: number; time: number } | null = null;
  private settled = false;

  get quality() {
    return LEVELS[this.level];
  }

  /** Feeds one frame time in ms; returns true when the quality level changed. */
  sample(ms: number) {
    // Gaps this long come from a hidden tab, not from rendering
    if (this.settled || ms > 1000) return false;
    this.sum += ms;
    if (++this.count < WINDOW) return false;
    const average = this.sum / this.count;
    this.sum = this.count = 0;
    const before = this.level;

    if (average > SLOW) {
      this.smooth = 0;
      this.origin ??= { level: this.level, time: average };
      if (this.level < LEVELS.length - 1) {
        this.level = Math.min(this.level + (average > VERY_SLOW ? 2 : 1), LEVELS.length - 1);
        this.ceiling = Math.max(this.ceiling, before + 1);
      } else if (average > this.origin.time * 0.93) {
        // Resolution is not the bottleneck (e.g. a 30 Hz power saver), so keep the sharp image
        this.level = this.origin.level;
        this.settled = true;
      }
    } else {
      this.origin = null;
      if (++this.smooth >= PATIENCE && this.level > this.ceiling) {
        this.smooth = 0;
        this.level--;
      }
    }
    return this.level !== before;
  }
}
