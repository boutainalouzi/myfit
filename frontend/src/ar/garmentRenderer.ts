import type { GarmentGroup } from '../types';
import type { BodyMetrics } from './poseSmoother';

export interface ActiveGarmentLayer {
  id: number;
  slot: GarmentGroup;
  slug?: string;
  layerOrder: number;
  image: HTMLImageElement;
}

export interface MirrorRenderOptions {
  scaleAdjustment: number; // e.g. 0.85..1.25
  verticalOffsetPx: number; // e.g. -40..40
  enableOcclusion: boolean;
  enableLightingAdaptation: boolean;
  enableSegmentationClip: boolean;
  mirrored: boolean;
}

/**
 * Estimates average scene luminance from a downsampled region of the live video frame
 * so garment brightness blends naturally with room lighting.
 */
export function sampleSceneLuminance(
  sampleCtx: CanvasRenderingContext2D,
  video: HTMLVideoElement
): number {
  try {
    sampleCtx.drawImage(video, 0, 0, 32, 18);
    const data = sampleCtx.getImageData(0, 0, 32, 18).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
    return sum / (data.length / 4) / 255; // 0..1
  } catch {
    return 0.55;
  }
}

interface PlacementBox {
  centerX: number;
  centerY: number;
  topWidth: number;
  bottomWidth: number;
  height: number;
  angleRad: number;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI / 2) a -= Math.PI;
  while (a < -Math.PI / 2) a += Math.PI;
  return a;
}

function computeGarmentPlacement(
  layer: ActiveGarmentLayer,
  m: BodyMetrics,
  w: number,
  h: number,
  opts: MirrorRenderOptions
): PlacementBox | null {
  const s = opts.scaleAdjustment;
  const vOff = opts.verticalOffsetPx;

  switch (layer.slot) {
    case 'top':
    case 'outerwear': {
      const isOuter = layer.slot === 'outerwear';
      const topWidth = m.shoulderWidthPx * (isOuter ? 1.72 : 1.56) * s;
      const bottomWidth = Math.max(m.hipWidthPx * (isOuter ? 1.68 : 1.48), topWidth * 0.88) * s;
      const height = m.torsoHeightPx * (isOuter ? 1.38 : 1.24) * s;
      const centerX = (m.shoulderCenter.x * 0.62 + m.hipCenter.x * 0.38) * w;
      const centerY = (m.shoulderCenter.y * 0.56 + m.hipCenter.y * 0.44) * h + vOff + height * 0.03;

      return {
        centerX,
        centerY,
        topWidth,
        bottomWidth,
        height,
        angleRad: normalizeAngle(m.shoulderAngleRad),
      };
    }

    case 'bottom': {
      const isSkirt = (layer.slug || '').includes('skirt');
      const kneeMidY = ((m.leftKnee.y + m.rightKnee.y) * 0.5) * h;
      const ankleMidY = ((m.leftAnkle.y + m.rightAnkle.y) * 0.5) * h;
      const hipY = m.hipCenter.y * h;
      const legSpan = Math.max(m.torsoHeightPx * 1.15, (isSkirt ? kneeMidY : ankleMidY) - hipY + m.torsoHeightPx * 0.25);

      const topWidth = m.hipWidthPx * 1.55 * s;
      const bottomWidth = m.hipWidthPx * (isSkirt ? 2.05 : 1.62) * s;
      const height = legSpan * s;
      const centerX = m.hipCenter.x * w;
      const centerY = hipY + height * 0.42 + vOff;

      return {
        centerX,
        centerY,
        topWidth,
        bottomWidth,
        height,
        angleRad: normalizeAngle(m.hipAngleRad),
      };
    }

    case 'dress': {
      const kneeMidY = ((m.leftKnee.y + m.rightKnee.y) * 0.5) * h;
      const shoulderY = m.shoulderCenter.y * h;
      const fullHeight = Math.max(m.torsoHeightPx * 1.85, kneeMidY - shoulderY + m.torsoHeightPx * 0.25);

      return {
        centerX: (m.shoulderCenter.x * 0.5 + m.hipCenter.x * 0.5) * w,
        centerY: shoulderY + fullHeight * 0.46 + vOff,
        topWidth: m.shoulderWidthPx * 1.48 * s,
        bottomWidth: m.hipWidthPx * 2.15 * s,
        height: fullHeight * s,
        angleRad: normalizeAngle(m.shoulderAngleRad),
      };
    }

    case 'footwear': {
      const leftVis = m.leftAnkle.visibility ?? 0;
      const rightVis = m.rightAnkle.visibility ?? 0;
      if (leftVis < 0.2 && rightVis < 0.2) return null;

      const ankleCenterX = ((m.leftAnkle.x + m.rightAnkle.x) * 0.5) * w;
      const ankleCenterY = ((m.leftAnkle.y + m.rightAnkle.y) * 0.5) * h;
      const footSpread = Math.max(
        m.hipWidthPx * 1.1,
        Math.hypot((m.leftAnkle.x - m.rightAnkle.x) * w, (m.leftAnkle.y - m.rightAnkle.y) * h) + m.hipWidthPx * 0.45
      );
      const height = Math.max(48, footSpread * 0.68) * s;

      return {
        centerX: ankleCenterX,
        centerY: ankleCenterY + height * 0.15 + vOff,
        topWidth: footSpread * s,
        bottomWidth: footSpread * 1.06 * s,
        height,
        angleRad: 0,
      };
    }

    case 'bag': {
      const wrist = (m.rightWrist.visibility ?? 0) > (m.leftWrist.visibility ?? 0) ? m.rightWrist : m.leftWrist;
      const width = m.shoulderWidthPx * 0.68 * s;
      const height = width * 1.18;
      return {
        centerX: wrist.x * w,
        centerY: wrist.y * h + height * 0.34 + vOff,
        topWidth: width,
        bottomWidth: width * 1.08,
        height,
        angleRad: normalizeAngle(m.shoulderAngleRad) * 0.35,
      };
    }

    case 'accessory': {
      // Head / eyewear placement anchored to outer eyes
      const eyeSpan = Math.max(
        28,
        Math.hypot((m.leftEyeOuter.x - m.rightEyeOuter.x) * w, (m.leftEyeOuter.y - m.rightEyeOuter.y) * h)
      );
      const eyeCenterX = ((m.leftEyeOuter.x + m.rightEyeOuter.x) * 0.5) * w;
      const eyeCenterY = ((m.leftEyeOuter.y + m.rightEyeOuter.y) * 0.5) * h;
      const width = eyeSpan * 1.85 * s;
      const height = width * 0.72;
      const angle = normalizeAngle(
        Math.atan2((m.leftEyeOuter.y - m.rightEyeOuter.y) * h, (m.leftEyeOuter.x - m.rightEyeOuter.x) * w)
      );

      return {
        centerX: eyeCenterX,
        centerY: eyeCenterY + vOff * 0.3,
        topWidth: width,
        bottomWidth: width,
        height,
        angleRad: angle,
      };
    }
  }
}

