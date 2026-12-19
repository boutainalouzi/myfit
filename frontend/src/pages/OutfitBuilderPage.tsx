import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Camera, Check, Copy, Layers, Plus, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SecureImage } from '../components/SecureImage';
import type { Clothing, GarmentGroup, Outfit } from '../types';

const OUTFIT_SLOTS: Array<{ slot: GarmentGroup; label: string }> = [
  { slot: 'top', label: 'Top / Tricot / Shirt' },
  { slot: 'outerwear', label: 'Jacket / Coat' },
  { slot: 'bottom', label: 'Trousers / Jeans / Skirt' },
  { slot: 'dress', label: 'Dress' },
  { slot: 'footwear', label: 'Shoes / Sneakers / Boots' },
  { slot: 'bag', label: 'Bag' },
  { slot: 'accessory', label: 'Accessories' },
];

export const OutfitBuilderPage: React.FC = () => {
  const { billing, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [editingOutfitId, setEditingOutfitId] = useState<number | null>(null);
  const [outfitName, setOutfitName] = useState('');
  const [occasion, setOccasion] = useState('');
  const [selectedBySlot, setSelectedBySlot] = useState<Partial<Record<GarmentGroup, Clothing>>>({});
  const [activeSlot, setActiveSlot] = useState<GarmentGroup>('top');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    const [clothesRes, outfitsRes] = await Promise.all([
      apiFetch<{ items: Clothing[] }>('/api/clothes?include_catalog=1'),
      apiFetch<{ outfits: Outfit[] }>('/api/outfits'),
    ]);
    setClothes(clothesRes.items);
    setOutfits(outfitsRes.outfits);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const maxAllowed = billing?.plan.max_items_per_outfit ?? 2;
  const selectedCount = Object.values(selectedBySlot).filter(Boolean).length;

  const toggleSlotItem = (slot: GarmentGroup, item: Clothing) => {
    setError(null);
    setSelectedBySlot((prev) => {
      if (prev[slot]?.id === item.id) {
        const clone = { ...prev };
        delete clone[slot];
        return clone;
      }
      return { ...prev, [slot]: item };
    });
  };

  const saveOutfit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const entries = Object.entries(selectedBySlot) as Array<[GarmentGroup, Clothing | undefined]>;
    const items = entries
      .filter(([, c]) => Boolean(c))
      .map(([slot, c]) => ({
        slot,
        clothing_id: c!.id,
      }));

    if (items.length === 0) {
      setError('Select at least one garment to build an outfit.');
      return;
    }

    setSaving(true);
    try {
      if (editingOutfitId) {
        await apiFetch(`/api/outfits/${editingOutfitId}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: outfitName || 'Untitled Outfit',
            occasion: occasion || null,
            items,
          }),
        });
      } else {
        await apiFetch('/api/outfits', {
          method: 'POST',
          body: JSON.stringify({
            name: outfitName || 'Editorial Silhouette',
            occasion: occasion || null,
            items,
          }),
        });
      }

      setEditingOutfitId(null);
      setOutfitName('');
      setOccasion('');
      setSelectedBySlot({});
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save outfit.');
    } finally {
      setSaving(false);
    }
  };

  const loadForEdit = (outfit: Outfit) => {
    setEditingOutfitId(outfit.id);
    setOutfitName(outfit.name);
    setOccasion(outfit.occasion || '');
    const map: Partial<Record<GarmentGroup, Clothing>> = {};
    outfit.items.forEach((it) => {
      if (it.clothing) map[it.slot] = it.clothing;
    });
    setSelectedBySlot(map);
    setError(null);
  };

  const duplicateOutfit = async (id: number) => {
    try {
      await apiFetch(`/api/outfits/${id}/duplicate`, { method: 'POST' });
      await Promise.all([loadAll(), refreshUser()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to duplicate outfit.');
    }
  };

  const deleteOutfit = async (id: number) => {
    await apiFetch(`/api/outfits/${id}`, { method: 'DELETE' });
    await Promise.all([loadAll(), refreshUser()]);
  };

  const slotClothes = clothes.filter((c) => (c.category?.garment_group || 'top') === activeSlot);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 space-y-10 atelier-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E8E6E2] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
            Silhouette Architecture
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#111111]">Outfit Builder</h1>
          <p className="mt-1 text-xs text-[#252525]/70">
            {billing?.plan.allows_multi_item_outfits
              ? `Premium unlocked: combine up to ${maxAllowed} layered pieces per outfit.`
              : 'Free Plan allows up to 2 pieces per outfit. Upgrade to Premium ($0.99/mo) for full multi-item outfits.'}
          </p>
        </div>

        {!billing?.plan.allows_multi_item_outfits && (
          <Link
            to="/premium"
            className="border border-[#111111] px-5 py-2.5 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
          >
            Unlock Full Multi-Item Builder
          </Link>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Layered Outfit Canvas & Form */}
        <form onSubmit={saveOutfit} className="lg:col-span-5 border border-[#E8E6E2] bg-[#F8F7F4] p-6 space-y-5 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl text-[#111111]">
              {editingOutfitId ? 'Update Outfit' : 'Compose Outfit'}
            </h2>
            <span className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/70">
              {selectedCount} / {maxAllowed} items
            </span>
          </div>

          <div className="space-y-3">
            <input
              type="text"
              required
              placeholder="Outfit Name (e.g. Evening Gallery Look)"
              value={outfitName}
              onChange={(e) => setOutfitName(e.target.value)}
              className="w-full border border-[#E8E6E2] bg-white px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
            <input
              type="text"
              placeholder="Occasion (e.g. Formal, Travel, Studio)"
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              className="w-full border border-[#E8E6E2] bg-white px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          {/* Layered Preview */}
          <div className="border border-[#E8E6E2] bg-white p-4 space-y-2.5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#252525]/60 flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" /> Selected Ensemble
            </p>
            {OUTFIT_SLOTS.map(({ slot, label }) => {
              const item = selectedBySlot[slot];
              return (
                <div
                  key={slot}
                  onClick={() => setActiveSlot(slot)}
                  className={`flex items-center justify-between border p-2 cursor-pointer transition ${
                    activeSlot === slot ? 'border-[#111111] bg-[#F8F7F4]' : 'border-[#E8E6E2]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 bg-[#F8F7F4] shrink-0 overflow-hidden">
                      {item?.primary_image?.url && (
                        <SecureImage
                          src={item.primary_image.url}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.16em] text-[#252525]/60">
                        {label}
                      </p>
                      <p className="text-xs font-medium text-[#111111] truncate">
                        {item ? item.name : 'Select piece…'}
                      </p>
                    </div>
                  </div>
                  {item && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSlotItem(slot, item);
                      }}
                      className="text-xs px-2 text-[#252525]/60 hover:text-[#111111]"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <div className="border border-red-300 bg-red-50 p-3 text-xs text-red-900">
              {error}{' '}
              {error.toLowerCase().includes('upgrade') && (
                <Link to="/premium" className="underline font-semibold ml-1">
                  Upgrade Now
                </Link>
              )}
            </div>
          )}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-[#111111] py-3 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#252525]"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : editingOutfitId ? 'Save Changes' : 'Save Outfit'}
            </button>
            {editingOutfitId && (
              <button
                type="button"
                onClick={() => {
                  setEditingOutfitId(null);
                  setOutfitName('');
                  setOccasion('');
                  setSelectedBySlot({});
                }}
                className="border border-[#111111] px-4 py-3 text-[11px] uppercase tracking-[0.18em]"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Right: Garment Picker for Active Slot */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[#E8E6E2]">
            {OUTFIT_SLOTS.map((s) => (
              <button
                key={s.slot}
                type="button"
                onClick={() => setActiveSlot(s.slot)}
                className={`shrink-0 px-3.5 py-2 text-[10px] uppercase tracking-[0.18em] ${
                  activeSlot === s.slot
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F8F7F4] text-[#252525] hover:text-[#111111]'
                }`}
              >
                {s.slot}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {slotClothes.map((item) => {
              const selected = selectedBySlot[activeSlot]?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleSlotItem(activeSlot, item)}
                  className={`relative border p-3 text-left transition ${
                    selected ? 'border-[#111111] bg-[#F8F7F4]' : 'border-[#E8E6E2] bg-white hover:border-[#111111]'
                  }`}
                >
                  <div className="aspect-[4/5] bg-[#F8F7F4] mb-2">
                    <SecureImage
                      src={item.primary_image?.url}
                      alt={item.name}
                      className="h-full w-full object-contain p-2"
                    />
                  </div>
                  <p className="text-xs font-medium text-[#111111] truncate">{item.name}</p>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#252525]/60 truncate">
                    {item.color}
                  </p>
                  {selected && (
                    <span className="absolute right-2 top-2 inline-flex h-5 w-5 items-center justify-center bg-[#111111] text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Saved Outfits List */}
      <div className="border-t border-[#E8E6E2] pt-10 space-y-6">
        <h2 className="font-editorial text-3xl text-[#111111]">Saved Outfits</h2>
        {outfits.length === 0 ? (
          <p className="text-sm text-[#252525]/70">No outfits saved yet.</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {outfits.map((outfit) => (
              <div key={outfit.id} className="border border-[#E8E6E2] bg-white p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-2xl text-[#111111]">{outfit.name}</h3>
                      {outfit.occasion && (
                        <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">
                          {outfit.occasion}
                        </p>
                      )}
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.16em] border border-[#E8E6E2] px-2 py-0.5">
                      {outfit.items.length} pcs
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    {outfit.items.map((it) => (
                      <div key={it.id} className="aspect-square bg-[#F8F7F4] border border-[#E8E6E2] p-1">
                        <SecureImage
                          src={it.clothing?.primary_image?.url}
                          alt={it.clothing?.name || 'Garment'}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E8E6E2]">
                  <button
                    type="button"
                    onClick={() => navigate(`/mirror?outfitId=${outfit.id}`)}
                    className="inline-flex items-center gap-1.5 bg-[#111111] px-3.5 py-2 text-[10px] uppercase tracking-[0.18em] text-white"
                  >
                    <Camera className="h-3 w-3" /> Try in Mirror
                  </button>
                  <div className="flex items-center gap-3 text-xs text-[#252525]">
                    <button type="button" onClick={() => loadForEdit(outfit)} className="underline">
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateOutfit(outfit.id)}
                      title="Duplicate outfit"
                      className="hover:text-[#111111]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteOutfit(outfit.id)}
                      title="Delete outfit"
                      className="hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
