import type * as THREE from 'three';
import { onBeforeUnmount, ref, type Ref } from 'vue';
import type { ActivityDay } from '../core/activityRange';

export interface CityTip {
  day: ActivityDay;
  x: number;
  y: number;
}

export interface CityScene {
  paused: Ref<boolean>;
  failed: Ref<boolean>;
  tip: Ref<CityTip | null>;
  toggle: () => void;
  reset: () => void;
  init: () => Promise<void>;
  /** Rebuilds the bars, for example when the GitHub snapshot arrives or changes. */
  setDays: (days: ActivityDay[]) => void;
}

const HOME = { yaw: -0.6, pitch: 0.62 };
const CAMERA = { x: 0, y: 21, z: 38 };

/**
 * A small 3D city: every day of GitHub activity is one bar on a square grid, oldest at the back,
 * newest at the front, and the height is the contribution count. three.js loads on demand.
 */
export function useContributionCity(
  canvasRef: Ref<HTMLCanvasElement | null>,
  hostRef: Ref<HTMLElement | null>,
): CityScene {
  const paused = ref(false);
  const failed = ref(false);
  const tip = ref<CityTip | null>(null);

  let three: typeof THREE | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let city: THREE.Group | null = null;
  let bars: THREE.InstancedMesh | null = null;
  let days: ActivityDay[] = [];
  let heights: number[] = [];
  let hovered = -1;
  let yaw = HOME.yaw;
  let pitch = HOME.pitch;
  let drag: { x: number; y: number; moved: number } | null = null;
  let frame = 0;
  let last = 0;
  let visible = true;
  let cleanup: (() => void) | null = null;
  let disposed = false;

  const reduced = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  paused.value = reduced?.matches ?? false;

  function cssColor(name: string, fallback: string): THREE.Color {
    const host = hostRef.value;
    const value = host ? getComputedStyle(host).getPropertyValue(name).trim() : '';
    const color = new three!.Color();
    try {
      color.set(value || fallback);
    } catch {
      color.set(fallback);
    }
    return color;
  }

  function paint(): void {
    if (!three || !bars) return;
    const accent = cssColor('--accent', '#244ee2');
    const base = cssColor('--muted', '#8d9bac').lerp(cssColor('--bg', '#e9edf3'), 0.45);
    const color = new three.Color();
    for (let i = 0; i < days.length; i++) {
      const level = days[i].level;
      color.copy(base).lerp(accent, level === 0 ? 0 : (level / 4) ** 1.2 * 0.95 + 0.05);
      if (i === hovered) color.lerp(new three.Color(0xffffff), 0.45);
      bars.setColorAt(i, color);
    }
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  }

  function draw(): void {
    if (!renderer || !scene || !camera || !city) return;
    city.rotation.y = yaw;
    city.rotation.x = pitch - HOME.pitch;
    renderer.render(scene, camera);
  }

  function build(): void {
    if (!three || !city) return;
    if (bars) {
      city.remove(bars);
      bars.geometry.dispose();
      (bars.material as THREE.Material).dispose();
      bars = null;
    }
    if (!days.length) return;
    const side = Math.ceil(Math.sqrt(days.length));
    const max = Math.max(1, ...days.map((d) => d.count));
    const geometry = new three.BoxGeometry(0.82, 1, 0.82);
    geometry.translate(0, 0.5, 0);
    const material = new three.MeshStandardMaterial({ metalness: 0.15, roughness: 0.55 });
    bars = new three.InstancedMesh(geometry, material, days.length);
    const matrix = new three.Matrix4();
    heights = days.map((d) => (d.count === 0 ? 0.08 : 0.2 + (d.count / max) ** 0.75 * 4.4));
    for (let i = 0; i < days.length; i++) {
      const col = i % side;
      const row = Math.floor(i / side);
      matrix.makeScale(1, heights[i], 1).setPosition(col - (side - 1) / 2, 0, row - (side - 1) / 2);
      bars.setMatrixAt(i, matrix);
    }
    bars.instanceMatrix.needsUpdate = true;
    city.add(bars);
    paint();
    draw();
  }

  function setDays(next: ActivityDay[]): void {
    days = next.slice(-400);
    hovered = -1;
    tip.value = null;
    build();
  }

  function animating(): boolean {
    return !paused.value && visible && !document.hidden && !drag;
  }

  function tick(now: number): void {
    frame = 0;
    if (!renderer) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (animating()) yaw += dt * 0.12;
    draw();
    if (animating()) frame = requestAnimationFrame(tick);
  }

  function resume(): void {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = performance.now();
    if (animating()) frame = requestAnimationFrame(tick);
    else draw();
  }

  function toggle(): void {
    paused.value = !paused.value;
    resume();
  }

  function reset(): void {
    yaw = HOME.yaw;
    pitch = HOME.pitch;
    resume();
  }

  function pick(event: PointerEvent): void {
    const canvas = canvasRef.value;
    if (!three || !camera || !bars || !canvas) return;
    const box = canvas.getBoundingClientRect();
    const pointer = new three.Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    const ray = new three.Raycaster();
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObject(bars)[0];
    const id = hit?.instanceId ?? -1;
    if (id !== hovered) {
      hovered = id;
      paint();
      if (paused.value || !frame) draw();
    }
    tip.value = id >= 0 ? { day: days[id], x: event.clientX - box.left, y: event.clientY - box.top } : null;
  }

  async function init(): Promise<void> {
    try {
      three = await import('three');
      const canvas = canvasRef.value;
      const host = hostRef.value;
      if (disposed || !canvas || !host || !three) return;
      const T = three;
      renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      scene = new T.Scene();
      camera = new T.PerspectiveCamera(32, 1, 0.1, 120);
      camera.position.set(CAMERA.x, CAMERA.y, CAMERA.z);
      camera.lookAt(0, 1.4, 0);
      scene.add(new T.HemisphereLight(0xffffff, 0x30415e, 2.1));
      const sun = new T.DirectionalLight(0xffffff, 2.6);
      sun.position.set(6, 12, 8);
      scene.add(sun);
      city = new T.Group();
      scene.add(city);
      build();

      const resize = new ResizeObserver(() => {
        if (!renderer || !camera) return;
        renderer.setSize(host.clientWidth, host.clientHeight, false);
        camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
        // Narrow screens need the camera further back to keep the whole city in view.
        const back = Math.max(1, 1.1 / camera.aspect);
        camera.position.set(CAMERA.x * back, CAMERA.y * back, CAMERA.z * back);
        camera.lookAt(0, 1.4, 0);
        camera.updateProjectionMatrix();
        draw();
      });
      resize.observe(host);
      const visibility = new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        resume();
      });
      visibility.observe(canvas);

      const onDown = (e: PointerEvent): void => {
        drag = { x: e.clientX, y: e.clientY, moved: 0 };
        canvas.setPointerCapture(e.pointerId);
      };
      const onMove = (e: PointerEvent): void => {
        if (drag) {
          const dx = e.clientX - drag.x;
          const dy = e.clientY - drag.y;
          drag.moved += Math.abs(dx) + Math.abs(dy);
          drag = { x: e.clientX, y: e.clientY, moved: drag.moved };
          yaw += dx * 0.008;
          pitch = Math.max(0.15, Math.min(1.2, pitch + dy * 0.005));
          tip.value = null;
          draw();
        } else if (e.pointerType !== 'touch') {
          pick(e);
        }
      };
      const onUp = (e: PointerEvent): void => {
        const tap = drag && drag.moved < 6;
        drag = null;
        if (tap && e.pointerType === 'touch') pick(e);
        resume();
      };
      const onLeave = (): void => {
        if (hovered !== -1) {
          hovered = -1;
          paint();
          draw();
        }
        tip.value = null;
      };
      const onReduced = (): void => {
        paused.value = reduced?.matches ?? false;
        resume();
      };
      const onVisibility = (): void => resume();
      const onTheme = (): void => {
        paint();
        draw();
      };
      const onLost = (e: Event): void => {
        e.preventDefault();
        if (frame) cancelAnimationFrame(frame);
        failed.value = true;
      };
      const onRestored = (): void => {
        failed.value = false;
        resume();
      };
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('pointerleave', onLeave);
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);
      reduced?.addEventListener('change', onReduced);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('portfolio:themechange', onTheme);
      cleanup = () => {
        resize.disconnect();
        visibility.disconnect();
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        canvas.removeEventListener('pointerleave', onLeave);
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        reduced?.removeEventListener('change', onReduced);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('portfolio:themechange', onTheme);
        if (frame) cancelAnimationFrame(frame);
        bars?.geometry.dispose();
        renderer?.dispose();
      };
      resume();
    } catch {
      failed.value = true;
    }
  }

  onBeforeUnmount(() => {
    disposed = true;
    cleanup?.();
  });

  return { paused, failed, tip, toggle, reset, init, setDays };
}
