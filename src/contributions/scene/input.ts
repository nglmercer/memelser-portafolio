/**
 * Input state machine for the cosmos canvas: tap vs drag vs pinch, wheel
 * zoom and horizontal wheel scrubbing. DOM-level only — semantic decisions
 * (what a tap selects, where a drag orbits) belong to the controller.
 */

export interface SceneInputCallbacks {
  /** A tap (short pointer press without meaningful movement). */
  onTap(clientX: number, clientY: number): void;
  /** Orbit drag delta in CSS pixels. */
  onDrag(dx: number, dy: number): void;
  /** Pinch scale factor relative to the previous frame (>1 = spread). */
  onPinch(scale: number): void;
  /** Vertical wheel delta (zoom). */
  onWheelZoom(deltaY: number): void;
  /** Horizontal wheel delta (timeline scrubbing). */
  onWheelScrub(deltaX: number): void;
  /** Double tap / double click (reset view). */
  onDoubleTap(): void;
  /** Any pointer or key interaction (cancels the intro). */
  onAnyInteraction(): void;
}

const TAP_MAX_MOVEMENT = 6;
const TAP_MAX_DURATION = 450;
const WHEEL_SCRUB_GAIN = 0.55;

interface PointerTrack {
  x: number;
  y: number;
  startX: number;
  startY: number;
  downTime: number;
  pointerType: string;
}

export class SceneInput {
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: SceneInputCallbacks;
  private readonly pointers = new Map<number, PointerTrack>();
  private pinchDistance = 0;
  private lastTapTime = 0;
  private dragging = false;
  private attached = false;

  constructor(canvas: HTMLCanvasElement, callbacks: SceneInputCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
  }

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    canvas.addEventListener('dblclick', this.onDblClick);
  }

  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    const canvas = this.canvas;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointercancel', this.onPointerCancel);
    canvas.removeEventListener('wheel', this.onWheel);
    canvas.removeEventListener('dblclick', this.onDblClick);
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.callbacks.onAnyInteraction();
    this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      downTime: performance.now(),
      pointerType: event.pointerType,
    });
    if (this.pointers.size === 2) {
      this.dragging = false;
      this.pinchDistance = this.currentPinchDistance();
    }
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const track = this.pointers.get(event.pointerId);
    if (!track) return;
    const previousX = track.x;
    const previousY = track.y;
    track.x = event.clientX;
    track.y = event.clientY;

    if (this.pointers.size >= 2) {
      const distance = this.currentPinchDistance();
      if (this.pinchDistance > 0 && distance > 0) {
        event.preventDefault();
        this.callbacks.onPinch(this.pinchDistance / distance);
      }
      this.pinchDistance = distance;
      return;
    }

    const totalMovement = Math.hypot(track.x - track.startX, track.y - track.startY);
    if (totalMovement >= TAP_MAX_MOVEMENT) this.dragging = true;
    if (this.dragging) {
      event.preventDefault();
      this.callbacks.onDrag(event.clientX - previousX, event.clientY - previousY);
    }
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const track = this.pointers.get(event.pointerId);
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinchDistance = 0;
    if (!track) return;
    const movement = Math.hypot(track.x - track.startX, track.y - track.startY);
    const duration = performance.now() - track.downTime;
    const wasTap = movement < TAP_MAX_MOVEMENT && duration < TAP_MAX_DURATION;
    if (this.pointers.size === 0) this.dragging = false;
    if (!wasTap || this.pinchDistance > 0) return;
    // Double-tap detection.
    const now = performance.now();
    if (now - this.lastTapTime < 320) {
      this.lastTapTime = 0;
      this.callbacks.onDoubleTap();
      return;
    }
    this.lastTapTime = now;
    this.callbacks.onTap(event.clientX, event.clientY);
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size < 2) this.pinchDistance = 0;
    if (this.pointers.size === 0) this.dragging = false;
  };

  private readonly onWheel = (event: WheelEvent): void => {
    this.callbacks.onAnyInteraction();
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
      // Horizontal wheel / trackpad swipe scrubs the timeline.
      event.preventDefault();
      this.callbacks.onWheelScrub(event.deltaX * WHEEL_SCRUB_GAIN);
      return;
    }
    event.preventDefault();
    this.callbacks.onWheelZoom(event.deltaY);
  };

  private readonly onDblClick = (event: MouseEvent): void => {
    event.preventDefault();
    this.callbacks.onDoubleTap();
  };

  private currentPinchDistance(): number {
    const points = [...this.pointers.values()];
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }
}
