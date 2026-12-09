export type TickCallback = (dt: number, elapsed: number) => void;

export class Loop {
  private rafId: number | null = null;
  private running = false;
  private lastTime = 0;
  private elapsed = 0;
  private readonly onTick: TickCallback;
  private mediaQuery: MediaQueryList | null = null;
  private reducedMotion = false;
  private onReducedMotionChange?: (reduced: boolean) => void;

  constructor(
    onTick: TickCallback,
    respectReducedMotion = true,
    onReducedMotionChange?: (reduced: boolean) => void,
  ) {
    this.onTick = onTick;
    this.onReducedMotionChange = onReducedMotionChange;

    if (respectReducedMotion && typeof window !== 'undefined' && 'matchMedia' in window) {
      this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.reducedMotion = this.mediaQuery.matches;
      this.mediaQuery.addEventListener('change', this.handleMotionPref);
    }
  }

  private handleMotionPref = (event: MediaQueryListEvent): void => {
    this.reducedMotion = event.matches;
    this.onReducedMotionChange?.(this.reducedMotion);
  };

  isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private frame = (now: number): void => {
    if (!this.running) return;
    const rawDt = (now - this.lastTime) * 0.001;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.elapsed += dt;
    this.onTick(dt, this.elapsed);
    this.rafId = requestAnimationFrame(this.frame);
  };

  dispose(): void {
    this.stop();
    if (this.mediaQuery) {
      this.mediaQuery.removeEventListener('change', this.handleMotionPref);
      this.mediaQuery = null;
    }
  }
}
