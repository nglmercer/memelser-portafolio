import { Vector3, type View3D } from '@pixi/3d';

/**
 * Camera rig for the cosmos: one code path for both worlds.
 *
 * - Orbit mode: spherical coordinates around a target with exponential
 *   damping (frame-rate independent), auto-drift for the intro, clamped
 *   polar angle and distance.
 * - Follow mode: smoothly trails an anchor provider (the city travel camera).
 * - Transitions between poses are just goal changes — the damped chase does
 *   the cinematic work, so there is no tween bookkeeping to unwind.
 */

export interface OrbitPose {
  azimuth: number;
  polar: number;
  distance: number;
}

export interface CameraRigOptions {
  /** Damping rate (higher = snappier). */
  damping?: number;
  minPolar?: number;
  maxPolar?: number;
  minDistance?: number;
  maxDistance?: number;
  /** Auto-drift speed in radians/second (0 = off). */
  autoDrift?: number;
}

export interface FollowAnchor {
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

const DEFAULTS: Required<CameraRigOptions> = {
  damping: 5.5,
  minPolar: 0.15,
  maxPolar: Math.PI / 2 - 0.08,
  minDistance: 2.2,
  maxDistance: 26,
  autoDrift: 0,
};

export class CameraRig {
  mode: 'orbit' | 'follow' = 'orbit';
  private readonly view: View3D;
  private readonly options: Required<CameraRigOptions>;
  private readonly goal: OrbitPose;
  private readonly pose: OrbitPose;
  private readonly orbitTarget: Vector3;
  private readonly orbitGoal: Vector3;
  private drift = 0;
  private readonly followEye: Vector3;
  private readonly followLook: Vector3;
  private readonly followEyeGoal: Vector3;
  private readonly followLookGoal: Vector3;
  private followProvider: ((position: number, out: FollowAnchor) => void) | null = null;
  private followPosition = 0;
  private readonly scratchAnchor: FollowAnchor = { eyeX: 0, eyeY: 0, eyeZ: 0, lookX: 0, lookY: 0, lookZ: 0 };
  private fov = 50;

  constructor(view: View3D, options: CameraRigOptions = {}) {
    this.view = view;
    this.options = { ...DEFAULTS, ...options };
    this.goal = { azimuth: 0.85, polar: 0.62, distance: 12 };
    this.pose = { ...this.goal };
    this.orbitTarget = new Vector3(0, 0, 0);
    this.orbitGoal = this.orbitTarget.clone();
    this.followEye = this.orbitTarget.clone();
    this.followLook = this.orbitTarget.clone();
    this.followEyeGoal = this.orbitTarget.clone();
    this.followLookGoal = this.orbitTarget.clone();
    this.fov = view.camera.fov;
  }

  /** Instantly places the camera (no damping). */
  snap(pose: Partial<OrbitPose>, target?: { x: number; y: number; z: number }): void {
    Object.assign(this.goal, pose);
    Object.assign(this.pose, this.goal);
    if (target) {
      this.orbitGoal.set(target.x, target.y, target.z);
      this.orbitTarget.copyFrom(this.orbitGoal);
    }
    this.applyPose();
  }

  setFov(fov: number): void {
    this.fov = fov;
    this.view.camera.fov = fov;
  }

  getFov(): number {
    return this.fov;
  }

  /** Sets the orbit goal (damped chase). */
  flyTo(pose: Partial<OrbitPose>, target?: { x: number; y: number; z: number }): void {
    Object.assign(this.goal, pose);
    if (target) this.orbitGoal.set(target.x, target.y, target.z);
  }

  /** Relative orbit input from a drag, in pixels. */
  orbitDelta(dxPixels: number, dyPixels: number): void {
    this.stopDrift();
    this.goal.azimuth -= dxPixels * 0.0052;
    this.goal.polar = Math.max(this.options.minPolar, Math.min(this.options.maxPolar, this.goal.polar - dyPixels * 0.0042));
  }

  /** Multiplicative zoom (0.8 = in, 1.25 = out). */
  zoomBy(factor: number): void {
    const next = this.goal.distance * factor;
    this.goal.distance = Math.max(this.options.minDistance, Math.min(this.options.maxDistance, next));
  }

  setBounds(partial: Partial<Pick<CameraRigOptions, 'minDistance' | 'maxDistance' | 'minPolar' | 'maxPolar'>>): void {
    Object.assign(this.options, partial);
    this.goal.distance = Math.max(this.options.minDistance, Math.min(this.options.maxDistance, this.goal.distance));
    this.goal.polar = Math.max(this.options.minPolar, Math.min(this.options.maxPolar, this.goal.polar));
  }

