import { Component, computed, effect, ElementRef, signal, viewChild } from '@angular/core';

const GRID_PRESETS = [4, 5, 6] as const;
const POP_MP3 = '/pop.mp3';

const CONFETTI_COLORS = [
  '#f43f5e', '#f59e0b', '#84cc16', '#38bdf8',
  '#a78bfa', '#e879f9', '#fb923c', '#34d399'
];
const CONFETTI_COUNT = 120;
const CONFETTI_DURATION = 2200;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  spin: number;
  gravity: number;
  opacity: number;
  shape: 0 | 1 | 2;
}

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

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('confettiCanvas');

  protected readonly rowColors = [
    'from-rose-400 to-rose-500',
    'from-amber-400 to-amber-500',
    'from-lime-400 to-lime-500',
    'from-sky-400 to-sky-500',
    'from-violet-400 to-violet-500',
    'from-fuchsia-400 to-fuchsia-500'
  ];

  private audioCtx: AudioContext | null = null;
  private confettiRaf = 0;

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
      this.launchConfetti();
      const n = this.gridN();
      window.setTimeout(() => {
        this.popped.set(Array.from({ length: n * n }, () => false));
      }, CONFETTI_DURATION + 200);
    }
  }

  private launchConfetti(): void {
    const el = this.canvasRef()?.nativeElement;
    if (!el) return;

    const ctx = el.getContext('2d');
    if (!ctx) return;

    cancelAnimationFrame(this.confettiRaf);

    const dpr = window.devicePixelRatio || 1;
    el.width = el.clientWidth * dpr;
    el.height = el.clientHeight * dpr;
    ctx.scale(dpr, dpr);

    const W = el.clientWidth;
    const H = el.clientHeight;

    const particles: Particle[] = Array.from({ length: CONFETTI_COUNT }, () => ({
      x: W * (0.2 + Math.random() * 0.6),
      y: H * 0.45,
      vx: (Math.random() - 0.5) * 14,
      vy: -8 - Math.random() * 10,
      size: 5 + Math.random() * 7,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.3,
      gravity: 0.12 + Math.random() * 0.06,
      opacity: 1,
      shape: Math.floor(Math.random() * 3) as 0 | 1 | 2
    }));

    const t0 = performance.now();

    const frame = (now: number) => {
      const elapsed = now - t0;
      const progress = Math.min(elapsed / CONFETTI_DURATION, 1);

      ctx.clearRect(0, 0, W, H);

      for (const p of particles) {
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.99;
        p.rotation += p.spin;

        p.opacity = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillStyle = p.color;

        if (p.shape === 0) {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(0, -p.size / 2);
          ctx.lineTo(p.size / 2, p.size / 2);
          ctx.lineTo(-p.size / 2, p.size / 2);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }

      if (progress < 1) {
        this.confettiRaf = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, W, H);
      }
    };

    this.confettiRaf = requestAnimationFrame(frame);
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
