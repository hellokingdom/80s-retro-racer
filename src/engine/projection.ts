import type { SegmentPoint } from '../types';

/**
 * Classic pseudo-3D perspective projection (OutRun / Pole Position style).
 * Transforms a segment point from world space -> camera space -> 2D screen space.
 */
export function projectPoint(
  point: SegmentPoint,
  cameraX: number,
  cameraY: number,
  cameraZ: number,
  cameraDepth: number,
  screenWidth: number,
  screenHeight: number,
  roadHalfWidth: number,
  cameraPitch = 0,
): void {
  point.camera.x = point.world.x - cameraX;
  point.camera.z = point.world.z - cameraZ;
  point.camera.y = point.world.y - cameraY - point.camera.z * cameraPitch;

  const safeZ = Math.max(1, point.camera.z);
  const scale = cameraDepth / safeZ;

  point.screen.scale = scale;
  point.screen.x = screenWidth / 2 + scale * point.camera.x * (screenWidth / 2);
  point.screen.y = screenHeight / 2 - scale * point.camera.y * (screenHeight / 2);
  point.screen.w = scale * roadHalfWidth * (screenWidth / 2);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeIn(a: number, b: number, t: number): number {
  return a + (b - a) * (t * t);
}

export function easeOut(a: number, b: number, t: number): number {
  return a + (b - a) * (1 - (1 - t) * (1 - t));
}

export function easeInOut(a: number, b: number, t: number): number {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
