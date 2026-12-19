import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eraser,
  Heart,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SecureImage } from '../components/SecureImage';
import type { Category, Clothing } from '../types';

export const WardrobePage: React.FC = () => {
  const { billing, refreshUser } = useAuth();
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterColor, setFilterColor] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  // Add/Edit modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Clothing | null>(null);
  const [formName, setFormName] = useState('');
  const [formCatId, setFormCatId] = useState<number>(0);
  const [formColor, setFormColor] = useState('Black');
  const [formColorHex, setFormColorHex] = useState('#111111');
  const [formBrand, setFormBrand] = useState('');
  const [formSize, setFormSize] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Garment Image Editor (Crop, Rotate, Auto BG Remove, Manual Brush)
  const [sourceImage, setSourceImage] = useState<HTMLImageElement | null>(null);
  const [rotationDeg, setRotationDeg] = useState(0);
  const [cropTrimPct, setCropTrimPct] = useState(0);
  const [bgTolerance, setBgTolerance] = useState(34);
  const [eraserMode, setEraserMode] = useState(false);
  const [brushRadius, setBrushRadius] = useState(18);
  const [captureCamOpen, setCaptureCamOpen] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);

  const editorCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const paintingRef = useRef(false);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (filterCat) params.set('category_id', filterCat);
    if (filterColor) params.set('color', filterColor);
    if (favoritesOnly) params.set('favorites_only', '1');

    const [catRes, clothesRes] = await Promise.all([
      apiFetch<{ categories: Category[] }>('/api/categories'),
      apiFetch<{ items: Clothing[] }>(`/api/clothes?${params.toString()}`),
    ]);
    setCategories(catRes.categories);
    setClothes(clothesRes.items);
    if (formCatId === 0 && catRes.categories.length > 0) {
      setFormCatId(catRes.categories[0].id);
    }
  }, [search, filterCat, filterColor, favoritesOnly, formCatId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const drawEditorFromSource = useCallback(
    (img: HTMLImageElement, rot: number, trimPct: number) => {
      const canvas = editorCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const maxDim = 640;
      const rad = (rot * Math.PI) / 180;
      const swap = rot % 180 !== 0;
      const rawW = swap ? img.height : img.width;
      const rawH = swap ? img.width : img.height;
      const scale = Math.min(1, maxDim / Math.max(rawW, rawH));

      const trim = Math.min(0.3, Math.max(0, trimPct / 100));
      const outW = Math.max(140, Math.round(rawW * scale * (1 - trim * 2)));
      const outH = Math.max(140, Math.round(rawH * scale * (1 - trim * 2)));

      canvas.width = outW;
      canvas.height = outH;
      ctx.clearRect(0, 0, outW, outH);
      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate(rad);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    },
    []
  );

  useEffect(() => {
    if (sourceImage) {
      drawEditorFromSource(sourceImage, rotationDeg, cropTrimPct);
    }
  }, [sourceImage, rotationDeg, cropTrimPct, drawEditorFromSource]);

  const stopCaptureCam = useCallback(() => {
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    setCaptureCamOpen(false);
  }, []);

  const openStoreCamera = async () => {
    setCamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1024 }, height: { ideal: 1280 } },
        audio: false,
      });
      camStreamRef.current = stream;
      setCaptureCamOpen(true);
      setTimeout(() => {
        if (camVideoRef.current) {
          camVideoRef.current.srcObject = stream;
          void camVideoRef.current.play();
        }
      }, 50);
    } catch (err) {
      setCamError(err instanceof Error ? err.message : 'Unable to access camera.');
    }
  };

  const snapFromStoreCamera = () => {
    const v = camVideoRef.current;
    if (!v || v.readyState < 2) return;
    const tmp = document.createElement('canvas');
    tmp.width = v.videoWidth;
    tmp.height = v.videoHeight;
    tmp.getContext('2d')?.drawImage(v, 0, 0);
    const img = new Image();
    img.onload = () => {
      setSourceImage(img);
      setRotationDeg(0);
      setCropTrimPct(0);
    };
    img.src = tmp.toDataURL('image/png');
    stopCaptureCam();
  };

  const handleGalleryFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setSourceImage(img);
        setRotationDeg(0);
        setCropTrimPct(0);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  /**
   * Automatic edge flood-fill background removal into PNG alpha transparency.
   * Preserves interior colors that match the backdrop unless connected to border pixels.
   */
  const autoRemoveBackground = () => {
    const canvas = editorCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: w, height: h } = canvas;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Average 4 corner samples as background reference
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    for (const c of corners) {
      bgR += d[c];
      bgG += d[c + 1];
      bgB += d[c + 2];
    }
    bgR /= 4;
    bgG /= 4;
    bgB /= 4;

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const pushIfBg = (x: number, y: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if (d[p + 3] === 0) {
        visited[idx] = 1;
        queue[tail++] = idx;
        return;
      }
      const dist = Math.hypot(d[p] - bgR, d[p + 1] - bgG, d[p + 2] - bgB);
      if (dist <= bgTolerance) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      pushIfBg(0, y);
      pushIfBg(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      const p = idx * 4;
      d[p + 3] = 0;

      if (x > 0) pushIfBg(x - 1, y);
      if (x < w - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < h - 1) pushIfBg(x, y + 1);
    }

    ctx.putImageData(imgData, 0, 0);
  };

  const eraseAtPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!eraserMode || !paintingRef.current || !editorCanvasRef.current) return;
    const canvas = editorCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, brushRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const openAdd = () => {
    setEditingItem(null);
    setFormName('');
    setFormColor('Black');
    setFormColorHex('#111111');
    setFormBrand('');
    setFormSize('');
    setFormError(null);
    setSourceImage(null);
    setRotationDeg(0);
    setCropTrimPct(0);
    setEraserMode(false);
    setShowAddModal(true);
  };

  const openEdit = (item: Clothing) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormCatId(item.category?.id || categories[0]?.id || 1);
    setFormColor(item.color);
    setFormColorHex(item.color_hex || '#111111');
    setFormBrand(item.brand || '');
    setFormSize(item.size || '');
    setFormError(null);
    setSourceImage(null);
    setShowAddModal(true);
  };

  const handleSaveGarment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      if (editingItem) {
        await apiFetch(`/api/clothes/${editingItem.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            category_id: formCatId,
            name: formName,
            color: formColor,
            color_hex: formColorHex,
            brand: formBrand || null,
            size: formSize || null,
          }),
        });
      } else {
        if (!editorCanvasRef.current || !sourceImage) {
          setFormError('Please capture or upload a garment photograph first.');
          setSaving(false);
          return;
        }
        const dataUrl = editorCanvasRef.current.toDataURL('image/png');
        await apiFetch('/api/clothes', {
          method: 'POST',
          body: JSON.stringify({
            category_id: formCatId,
            name: formName,
            color: formColor,
            color_hex: formColorHex,
            brand: formBrand || null,
            size: formSize || null,
            image_data_url: dataUrl,
          }),
        });
      }

      stopCaptureCam();
      setShowAddModal(false);
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save garment.');
    } finally {
      setSaving(false);
    }
  };

  const toggleFavorite = async (id: number) => {
    await apiFetch(`/api/favorites/${id}/toggle`, { method: 'POST' });
    await loadData();
  };

  const deleteGarment = async (id: number) => {
    await apiFetch(`/api/clothes/${id}`, { method: 'DELETE' });
    await Promise.all([loadData(), refreshUser()]);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 space-y-8 atelier-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8E6E2] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
            Personal Digital Wardrobe
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#111111]">My Wardrobe</h1>
          {billing && (
            <p className="mt-1 text-xs text-[#252525]/70">
              {billing.usage.wardrobe.used} of {billing.usage.wardrobe.limit} personal pieces stored
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 bg-[#111111] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#252525]"
        >
          <Plus className="h-4 w-4" />
          Add Clothing
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-3 text-[#252525]/45" />
          <input
            type="text"
            placeholder="Search garment, brand…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full border border-[#E8E6E2] pl-9 pr-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
          />
        </div>

        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="border border-[#E8E6E2] px-3 py-2 text-sm bg-white focus:border-[#111111] focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="text"
          placeholder="Filter by color…"
          value={filterColor}
          onChange={(e) => setFilterColor(e.target.value)}
          className="border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
        />

        <button
          type="button"
          onClick={() => setFavoritesOnly((v) => !v)}
          className={`inline-flex items-center justify-center gap-2 border px-4 py-2 text-xs uppercase tracking-[0.18em] ${
            favoritesOnly
              ? 'border-[#111111] bg-[#111111] text-white'
              : 'border-[#E8E6E2] bg-white text-[#111111]'
          }`}
        >
          <Heart className="h-3.5 w-3.5" />
          Favorites Only
        </button>
      </div>

      {/* Wardrobe Grid */}
      {clothes.length === 0 ? (
        <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-12 text-center space-y-4">
          <p className="font-editorial text-3xl text-[#111111]">Your Digital Rack Awaits</p>
          <p className="max-w-md mx-auto text-sm text-[#252525]/75">
            Capture garments in boutiques with your camera or upload photos from your gallery,
            remove backgrounds into clean transparent PNGs, and try them on instantly.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="bg-[#111111] px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-white"
          >
            Upload First Garment
          </button>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {clothes.map((item) => (
            <div key={item.id} className="group border border-[#E8E6E2] bg-white p-4 flex flex-col">
              <div className="relative aspect-[4/5] bg-[#F8F7F4] mb-4 overflow-hidden">
                <SecureImage
                  src={item.primary_image?.url}
                  alt={item.name}
                  className="h-full w-full object-contain p-4"
                />
                <button
                  type="button"
                  onClick={() => void toggleFavorite(item.id)}
                  className="absolute right-2 top-2 bg-white/90 p-1.5 border border-[#E8E6E2]"
                  title="Toggle favorite"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      item.is_favorited ? 'fill-[#111111] text-[#111111]' : 'text-[#252525]/60'
                    }`}
                  />
                </button>
              </div>
              <div className="space-y-1 flex-1">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">
                  {item.category?.name} · {item.color}
                </p>
                <h3 className="font-editorial text-xl text-[#111111] truncate">{item.name}</h3>
                {(item.brand || item.size) && (
                  <p className="text-xs text-[#252525]/70">
                    {[item.brand, item.size ? `Size ${item.size}` : null].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <div className="mt-4 pt-3 border-t border-[#E8E6E2] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.16em] text-[#252525] hover:text-[#111111]"
                >
                  <Pencil className="h-3 w-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void deleteGarment(item.id)}
                  className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.16em] text-[#252525]/65 hover:text-red-700"
                >
                  <Trash2 className="h-3 w-3" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Garment Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto">
          <div className="w-full max-w-4xl border border-[#E8E6E2] bg-white p-6 sm:p-8 my-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#E8E6E2] pb-4">
              <h2 className="font-editorial text-3xl text-[#111111]">
                {editingItem ? 'Edit Garment' : 'Add Garment to Wardrobe'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  stopCaptureCam();
                  setShowAddModal(false);
                }}
                className="p-1 text-[#252525] hover:text-[#111111]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveGarment} className="grid gap-8 lg:grid-cols-12">
              {!editingItem && (
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-2 border border-[#111111] px-4 py-2 text-[11px] uppercase tracking-[0.18em] cursor-pointer hover:bg-[#F8F7F4]">
                      <Upload className="h-3.5 w-3.5" />
                      Upload Gallery Photo
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleGalleryFile}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void openStoreCamera()}
                      className="inline-flex items-center gap-2 bg-[#111111] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-white"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Capture With Camera
                    </button>
                  </div>

                  {camError && <p className="text-xs text-red-700">{camError}</p>}

                  {captureCamOpen ? (
                    <div className="space-y-3 border border-[#E8E6E2] p-3 bg-[#111111]">
                      <video ref={camVideoRef} playsInline muted className="w-full max-h-80 object-contain" />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={snapFromStoreCamera}
                          className="bg-white px-4 py-2 text-xs uppercase tracking-[0.18em] text-[#111111]"
                        >
                          Snap Photo
                        </button>
                        <button
                          type="button"
                          onClick={stopCaptureCam}
                          className="border border-white/40 px-4 py-2 text-xs uppercase tracking-[0.18em] text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="relative min-h-[280px] flex items-center justify-center border border-[#E8E6E2]"
                      style={{
                        backgroundImage:
                          'linear-gradient(45deg, #F4F3EF 25%, transparent 25%), linear-gradient(-45deg, #F4F3EF 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F4F3EF 75%), linear-gradient(-45deg, transparent 75%, #F4F3EF 75%)',
                        backgroundSize: '20px 20px',
                        backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                      }}
                    >
                      <canvas
                        ref={editorCanvasRef}
                        onPointerDown={(e) => {
                          paintingRef.current = true;
                          eraseAtPointer(e);
                        }}
                        onPointerMove={eraseAtPointer}
                        onPointerUp={() => {
                          paintingRef.current = false;
                        }}
                        onPointerLeave={() => {
                          paintingRef.current = false;
                        }}
                        className={`max-h-[340px] max-w-full ${
                          eraserMode ? 'cursor-crosshair' : ''
                        }`}
                      />
                      {!sourceImage && (
                        <p className="absolute text-xs uppercase tracking-[0.18em] text-[#252525]/55">
                          Select a garment photo to crop, rotate & remove background
                        </p>
                      )}
                    </div>
                  )}

                  {sourceImage && (
                    <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-3 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRotationDeg((d) => (d + 90) % 360)}
                          className="inline-flex items-center gap-1.5 border border-[#E8E6E2] bg-white px-3 py-1.5 text-[11px] uppercase tracking-[0.14em]"
                        >
                          <RotateCw className="h-3.5 w-3.5" /> Rotate 90°
                        </button>
                        <button
                          type="button"
                          onClick={autoRemoveBackground}
                          className="inline-flex items-center gap-1.5 bg-[#111111] px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] text-white"
                        >
                          <Wand2 className="h-3.5 w-3.5" /> Auto Remove Background
                        </button>
                        <button
                          type="button"
                          onClick={() => setEraserMode((v) => !v)}
                          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] ${
                            eraserMode ? 'border-[#111111] bg-[#111111] text-white' : 'border-[#E8E6E2] bg-white'
                          }`}
                        >
                          <Eraser className="h-3.5 w-3.5" /> Manual Eraser
                        </button>
                        <button
                          type="button"
                          onClick={() => drawEditorFromSource(sourceImage, rotationDeg, cropTrimPct)}
                          className="text-[11px] underline text-[#252525] ml-auto"
                        >
                          Reset Edits
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-3 text-[10px] uppercase tracking-[0.15em] text-[#252525]">
                        <label>
                          Crop Margin ({cropTrimPct}%)
                          <input
                            type="range"
                            min={0}
                            max={25}
                            value={cropTrimPct}
                            onChange={(e) => setCropTrimPct(parseInt(e.target.value, 10))}
                            className="w-full accent-[#111111]"
                          />
                        </label>
                        <label>
                          BG Tolerance ({bgTolerance})
                          <input
                            type="range"
                            min={12}
                            max={85}
                            value={bgTolerance}
                            onChange={(e) => setBgTolerance(parseInt(e.target.value, 10))}
                            className="w-full accent-[#111111]"
                          />
                        </label>
                        <label>
                          Eraser Size ({brushRadius}px)
                          <input
                            type="range"
                            min={6}
                            max={48}
                            value={brushRadius}
                            onChange={(e) => setBrushRadius(parseInt(e.target.value, 10))}
                            className="w-full accent-[#111111]"
                          />
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Metadata Form */}
              <div className={`${editingItem ? 'lg:col-span-12' : 'lg:col-span-5'} space-y-4`}>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-[0.18em]">Category</label>
                  <select
                    required
                    value={formCatId}
                    onChange={(e) => setFormCatId(parseInt(e.target.value, 10))}
                    className="w-full border border-[#E8E6E2] px-3 py-2 text-sm bg-white focus:border-[#111111] focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-[0.18em]">Garment Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tailored Obsidian Blazer"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2 space-y-1">
                    <label className="text-[10px] uppercase tracking-[0.18em]">Color</label>
                    <input
                      type="text"
                      required
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-[0.18em]">Swatch</label>
                    <input
                      type="color"
                      value={formColorHex}
                      onChange={(e) => setFormColorHex(e.target.value)}
                      className="h-9.5 w-full border border-[#E8E6E2] p-0.5 bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-[0.18em]">Brand (Optional)</label>
                    <input
                      type="text"
                      value={formBrand}
                      onChange={(e) => setFormBrand(e.target.value)}
                      className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-[0.18em]">Size (Optional)</label>
                    <input
                      type="text"
                      value={formSize}
                      onChange={(e) => setFormSize(e.target.value)}
                      className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#111111] py-3.5 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#252525] disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : editingItem ? 'Update Garment' : 'Save to Personal Wardrobe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