/**
 * Draws a garment using horizontal perspective strip slicing so the garment tapers
 * realistically from shoulder width to waist/hip/hem width instead of rigid rectangular stretching.
 */
function drawPerspectiveWarpedGarment(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  box: PlacementBox,
  luminance: number,
  enableLighting: boolean
): void {
  const strips = 14;
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (!imgW || !imgH) return;

  ctx.save();
  ctx.translate(box.centerX, box.centerY);
  ctx.rotate(box.angleRad);

  if (enableLighting) {
    // Map scene luminance (0.2..0.9) gently into brightness 0.82..1.08
    const brightness = Math.min(1.08, Math.max(0.8, 0.72 + luminance * 0.45));
    ctx.filter = `brightness(${brightness.toFixed(2)}) contrast(1.03)`;
  }

  // Soft editorial contact shadow behind garment
  ctx.shadowColor = 'rgba(10, 10, 10, 0.22)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  const halfH = box.height / 2;
  const stripDestH = box.height / strips;
  const stripSrcH = imgH / strips;

  for (let i = 0; i < strips; i++) {
    const t = (i + 0.5) / strips;
    const stripW = box.topWidth + (box.bottomWidth - box.topWidth) * t;
    const dx = -stripW / 2;
    const dy = -halfH + i * stripDestH;

    ctx.drawImage(
      img,
      0,
      i * stripSrcH,
      imgW,
      stripSrcH + 0.5,
      dx,
      dy,
      stripW,
      stripDestH + 0.8
    );
  }

  ctx.restore();
}

/**
 * Draws foreground forearm/hand capsules back on top of torso garments when the
 * user's wrists/elbows are closer to the camera than their torso (z-depth occlusion).
 */
function renderArmForegroundOcclusion(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  m: BodyMetrics,
  w: number,
  h: number,
  mirrored: boolean
): void {
  const arms: Array<[typeof m.leftElbow, typeof m.leftWrist]> = [
    [m.leftElbow, m.leftWrist],
    [m.rightElbow, m.rightWrist],
  ];

  for (const [elbow, wrist] of arms) {
    const vis = Math.min(elbow.visibility ?? 0, wrist.visibility ?? 0);
    if (vis < 0.45) continue;

    // MediaPipe z is negative closer to the camera
    const armInFront = wrist.z < m.torsoZ - 0.06 || elbow.z < m.torsoZ - 0.05;
    if (!armInFront) continue;

    const ex = (mirrored ? 1 - elbow.x : elbow.x) * w;
    const ey = elbow.y * h;
    const wx = (mirrored ? 1 - wrist.x : wrist.x) * w;
    const wy = wrist.y * h;

    const radius = Math.max(14, m.shoulderWidthPx * 0.14);

    ctx.save();
    ctx.beginPath();
    const angle = Math.atan2(wy - ey, wx - ex);
    const len = Math.hypot(wx - ex, wy - ey);
    ctx.translate(ex, ey);
    ctx.rotate(angle);
    ctx.roundRect(-radius * 0.6, -radius, len + radius * 1.6, radius * 2, radius);
    ctx.clip();

    // Reset transform to sample mirrored/unmirrored live video
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (mirrored) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();
  }
}

