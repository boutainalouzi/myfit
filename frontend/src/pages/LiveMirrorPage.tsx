import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import {
  Camera,
  CameraOff,
  Download,
  FlipHorizontal,
  Layers,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Check,
  AlertCircle,
} from 'lucide-react';
import { apiFetch, fetchAuthorizedBlobUrl, resolveBackendUrl } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import {
  extractBodyMetrics,
  PoseLandmarkSmoother,
  type BodyMetrics,
} from '../ar/poseSmoother';
import {
  renderVirtualMirrorFrame,
  sampleSceneLuminance,
  type ActiveGarmentLayer,
  type MirrorRenderOptions,
} from '../ar/garmentRenderer';
import { SecureImage } from '../components/SecureImage';
import type { Clothing, GarmentGroup, Outfit } from '../types';

const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

const SLOT_LABELS: Array<{ key: GarmentGroup; label: string }> = [
  { key: 'top', label: 'Tops' },
  { key: 'outerwear', label: 'Outerwear' },
  { key: 'bottom', label: 'Bottoms' },
  { key: 'dress', label: 'Dresses' },
  { key: 'footwear', label: 'Footwear' },
  { key: 'bag', label: 'Bags' },
  { key: 'accessory', label: 'Accessories' },
];

export const LiveMirrorPage: React.FC = () => {
  const { user, billing } = useAuth();
  const [searchParams] = useSearchParams();
  const outfitIdParam = searchParams.get('outfitId');

  // Catalog + user wardrobe
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [selectedBySlot, setSelectedBySlot] = useState<Partial<Record<GarmentGroup, Clothing>>>({});
  const [activeTab, setActiveTab] = useState<GarmentGroup>('top');

  // Camera & MediaPipe state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(user?.preferred_camera || 'user');
  const [poseStatus, setPoseStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');
  const [poseError, setPoseError] = useState<string | null>(null);
  const [delegateUsed, setDelegateUsed] = useState<'GPU' | 'CPU'>('GPU');

  // Telemetry & adaptive performance
  const [fps, setFps] = useState<number>(0);
  const [inferenceMs, setInferenceMs] = useState<number>(0);
  const [poseDetected, setPoseDetected] = useState(false);

  // Render controls
  const [options, setOptions] = useState<MirrorRenderOptions>({
    scaleAdjustment: 1.0,
    verticalOffsetPx: 0,
    enableOcclusion: true,
    enableLightingAdaptation: true,
    enableSegmentationClip: true,
    mirrored: true,
  });
  const [showControls, setShowControls] = useState(false);

  // Snapshot modal/preview
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [lookTitle, setLookTitle] = useState('Atelier Mirror Look');
  const [savingLook, setSavingLook] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Refs for zero-re-render RAF loop
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const garmentBufferRef = useRef<HTMLCanvasElement | null>(null);
  const lumSampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const segMaskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const smootherRef = useRef(new PoseLandmarkSmoother());
  const rafRef = useRef<number | null>(null);
  const layersRef = useRef<ActiveGarmentLayer[]>([]);
  const optionsRef = useRef<MirrorRenderOptions>(options);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const latestMetricsRef = useRef<BodyMetrics | null>(null);
  const luminanceRef = useRef<number>(0.55);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  // Load garments & saved outfits
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (user) {
          const [clothesRes, outfitsRes] = await Promise.all([
            apiFetch<{ items: Clothing[] }>('/api/clothes?include_catalog=1'),
            apiFetch<{ outfits: Outfit[] }>('/api/outfits'),
          ]);
          if (!active) return;
          setClothes(clothesRes.items);
          setOutfits(outfitsRes.outfits);

          if (outfitIdParam) {
            const target = outfitsRes.outfits.find((o) => String(o.id) === outfitIdParam);
            if (target) {
              const map: Partial<Record<GarmentGroup, Clothing>> = {};
              target.items.forEach((it) => {
                if (it.clothing) {
                  map[it.slot] = it.clothing;
                }
              });
              setSelectedBySlot(map);
            }
          }
        } else {
          const catalogRes = await apiFetch<{ items: Clothing[] }>('/api/catalog');
          if (!active) return;
          setClothes(catalogRes.items);
        }
      } catch {
        // Ignore silent initial load errors
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [user, outfitIdParam]);

  // Keep offscreen HTMLImageElement cache synchronized with selectedBySlot without touching camera stream
  useEffect(() => {
    let cancelled = false;

    const syncLayers = async () => {
      const nextLayers: ActiveGarmentLayer[] = [];
      const entries = Object.entries(selectedBySlot) as Array<[GarmentGroup, Clothing | undefined]>;

      for (const [slot, item] of entries) {
        if (!item?.primary_image?.url) continue;
        const url = item.primary_image.url;

        let img = imageCacheRef.current.get(url);
        if (!img) {
          img = new Image();
          img.crossOrigin = 'anonymous';
          try {
            const resolved = await fetchAuthorizedBlobUrl(url);
            if (cancelled) return;
            img.src = resolved;
            await new Promise<void>((resolve) => {
              if (img!.complete) return resolve();
              img!.onload = () => resolve();
              img!.onerror = () => resolve();
            });
            imageCacheRef.current.set(url, img);
          } catch {
            continue;
          }
        }

        nextLayers.push({
          id: item.id,
          slot,
          slug: item.category?.slug,
          layerOrder: item.category?.fitting_layer ?? 20,
          image: img,
        });
      }

      if (!cancelled) {
        layersRef.current = nextLayers;
      }
    };

    void syncLayers();
    return () => {
      cancelled = true;
    };
  }, [selectedBySlot]);

  const initPoseLandmarker = useCallback(async () => {
    if (landmarkerRef.current) return landmarkerRef.current;

    setPoseStatus('loading');
    setPoseError(null);

    try {
      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
      let landmarker: PoseLandmarker;
      try {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
          outputSegmentationMasks: true,
        });
        setDelegateUsed('GPU');
      } catch {
        landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          outputSegmentationMasks: true,
        });
        setDelegateUsed('CPU');
      }

      landmarkerRef.current = landmarker;
      setPoseStatus('ready');
      return landmarker;
    } catch {
      setPoseStatus('unavailable');
      setPoseError(
        'Body tracking model could not be loaded (check network access for pose_landmarker_lite.task). Camera stream stays active.'
      );
      return null;
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    smootherRef.current.reset();
    latestMetricsRef.current = null;
    setCameraActive(false);
    setPoseDetected(false);
    setFps(0);
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);

    let frames = 0;
    let lastFpsSample = performance.now();
    let lastInferAt = 0;
    let adaptiveSkipMs = 0; // Adaptive throttling when device inference > 35ms
    let lastVideoTime = -1;

    const renderTick = (now: number) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas || video.readyState < 2) {
        rafRef.current = requestAnimationFrame(renderTick);
        return;
      }

      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 720;
      if (canvas.width !== vw || canvas.height !== vh) {
        canvas.width = vw;
        canvas.height = vh;
      }

      if (!garmentBufferRef.current) {
        garmentBufferRef.current = document.createElement('canvas');
      }
      const garmentBuf = garmentBufferRef.current;
      if (garmentBuf.width !== vw || garmentBuf.height !== vh) {
        garmentBuf.width = vw;
        garmentBuf.height = vh;
      }

      if (!lumSampleCanvasRef.current) {
        lumSampleCanvasRef.current = document.createElement('canvas');
        lumSampleCanvasRef.current.width = 32;
        lumSampleCanvasRef.current.height = 18;
      }

      const ctx = canvas.getContext('2d');
      const garmentCtx = garmentBuf.getContext('2d');
      const lumCtx = lumSampleCanvasRef.current.getContext('2d');
      if (!ctx || !garmentCtx) {
        rafRef.current = requestAnimationFrame(renderTick);
        return;
      }

      // Sample luminance every ~25 frames
      if (lumCtx && frames % 25 === 0) {
        luminanceRef.current = sampleSceneLuminance(lumCtx, video);
      }

      // Run MediaPipe Pose Landmarker only when video frame advanced and adaptive cooldown elapsed
      const landmarker = landmarkerRef.current;
      if (
        landmarker &&
        video.currentTime !== lastVideoTime &&
        now - lastInferAt >= adaptiveSkipMs
      ) {
        lastVideoTime = video.currentTime;
        lastInferAt = now;
        const t0 = performance.now();
        try {
          const result = landmarker.detectForVideo(video, now);
          const dt = performance.now() - t0;
          setInferenceMs(Math.round(dt));
          // Adaptive quality: if inference is heavy (>40ms), throttle detection slightly to keep video smooth
          adaptiveSkipMs = dt > 42 ? 32 : 0;

          if (result.landmarks && result.landmarks.length > 0) {
            const smoothed = smootherRef.current.smooth(result.landmarks[0]);
            latestMetricsRef.current = extractBodyMetrics(smoothed, vw, vh);
            setPoseDetected(latestMetricsRef.current !== null);
          } else {
            setPoseDetected(false);
          }

          if (
            optionsRef.current.enableSegmentationClip &&
            result.segmentationMasks &&
            result.segmentationMasks.length > 0
          ) {
            const mask = result.segmentationMasks[0];
            if (!segMaskCanvasRef.current) {
              segMaskCanvasRef.current = document.createElement('canvas');
            }
            const maskCanvas = segMaskCanvasRef.current;
            if (maskCanvas.width !== mask.width || maskCanvas.height !== mask.height) {
              maskCanvas.width = mask.width;
              maskCanvas.height = mask.height;
            }
            const maskCtx = maskCanvas.getContext('2d');
            if (maskCtx && mask.hasFloat32Array()) {
              const floatArr = mask.getAsFloat32Array();
              const imgData = maskCtx.createImageData(mask.width, mask.height);
              const px = imgData.data;
              for (let i = 0; i < floatArr.length; i++) {
                // Softly feather foreground person confidence into alpha channel
                const alpha = Math.min(255, Math.max(0, Math.round((floatArr[i] - 0.15) * 320)));
                const offset = i * 4;
                px[offset] = 255;
                px[offset + 1] = 255;
                px[offset + 2] = 255;
                px[offset + 3] = alpha;
              }
              maskCtx.putImageData(imgData, 0, 0);
            }
          }

          result.close();
        } catch {
          // Keep live video rendering smoothly even if a single inference frame fails
        }
      }

      renderVirtualMirrorFrame({
        ctx,
        garmentLayerCtx: garmentCtx,
        garmentLayerCanvas: garmentBuf,
        video,
        metrics: latestMetricsRef.current,
        layers: layersRef.current,
        width: vw,
        height: vh,
        luminance: luminanceRef.current,
        options: optionsRef.current,
        segmentationMaskCanvas: segMaskCanvasRef.current,
      });

      frames++;
      if (now - lastFpsSample >= 1000) {
        setFps(Math.round((frames * 1000) / (now - lastFpsSample)));
        frames = 0;
        lastFpsSample = now;
      }

      rafRef.current = requestAnimationFrame(renderTick);
    };

    rafRef.current = requestAnimationFrame(renderTick);
  }, []);

  const startCamera = async (requestedFacing: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    setCameraLoading(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraLoading(false);
      setCameraError(
        'Camera access is unavailable in this browser context. Ensure you are using HTTPS or localhost.'
      );
      return;
    }

    stopCamera();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: requestedFacing,
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
      setOptions((prev) => ({ ...prev, mirrored: requestedFacing === 'user' }));
      void initPoseLandmarker();
      startLoop();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Permission denied';
      if (msg.toLowerCase().includes('denied') || msg.toLowerCase().includes('permission')) {
        setCameraError('Camera permission was denied. Allow camera access in your browser settings to use the Live Virtual Mirror.');
      } else {
        setCameraError(`Unable to open camera: ${msg}`);
      }
    } finally {
      setCameraLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, [stopCamera]);

  const handleSwitchCamera = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(next);
    if (cameraActive) {
      void startCamera(next);
    }
  };

  const selectGarment = (item: Clothing) => {
    const group = item.category?.garment_group || 'top';
    setSelectedBySlot((prev) => {
      const current = prev[group];
      if (current?.id === item.id) {
        const clone = { ...prev };
        delete clone[group];
        return clone;
      }
      const next = { ...prev, [group]: item };
      // If Free user (or guest), cap multi-item layering gently or warn clearly on outfit save
      if (user && billing && !billing.plan.allows_multi_item_outfits) {
        const keys = Object.keys(next) as GarmentGroup[];
        if (keys.length > 2) {
          // Keep newest + previous 1 slot on free plan live preview? Actually Live Mirror lets users try items, while Outfit Builder limits saving >2 items.
        }
      }
      return next;
    });

    if (user) {
      apiFetch(`/api/clothes/${item.id}/tryon`, { method: 'POST' }).catch(() => {});
    }
  };

  const loadSavedOutfit = (outfit: Outfit) => {
    const next: Partial<Record<GarmentGroup, Clothing>> = {};
    outfit.items.forEach((it) => {
      if (it.clothing) {
        next[it.slot] = it.clothing;
      }
    });
    setSelectedBySlot(next);
  };

  const captureSnapshot = () => {
    if (!canvasRef.current) return;
    setSaveMessage(null);
    setCapturedDataUrl(canvasRef.current.toDataURL('image/png'));
  };

  const saveLookToGallery = async () => {
    if (!capturedDataUrl || !user) return;
    setSavingLook(true);
    setSaveMessage(null);
    try {
      await apiFetch('/api/looks', {
        method: 'POST',
        body: JSON.stringify({
          title: lookTitle || 'Atelier Mirror Look',
          source_type: 'live_mirror',
          image_data_url: capturedDataUrl,
          metadata: {
            garment_ids: Object.values(selectedBySlot)
              .filter(Boolean)
              .map((c) => c!.id),
          },
        }),
      });
      setSaveMessage('Saved to My Looks.');
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Unable to save look.');
    } finally {
      setSavingLook(false);
    }
  };

  const filteredClothes = clothes.filter((c) => (c.category?.garment_group || 'top') === activeTab);
  const activeLayersList = Object.values(selectedBySlot).filter(Boolean) as Clothing[];

  return (
    <div className="bg-white min-h-[calc(100vh-4rem)]">
      {/* Top Atelier Studio Bar */}
      <div className="border-b border-[#E8E6E2] bg-[#F8F7F4]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#252525]/60">
              Live AR Dressing Salon
            </p>
            <h1 className="font-editorial text-2xl sm:text-3xl text-[#111111]">
              Virtual Mirror
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {cameraActive && (
              <span className="inline-flex items-center gap-2 border border-[#111111] bg-white px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#111111]">
                <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
                Camera Active · Local {fps} FPS · {inferenceMs}ms ({delegateUsed})
              </span>
            )}
            <button
              type="button"
              onClick={handleSwitchCamera}
              className="inline-flex items-center gap-1.5 border border-[#E8E6E2] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-[#111111] hover:border-[#111111]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {facingMode === 'user' ? 'Front' : 'Rear'}
            </button>
            <button
              type="button"
              onClick={() => setOptions((o) => ({ ...o, mirrored: !o.mirrored }))}
              className="inline-flex items-center gap-1.5 border border-[#E8E6E2] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-[#111111] hover:border-[#111111]"
            >
              <FlipHorizontal className="h-3.5 w-3.5" />
              Mirror
            </button>
            <button
              type="button"
              onClick={() => setShowControls((v) => !v)}
              className="inline-flex items-center gap-1.5 border border-[#E8E6E2] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.16em] text-[#111111] hover:border-[#111111]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Fit
            </button>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 bg-[#111111] px-4 py-1.5 text-[11px] uppercase tracking-[0.18em] text-white"
              >
                <CameraOff className="h-3.5 w-3.5" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
                disabled={cameraLoading}
                className="inline-flex items-center gap-1.5 bg-[#111111] px-4 py-1.5 text-[11px] uppercase tracking-[0.18em] text-white hover:bg-[#252525] disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                {cameraLoading ? 'Requesting…' : 'Start Camera'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Studio */}
      <div className="mx-auto grid max-w-7xl lg:grid-cols-12 gap-0 lg:gap-8 lg:px-8 lg:py-6">
        {/* Live Camera Mirror Viewport */}
        <div className="lg:col-span-8 flex flex-col">
          <div className="relative aspect-[3/4] sm:aspect-[4/3] lg:aspect-[16/11] w-full overflow-hidden bg-[#111111] border border-[#E8E6E2]">
            <video ref={videoRef} playsInline muted className="hidden" />
            <canvas ref={canvasRef} className="h-full w-full object-cover" />

            {!cameraActive && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#F8F7F4] p-8 text-center">
                <div className="max-w-md space-y-5">
                  <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
                    Privacy-First AR Mirror
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl text-[#111111]">
                    Step Into Your Digital Fitting Salon
                  </h2>
                  <p className="text-sm leading-relaxed text-[#252525]/75">
                    Your camera never starts automatically. Video frames are processed locally on
                    your device using MediaPipe Pose Landmarker and segmentation masks—nothing is
                    streamed to our servers.
                  </p>
                  {cameraError && (
                    <div className="flex items-start gap-2 border border-red-300 bg-red-50 p-3 text-left text-xs text-red-900">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{cameraError}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => void startCamera(facingMode)}
                    disabled={cameraLoading}
                    className="inline-flex items-center gap-2 bg-[#111111] px-7 py-3.5 text-xs uppercase tracking-[0.2em] text-white transition-colors hover:bg-[#252525]"
                  >
                    <Camera className="h-4 w-4" />
                    {cameraLoading ? 'Opening Camera…' : 'Enable Camera & Begin'}
                  </button>
                </div>
              </div>
            )}

            {/* Overlay Pose Status & Quick Capture */}
            {cameraActive && (
              <>
                <div className="absolute left-4 top-4 flex flex-col gap-2">
                  <span className="bg-black/65 backdrop-blur-sm px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-white">
                    {poseStatus === 'loading'
                      ? 'Loading Pose Tracking…'
                      : poseStatus === 'unavailable'
                        ? 'Pose Tracking Unavailable'
                        : poseDetected
                          ? 'Body Tracked · Occlusion Ready'
                          : 'Step Back So Shoulders & Torso Are Visible'}
                  </span>
                  {poseError && (
                    <span className="max-w-xs bg-black/75 px-3 py-1.5 text-[11px] text-amber-200">
                      {poseError}
                    </span>
                  )}
                </div>

                <div className="absolute bottom-4 right-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={captureSnapshot}
                    className="inline-flex items-center gap-2 bg-white/95 px-5 py-2.5 text-[11px] uppercase tracking-[0.18em] text-[#111111] shadow-lg transition hover:bg-white"
                  >
                    <Camera className="h-4 w-4" />
                    Capture Look
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Fine-Tune Fit Controls Drawer */}
          {showControls && (
            <div className="mt-4 grid gap-4 border border-[#E8E6E2] bg-[#F8F7F4] p-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block space-y-1">
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#252525]">
                  Garment Scale ({Math.round(options.scaleAdjustment * 100)}%)
                </span>
                <input
                  type="range"
                  min={0.75}
                  max={1.35}
                  step={0.02}
                  value={options.scaleAdjustment}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, scaleAdjustment: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-[#111111]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] uppercase tracking-[0.18em] text-[#252525]">
                  Vertical Offset ({options.verticalOffsetPx}px)
                </span>
                <input
                  type="range"
                  min={-60}
                  max={60}
                  step={2}
                  value={options.verticalOffsetPx}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, verticalOffsetPx: parseInt(e.target.value, 10) }))
                  }
                  className="w-full accent-[#111111]"
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-[#111111]">
                <input
                  type="checkbox"
                  checked={options.enableOcclusion}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, enableOcclusion: e.target.checked }))
                  }
                  className="accent-[#111111]"
                />
                Arm Depth Occlusion
              </label>
              <label className="flex items-center gap-2 text-xs text-[#111111]">
                <input
                  type="checkbox"
                  checked={options.enableSegmentationClip}
                  onChange={(e) =>
                    setOptions((o) => ({ ...o, enableSegmentationClip: e.target.checked }))
                  }
                  className="accent-[#111111]"
                />
                Person Mask Clipping
              </label>
            </div>
          )}

          {/* Active Layers Strip */}
          {activeLayersList.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#E8E6E2] bg-white px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">
                  <Layers className="h-3.5 w-3.5" /> Wearing:
                </span>
                {activeLayersList.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectGarment(item)}
                    className="inline-flex items-center gap-1.5 border border-[#111111] px-2.5 py-1 text-[11px] text-[#111111] hover:bg-[#F8F7F4]"
                  >
                    {item.name} ×
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSelectedBySlot({})}
                className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/70 underline hover:text-[#111111]"
              >
                Clear All
              </button>
            </div>
          )}
        </div>

        {/* Garment & Outfit Selection Panel (Responsive Mobile Bottom / Desktop Right) */}
        <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border border-[#E8E6E2] bg-white p-4 sm:p-5 flex flex-col gap-4 max-h-[75vh] overflow-y-auto">
          {outfits.length > 0 && (
            <div className="space-y-2 border-b border-[#E8E6E2] pb-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#252525]/60">
                Load Saved Outfit
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {outfits.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => loadSavedOutfit(o)}
                    className="shrink-0 border border-[#E8E6E2] bg-[#F8F7F4] px-3 py-1.5 text-xs text-[#111111] hover:border-[#111111]"
                  >
                    {o.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Category Tabs */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 border-b border-[#E8E6E2]">
            {SLOT_LABELS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 px-3 py-2 text-[10px] uppercase tracking-[0.18em] transition-colors ${
                  activeTab === tab.key
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F8F7F4] text-[#252525] hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Garment Grid */}
          <div className="grid grid-cols-2 gap-3">
            {filteredClothes.map((item) => {
              const isSelected = selectedBySlot[activeTab]?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectGarment(item)}
                  className={`group text-left border transition-all p-2 ${
                    isSelected
                      ? 'border-[#111111] bg-[#F8F7F4]'
                      : 'border-[#E8E6E2] bg-white hover:border-[#111111]'
                  }`}
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F8F7F4] mb-2">
                    <SecureImage
                      src={item.primary_image?.url}
                      alt={item.name}
                      className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                    />
                    {isSelected && (
                      <span className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center bg-[#111111] text-white">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs font-medium text-[#111111]">{item.name}</p>
                  <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[#252525]/60">
                    {item.brand || item.color}
                  </p>
                </button>
              );
            })}

            {filteredClothes.length === 0 && (
              <div className="col-span-2 py-8 text-center text-xs text-[#252525]/60">
                No garments in this category yet.{' '}
                <Link to="/wardrobe" className="underline text-[#111111]">
                  Add from camera or gallery
                </Link>
              </div>
            )}
          </div>

          <div className="mt-auto pt-3 border-t border-[#E8E6E2] flex items-center justify-between text-[11px] text-[#252525]/70">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              Real-time browser tracking
            </span>
            <Link to="/photo-tryon" className="underline text-[#111111]">
              Try Photo Mode →
            </Link>
          </div>
        </aside>
      </div>

      {/* Snapshot Review Modal */}
      {capturedDataUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl border border-[#E8E6E2] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl text-[#111111]">Captured Fitting</h3>
              <button
                type="button"
                onClick={() => setCapturedDataUrl(null)}
                className="text-xs uppercase tracking-[0.18em] text-[#252525]/70 hover:text-[#111111]"
              >
                Close
              </button>
            </div>
            <img
              src={resolveBackendUrl(capturedDataUrl)}
              alt="Captured virtual try-on"
              className="max-h-[55vh] w-full object-contain bg-[#F8F7F4]"
            />

            {user ? (
              <div className="space-y-3">
                <input
                  type="text"
                  value={lookTitle}
                  onChange={(e) => setLookTitle(e.target.value)}
                  placeholder="Name this look"
                  className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                />
                {saveMessage && (
                  <p className="text-xs text-[#111111]">{saveMessage}</p>
                )}
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void saveLookToGallery()}
                    disabled={savingLook}
                    className="inline-flex items-center gap-2 bg-[#111111] px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-white hover:bg-[#252525]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingLook ? 'Saving…' : 'Save to My Looks'}
                  </button>
                  <a
                    href={capturedDataUrl}
                    download={`${lookTitle.toLowerCase().replace(/\s+/g, '-')}.png`}
                    className="inline-flex items-center gap-2 border border-[#111111] px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-[#111111]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PNG
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <a
                  href={capturedDataUrl}
                  download="myfit-ar-look.png"
                  className="inline-flex items-center gap-2 bg-[#111111] px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PNG
                </a>
                <Link to="/login" className="text-xs underline text-[#111111]">
                  Sign in to save to My Looks
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
