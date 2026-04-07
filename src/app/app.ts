import { Component, computed, effect, signal } from '@angular/core';

const GRID_PRESETS = [4, 5, 6] as const;
const POP_MP3 = '/pop.mp3';

@Component({
  selector: 'app-root',
  imports: [],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: {
    '(touchmove)': '$event.preventDefault()',
    '(contextmenu)': '$event.preventDefault()',
  }
})
export class App {
  protected readonly sizeIndex = signal(1);
  protected readonly settingsOpen = signal(false);
  protected readonly popped = signal<boolean[]>(
    Array.from({ length: GRID_PRESETS[1] * GRID_PRESETS[1] }, () => false)
  );

  protected readonly gridN = computed(() => GRID_PRESETS[this.sizeIndex()]);

  protected readonly rowColors = [
    'from-rose-400 to-rose-500',
    'from-amber-400 to-amber-500',
    'from-lime-400 to-lime-500',
    'from-sky-400 to-sky-500',
    'from-violet-400 to-violet-500',
    'from-fuchsia-400 to-fuchsia-500'
  ];

  private audioCtx: AudioContext | null = null;

  constructor() {
    effect(() => {
      const n = this.gridN();
      this.popped.set(Array.from({ length: n * n }, () => false));
    });
  }

  protected toggleSettings(): void {
    this.settingsOpen.update((v) => !v);
  }

  protected pickSize(index: number): void {
    this.sizeIndex.set(index);
    this.settingsOpen.set(false);
  }

  protected closeSettings(): void {
    this.settingsOpen.set(false);
  }

  protected previewDots(n: number): number[] {
    return Array.from({ length: n * n }, (_, i) => i);
  }

  protected rowForBubble(flatIndex: number): number {
    return Math.floor(flatIndex / this.gridN());
  }

  protected bubbleClass(row: number, popped: boolean): string {
    const grad = this.rowColors[row % this.rowColors.length];
    if (popped) {
      return (
        'aspect-square w-full max-w-full rounded-full ' +
        'transition-[transform,opacity] duration-200 ease-in ' +
        'scale-0 opacity-0'
      );
    }
    return (
      `aspect-square w-full max-w-full rounded-full bg-gradient-to-b ${grad} ` +
      'shadow-[inset_0_-6px_0_rgba(0,0,0,0.12),0_8px_0_rgba(0,0,0,0.08)] ' +
      'transition-[transform,opacity] duration-200 ease-out ' +
      'active:scale-90'
    );
  }

  protected onBubbleClick(flatIndex: number): void {
    const state = this.popped();
    if (state[flatIndex]) return;

    this.playPopSound();

    const next = state.slice();
    next[flatIndex] = true;
    this.popped.set(next);

    if (next.every(Boolean)) {
      const n = this.gridN();
      window.setTimeout(() => {
        this.popped.set(Array.from({ length: n * n }, () => false));
      }, 500);
    }
  }

  private playPopSound(): void {
    const audio = new Audio(POP_MP3);
    void audio.play().catch(() => this.playSyntheticPop());
  }

  private playSyntheticPop(): void {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;

    if (!this.audioCtx) this.audioCtx = new Ctx();
    const ctx = this.audioCtx;
    void ctx.resume();

    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t0);
    osc.frequency.exponentialRampToValueAtTime(180, t0 + 0.07);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.1);
  }
}