export function renderVirtualMirrorFrame(params: {
  ctx: CanvasRenderingContext2D;
  garmentLayerCtx: CanvasRenderingContext2D;
  garmentLayerCanvas: HTMLCanvasElement;
  video: HTMLVideoElement;
  metrics: BodyMetrics | null;
  layers: ActiveGarmentLayer[];
  width: number;
  height: number;
  luminance: number;
  options: MirrorRenderOptions;
  segmentationMaskCanvas?: HTMLCanvasElement | null;
}): void {
  const {
    ctx,
    garmentLayerCtx,
    garmentLayerCanvas,
    video,
    metrics,
    layers,
    width,
    height,
    luminance,
    options,
    segmentationMaskCanvas,
  } = params;

  // 1. Draw base live video stream
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  if (options.mirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, width, height);
  ctx.restore();

  if (!metrics || layers.length === 0) {
    return;
  }

  // Mirror landmarks X if display is mirrored so placements align with flipped video
  const adjustedMetrics: BodyMetrics = options.mirrored
    ? mirrorMetricsX(metrics)
    : metrics;

  // 2. Render sorted garments onto offscreen garment buffer
  garmentLayerCtx.clearRect(0, 0, width, height);
  const sorted = [...layers].sort((a, b) => a.layerOrder - b.layerOrder);

  for (const layer of sorted) {
    if (!layer.image.complete || layer.image.naturalWidth === 0) continue;
    const box = computeGarmentPlacement(layer, adjustedMetrics, width, height, options);
    if (!box) continue;
    drawPerspectiveWarpedGarment(
      garmentLayerCtx,
      layer.image,
      box,
      luminance,
      options.enableLightingAdaptation
    );
  }

  // 3. Apply person segmentation mask softly if enabled & available (keeps garments bound to foreground silhouette)
  if (options.enableSegmentationClip && segmentationMaskCanvas) {
    garmentLayerCtx.save();
    garmentLayerCtx.globalCompositeOperation = 'destination-in';
    if (options.mirrored) {
      garmentLayerCtx.translate(width, 0);
      garmentLayerCtx.scale(-1, 1);
    }
    garmentLayerCtx.drawImage(segmentationMaskCanvas, 0, 0, width, height);
    garmentLayerCtx.restore();
  }

  // 4. Composite fitted garments onto main mirror canvas
  ctx.drawImage(garmentLayerCanvas, 0, 0, width, height);

  // 5. Depth-aware arm/hand foreground occlusion
  if (options.enableOcclusion) {
    renderArmForegroundOcclusion(ctx, video, metrics, width, height, options.mirrored);
  }
}

function mirrorMetricsX(m: BodyMetrics): BodyMetrics {
  const flip = <T extends { x: number }>(lm: T): T => ({ ...lm, x: 1 - lm.x });
  return {
    ...m,
    nose: flip(m.nose),
    leftEyeOuter: flip(m.leftEyeOuter),
    rightEyeOuter: flip(m.rightEyeOuter),
    leftEar: flip(m.leftEar),
    rightEar: flip(m.rightEar),
    leftShoulder: flip(m.leftShoulder),
    rightShoulder: flip(m.rightShoulder),
    leftElbow: flip(m.leftElbow),
    rightElbow: flip(m.rightElbow),
    leftWrist: flip(m.leftWrist),
    rightWrist: flip(m.rightWrist),
    leftHip: flip(m.leftHip),
    rightHip: flip(m.rightHip),
    leftKnee: flip(m.leftKnee),
    rightKnee: flip(m.rightKnee),
    leftAnkle: flip(m.leftAnkle),
    rightAnkle: flip(m.rightAnkle),
    leftHeel: flip(m.leftHeel),
    rightHeel: flip(m.rightHeel),
    leftFootIndex: flip(m.leftFootIndex),
    rightFootIndex: flip(m.rightFootIndex),
    shoulderCenter: { ...m.shoulderCenter, x: 1 - m.shoulderCenter.x },
    hipCenter: { ...m.hipCenter, x: 1 - m.hipCenter.x },
    shoulderAngleRad: -m.shoulderAngleRad,
    hipAngleRad: -m.hipAngleRad,
  };
}
