# MYFIT AR — Computer Vision & Virtual Try-On Architecture

## 1. Live Virtual Mirror (Browser-Side Real-Time Pipeline)

The Live Virtual Mirror runs completely client-side in the browser using `@mediapipe/tasks-vision` (`PoseLandmarker` with local WASM runtime in `/mediapipe/wasm` and `outputSegmentationMasks: true`), keeping camera frames private on the user's device.

### Key Techniques Implemented
- **Explicit Camera Consent & Privacy**: Camera stream (`navigator.mediaDevices.getUserMedia`) starts only after explicit user interaction, displays a live `CAMERA ACTIVE · LOCAL` indicator, supports front/rear switching, and keeps streaming uninterrupted when switching garments.
- **Velocity-Adaptive Temporal Smoothing (`PoseLandmarkSmoother`)**: Exponential Moving Average over all 33 MediaPipe landmarks with adaptive alpha (`0.24..0.68`) to eliminate static jitter while tracking fast turns.
- **Category-Specific Fitting (`garmentRenderer.ts`)**:
  - `top` & `outerwear`: anchored to shoulder & hip landmarks, scaled by shoulder width & torso length, rotated by shoulder angle.
  - `bottom`: anchored to hip, knee, and ankle landmarks (trousers/jeans vs skirts).
  - `dress`: full-body torso-to-knee deformation.
  - `footwear`: anchored to ankle landmarks.
  - `bag`: anchored near active wrist/hip.
  - `accessory`: anchored to outer eye landmarks.
- **Perspective Strip Mesh Warping**: Garments are sliced into horizontal perspective strips tapering from `topWidth` (shoulders/hips) to `bottomWidth` (waist/hem) rather than rigid rectangular scaling.
- **Person Segmentation & Depth Occlusion**:
  - Uses MediaPipe's per-frame person segmentation mask (`destination-in` compositing) to keep garments aligned to the foreground person silhouette.
  - Uses `z`-depth comparisons between elbows/wrists and torso `z` to composite foreground arms/hands back over torso garments when arms cross in front of the body.
- **Scene Lighting Adaptation & Adaptive Inference**: Samples scene luminance to harmonize garment brightness and adaptively throttles pose inference cooldown if device frame inference exceeds 42ms.

---

## 2. Photo Virtual Try-On Model Evaluation

MediaPipe Pose Landmarker provides fast real-time geometry & segmentation, **not** diffusion-based photorealistic clothing replacement.

| Candidate Model | License | Commercial Use | Minimum Hardware | Notes |
|---|---|---|---|---|
| **IDM-VTON** | CC BY-NC-SA 4.0 | **Not permitted** (NonCommercial) | NVIDIA CUDA GPU (16–24 GB VRAM native; ~8 GB quantized) | High texture fidelity, non-commercial license only. |
| **CatVTON** | CC BY-NC-SA 4.0 | **Not permitted** (NonCommercial) | NVIDIA CUDA GPU (< 8 GB VRAM `bf16`) | Efficient ~899M param architecture, non-commercial license only. |
| **FASHN VTON v1.5** | Apache-2.0 | **Permitted** | NVIDIA CUDA GPU | Recommended permissive commercial candidate for dedicated GPU worker. |

### Honest Fallback Behavior
`VirtualTryOnService` in Laravel only runs Photo Virtual Try-On when `VTON_PROVIDER=external_http` and `VTON_ENDPOINT_URL` are configured. When unconfigured, `POST /api/tryon/photo` returns HTTP `503` (`VTON_PROVIDER_UNCONFIGURED`) without consuming credits and never fakes a result or returns an unchanged portrait.
