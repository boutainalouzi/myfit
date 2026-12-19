import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export interface BodyMetrics {
  leftShoulder: NormalizedLandmark;
  rightShoulder: NormalizedLandmark;
  leftElbow: NormalizedLandmark;
  rightElbow: NormalizedLandmark;
  leftWrist: NormalizedLandmark;
  rightWrist: NormalizedLandmark;
  leftHip: NormalizedLandmark;
  rightHip: NormalizedLandmark;
  leftKnee: NormalizedLandmark;
  rightKnee: NormalizedLandmark;
  leftAnkle: NormalizedLandmark;
  rightAnkle: NormalizedLandmark;
  leftHeel: NormalizedLandmark;
  rightHeel: NormalizedLandmark;
  leftFootIndex: NormalizedLandmark;
  rightFootIndex: NormalizedLandmark;
  nose: NormalizedLandmark;
  leftEyeOuter: NormalizedLandmark;
  rightEyeOuter: NormalizedLandmark;
  leftEar: NormalizedLandmark;
  rightEar: NormalizedLandmark;
  shoulderCenter: { x: number; y: number; z: number };
  hipCenter: { x: number; y: number; z: number };
  shoulderWidthPx: number;
  hipWidthPx: number;
  torsoHeightPx: number;
  shoulderAngleRad: number;
  hipAngleRad: number;
  torsoZ: number;
}

/**
 * Velocity-adaptive Exponential Moving Average smoother for MediaPipe 33-point pose landmarks.
 * Prevents micro-jitter on static poses while remaining responsive during quick body turns.
 */
export class PoseLandmarkSmoother {
  private prev: NormalizedLandmark[] | null = null;

  reset(): void {
    this.prev = null;
  }

  smooth(landmarks: NormalizedLandmark[]): NormalizedLandmark[] {
    if (!this.prev || this.prev.length !== landmarks.length) {
      this.prev = landmarks.map((lm) => ({ ...lm }));
      return this.prev;
    }

    const smoothed = landmarks.map((curr, idx) => {
      const p = this.prev![idx];
      const dx = curr.x - p.x;
      const dy = curr.y - p.y;
      const speed = Math.hypot(dx, dy);

      // Adaptive alpha: 0.24 when nearly still, up to 0.68 when moving rapidly
      const alpha = Math.min(0.68, Math.max(0.24, 0.24 + speed * 8.5));

      return {
        x: p.x + alpha * dx,
        y: p.y + alpha * dy,
        z: p.z + alpha * (curr.z - p.z),
        visibility: curr.visibility !== undefined ? curr.visibility : p.visibility,
      };
    });

    this.prev = smoothed;
    return smoothed;
  }
}

export function extractBodyMetrics(
  landmarks: NormalizedLandmark[],
  width: number,
  height: number
): BodyMetrics | null {
  if (landmarks.length < 33) return null;

  const ls = landmarks[11];
  const rs = landmarks[12];
  const lh = landmarks[23];
  const rh = landmarks[24];

  if (
    (ls.visibility ?? 1) < 0.25 &&
    (rs.visibility ?? 1) < 0.25
  ) {
    return null;
  }

  const shoulderCenter = {
    x: (ls.x + rs.x) * 0.5,
    y: (ls.y + rs.y) * 0.5,
    z: (ls.z + rs.z) * 0.5,
  };
  const hipCenter = {
    x: (lh.x + rh.x) * 0.5,
    y: (lh.y + rh.y) * 0.5,
    z: (lh.z + rh.z) * 0.5,
  };

  const shoulderDx = (ls.x - rs.x) * width;
  const shoulderDy = (ls.y - rs.y) * height;
  const hipDx = (lh.x - rh.x) * width;
  const hipDy = (lh.y - rh.y) * height;

  const shoulderWidthPx = Math.max(36, Math.hypot(shoulderDx, shoulderDy));
  const hipWidthPx = Math.max(30, Math.hypot(hipDx, hipDy));
  const torsoHeightPx = Math.max(
    48,
    Math.hypot((hipCenter.x - shoulderCenter.x) * width, (hipCenter.y - shoulderCenter.y) * height)
  );

  // Angle from right-shoulder (screen left when mirrored) to left-shoulder
  const shoulderAngleRad = Math.atan2((ls.y - rs.y) * height, (ls.x - rs.x) * width);
  const hipAngleRad = Math.atan2((lh.y - rh.y) * height, (lh.x - rh.x) * width);

  return {
    nose: landmarks[0],
    leftEyeOuter: landmarks[3],
    rightEyeOuter: landmarks[6],
    leftEar: landmarks[7],
    rightEar: landmarks[8],
    leftShoulder: ls,
    rightShoulder: rs,
    leftElbow: landmarks[13],
    rightElbow: landmarks[14],
    leftWrist: landmarks[15],
    rightWrist: landmarks[16],
    leftHip: lh,
    rightHip: rh,
    leftKnee: landmarks[25],
    rightKnee: landmarks[26],
    leftAnkle: landmarks[27],
    rightAnkle: landmarks[28],
    leftHeel: landmarks[29],
    rightHeel: landmarks[30],
    leftFootIndex: landmarks[31],
    rightFootIndex: landmarks[32],
    shoulderCenter,
    hipCenter,
    shoulderWidthPx,
    hipWidthPx,
    torsoHeightPx,
    shoulderAngleRad,
    hipAngleRad,
    torsoZ: (shoulderCenter.z + hipCenter.z) * 0.5,
  };
}