  /** Starts slow cinematic rotation (stopped by any user drag). */
  startDrift(speed = 0.055): void {
    this.drift = speed;
  }

  stopDrift(): void {
    this.drift = 0;
  }

  /** Switches to follow mode with an anchor provider (city travel). */
  follow(provider: (position: number, out: FollowAnchor) => void, position: number): void {
    this.mode = 'follow';
    this.followProvider = provider;
    this.followPosition = position;
    provider(position, this.scratchAnchor);
    this.writeAnchor(this.scratchAnchor, this.followEyeGoal, this.followLookGoal);
    this.followEye.copyFrom(this.followEyeGoal);
    this.followLook.copyFrom(this.followLookGoal);
  }

  /** Updates the follow position (day index); the chase handles smoothing. */
  setFollowPosition(position: number): void {
    this.followPosition = position;
  }

  /** Back to orbit mode around `target`. */
  orbitAround(target: { x: number; y: number; z: number }, pose?: Partial<OrbitPose>): void {
    this.mode = 'orbit';
    if (pose) Object.assign(this.goal, pose);
    this.orbitGoal.set(target.x, target.y, target.z);
  }

  get currentPose(): Readonly<OrbitPose> {
    return this.pose;
  }

  get currentTarget(): Readonly<Vector3> {
    return this.mode === 'orbit' ? this.orbitTarget : this.followLook;
  }

  /** Advances damping and writes the camera transform. Returns true when it moved. */
  update(dtSeconds: number): boolean {
    if (this.drift !== 0 && this.mode === 'orbit') this.goal.azimuth += this.drift * dtSeconds;
    const k = 1 - Math.exp(-this.options.damping * Math.max(0, dtSeconds));
    if (this.mode === 'orbit') {
      const poseMoved = damp(this.pose, this.goal, k);
      const targetMoved = dampVec(this.orbitTarget, this.orbitGoal, k);
      this.applyPose();
      return poseMoved || targetMoved;
    }
    if (!this.followProvider) return false;
    this.followProvider(this.followPosition, this.scratchAnchor);
    this.writeAnchor(this.scratchAnchor, this.followEyeGoal, this.followLookGoal);
    const eyeMoved = dampVec(this.followEye, this.followEyeGoal, k * 0.75);
    const lookMoved = dampVec(this.followLook, this.followLookGoal, k);
    const camera = this.view.camera;
    camera.position.set(this.followEye.x, this.followEye.y, this.followEye.z);
    camera.lookAt({ x: this.followLook.x, y: this.followLook.y, z: this.followLook.z });
    return eyeMoved || lookMoved;
  }

  private writeAnchor(anchor: FollowAnchor, eye: Vector3, look: Vector3): void {
    eye.set(anchor.eyeX, anchor.eyeY, anchor.eyeZ);
    look.set(anchor.lookX, anchor.lookY, anchor.lookZ);
  }

  private applyPose(): void {
    const camera = this.view.camera;
    const { azimuth, polar, distance } = this.pose;
    const sinPolar = Math.sin(polar);
    camera.position.set(
      this.orbitTarget.x + distance * sinPolar * Math.cos(azimuth),
      this.orbitTarget.y + distance * Math.cos(polar),
      this.orbitTarget.z + distance * sinPolar * Math.sin(azimuth),
    );
    camera.lookAt({ x: this.orbitTarget.x, y: this.orbitTarget.y, z: this.orbitTarget.z });
  }
}

function damp(pose: OrbitPose, goal: OrbitPose, k: number): boolean {
  const before = pose.azimuth + pose.polar * 7 + pose.distance * 13;
  pose.azimuth += (goal.azimuth - pose.azimuth) * k;
  pose.polar += (goal.polar - pose.polar) * k;
  pose.distance += (goal.distance - pose.distance) * k;
  return Math.abs(before - (pose.azimuth + pose.polar * 7 + pose.distance * 13)) > 1e-5;
}

function dampVec(vector: Vector3, goal: Vector3, k: number): boolean {
  const before = vector.x + vector.y * 2 + vector.z * 3;
  vector.x += (goal.x - vector.x) * k;
  vector.y += (goal.y - vector.y) * k;
  vector.z += (goal.z - vector.z) * k;
  return Math.abs(before - (vector.x + vector.y * 2 + vector.z * 3)) > 1e-5;
}
