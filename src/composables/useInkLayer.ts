import { onBeforeUnmount, ref, type Ref } from 'vue';
import { Fluid } from '../three/fluidCore';

const N = 64;

/**
 * Ink floating on a real 2D incompressible flow (the tested Fluid solver in three/fluidCore).
 * Moving the pointer over the host stirs the fluid and drops dye; the dye is drawn in the
 * page's accent colour on a transparent canvas above the 3D vortex. It sleeps when the dye
 * has faded, the tab is hidden, the animation is paused or the user prefers reduced motion.
 */
export function useInkLayer(canvasRef: Ref<HTMLCanvasElement | null>, hostRef: Ref<HTMLElement | null>, paused: Ref<boolean>) {
  const active = ref(false);
  const fluid = new Fluid(N);
  let ctx: CanvasRenderingContext2D | null = null;
  let image: ImageData | null = null;
  let frame = 0;
  let last = 0;
  let visible = true;
  let previous: { x: number; y: number } | null = null;
  let observer: IntersectionObserver | null = null;
  let cleanup: (() => void) | null = null;
  const reduced = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function accent(): string {
    const host = hostRef.value;
    return host ? getComputedStyle(host).getPropertyValue('--accent').trim() || '#4b91ed' : '#4b91ed';
  }

  function draw(): void {
    const canvas = canvasRef.value;
    if (!ctx || !image || !canvas) return;
    const data = image.data;
    for (let i = 0; i < fluid.size; i++) {
      const o = i * 4;
      data[o] = data[o + 1] = data[o + 2] = 255;
      data[o + 3] = Math.min(255, fluid.d[i] * 150);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = accent();
    ctx.fillRect(0, 0, N, N);
  }

  function energy(): number {
    let sum = 0;
    for (let i = 0; i < fluid.size; i++) sum += fluid.d[i];
    return sum;
  }

  function tick(now: number): void {
    frame = 0;
    if (paused.value || !visible || document.hidden) return;
    const dt = Math.min((now - last) / 1000, 0.05) * 30;
    last = now;
    fluid.step(Math.max(dt, 0.2) / 30 * 1.5);
    draw();
    if (energy() > 0.4) frame = requestAnimationFrame(tick);
    else {
      fluid.reset();
      draw();
      active.value = false;
    }
  }

  function wake(): void {
    if (frame || paused.value || reduced?.matches) return;
    active.value = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function onMove(event: PointerEvent): void {
    if (event.pointerType === 'touch' || reduced?.matches || paused.value) return;
    const canvas = canvasRef.value;
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * N;
    const y = ((event.clientY - box.top) / box.height) * N;
    if (x < 0 || y < 0 || x > N || y > N) {
      previous = null;
      return;
    }
    const dx = previous ? x - previous.x : 0;
    const dy = previous ? y - previous.y : 0;
    previous = { x, y };
    const speed = Math.hypot(dx, dy);
    if (speed < 0.05) return;
    fluid.inject(x, y, dx * 6, dy * 6, Math.min(1, speed / 3));
    wake();
  }

  function init(): void {
    const canvas = canvasRef.value;
    const host = hostRef.value;
    if (!canvas || !host) return;
    canvas.width = N;
    canvas.height = N;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
    image = ctx.createImageData(N, N);
    host.addEventListener('pointermove', onMove);
    const onLeave = (): void => {
      previous = null;
    };
    host.addEventListener('pointerleave', onLeave);
    observer = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      if (visible && energy() > 0.4) wake();
    });
    observer.observe(host);
    cleanup = () => {
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      observer?.disconnect();
    };
  }

  function reset(): void {
    fluid.reset();
    previous = null;
    draw();
    active.value = false;
  }

  onBeforeUnmount(() => {
    if (frame) cancelAnimationFrame(frame);
    cleanup?.();
  });

  return { active, init, reset, wake };
}
