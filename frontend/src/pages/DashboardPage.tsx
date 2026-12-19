import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Heart, Layers, Shirt, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SecureImage } from '../components/SecureImage';
import type { BillingSummary, Outfit, SavedLook, User } from '../types';

interface DashboardResponse {
  user: User;
  billing: BillingSummary;
  stats: {
    total_clothes: number;
    saved_outfits: number;
    favorite_items: number;
    saved_looks: number;
  };
  recent_looks: SavedLook[];
  recent_outfits: Outfit[];
}

export const DashboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [heightCm, setHeightCm] = useState(user?.height_cm ? String(user.height_cm) : '');
  const [preferredCamera, setPreferredCamera] = useState<'user' | 'environment'>(
    user?.preferred_camera || 'user'
  );
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<DashboardResponse>('/api/dashboard')
      .then((res) => {
        setData(res);
        setName(res.user.name);
        setBio(res.user.bio || '');
        setHeightCm(res.user.height_cm ? String(res.user.height_cm) : '');
        setPreferredCamera(res.user.preferred_camera);
      })
      .catch(() => {});
  }, []);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          bio: bio || null,
          height_cm: heightCm ? parseInt(heightCm, 10) : null,
          preferred_camera: preferredCamera,
        }),
      });
      await refreshUser();
      setProfileMsg('Profile preferences updated.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8 space-y-12 atelier-fade-in">
      {/* Atelier Greeting */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E8E6E2] pb-8">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
            Personal Fashion Atelier
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#111111]">
            Bonjour, {user?.name}
          </h1>
          <p className="text-sm text-[#252525]/75">
            {data?.billing.plan.name || 'Atelier Free'} ·{' '}
            {data?.billing.subscription?.status === 'active'
              ? 'Active Premium Membership'
              : 'Standard Membership'}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            to="/mirror"
            className="inline-flex items-center gap-2 bg-[#111111] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#252525]"
          >
            <Camera className="h-4 w-4" />
            Open Virtual Mirror
          </Link>
          <Link
            to="/wardrobe"
            className="inline-flex items-center gap-2 border border-[#111111] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#F8F7F4]"
          >
            Add Clothing
          </Link>
        </div>
      </div>

      {/* Minimalist Stats */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/wardrobe" className="border border-[#E8E6E2] bg-[#F8F7F4] p-6 space-y-2 hover:border-[#111111] transition-colors">
          <div className="flex items-center justify-between text-[#252525]/65">
            <span className="text-[10px] uppercase tracking-[0.2em]">Wardrobe Pieces</span>
            <Shirt className="h-4 w-4" />
          </div>
          <p className="font-editorial text-4xl text-[#111111]">{data?.stats.total_clothes ?? 0}</p>
        </Link>

        <Link to="/outfits" className="border border-[#E8E6E2] bg-[#F8F7F4] p-6 space-y-2 hover:border-[#111111] transition-colors">
          <div className="flex items-center justify-between text-[#252525]/65">
            <span className="text-[10px] uppercase tracking-[0.2em]">Saved Outfits</span>
            <Layers className="h-4 w-4" />
          </div>
          <p className="font-editorial text-4xl text-[#111111]">{data?.stats.saved_outfits ?? 0}</p>
        </Link>

        <Link to="/wardrobe" className="border border-[#E8E6E2] bg-[#F8F7F4] p-6 space-y-2 hover:border-[#111111] transition-colors">
          <div className="flex items-center justify-between text-[#252525]/65">
            <span className="text-[10px] uppercase tracking-[0.2em]">Favorite Items</span>
            <Heart className="h-4 w-4" />
          </div>
          <p className="font-editorial text-4xl text-[#111111]">{data?.stats.favorite_items ?? 0}</p>
        </Link>

        <Link to="/premium" className="border border-[#E8E6E2] bg-[#F8F7F4] p-6 space-y-2 hover:border-[#111111] transition-colors">
          <div className="flex items-center justify-between text-[#252525]/65">
            <span className="text-[10px] uppercase tracking-[0.2em]">Membership</span>
            <Sparkles className="h-4 w-4" />
          </div>
          <p className="font-editorial text-3xl text-[#111111]">
            {data?.billing.plan.code === 'premium' ? 'Premium' : 'Free Plan'}
          </p>
        </Link>
      </div>

      {/* Recent Looks + Profile Settings */}
      <div className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-3xl text-[#111111]">Recently Saved Looks</h2>
            <Link to="/looks" className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.18em] underline">
              All Looks <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data && data.recent_looks.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {data.recent_looks.map((look) => (
                <Link key={look.id} to="/looks" className="border border-[#E8E6E2] bg-white p-3 hover:border-[#111111]">
                  <div className="aspect-[4/5] bg-[#F8F7F4] mb-3 overflow-hidden">
                    <SecureImage src={look.image_url} alt={look.title} className="h-full w-full object-cover" />
                  </div>
                  <p className="text-sm font-medium text-[#111111] truncate">{look.title}</p>
                  <p className="text-[10px] uppercase tracking-[0.16em] text-[#252525]/60">
                    {look.source_type.replace('_', ' ')}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-8 text-center space-y-3">
              <p className="text-sm text-[#252525]/75">
                Capture your first virtual look in the Live Virtual Mirror to display it here.
              </p>
              <Link to="/mirror" className="inline-block bg-[#111111] px-5 py-2.5 text-[11px] uppercase tracking-[0.18em] text-white">
                Try Virtual Mirror
              </Link>
            </div>
          )}
        </div>

        {/* Profile Management */}
        <div className="lg:col-span-5 border border-[#E8E6E2] bg-white p-6 sm:p-8 space-y-5 h-fit">
          <h2 className="font-editorial text-2xl text-[#111111]">Atelier Profile</h2>
          {profileMsg && (
            <p className="border border-[#111111] bg-[#F8F7F4] px-3 py-2 text-xs text-[#111111]">
              {profileMsg}
            </p>
          )}
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-[0.18em] text-[#252525]">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-[0.18em] text-[#252525]">Height (cm)</label>
                <input
                  type="number"
                  min={100}
                  max={250}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] uppercase tracking-[0.18em] text-[#252525]">Default Camera</label>
                <select
                  value={preferredCamera}
                  onChange={(e) => setPreferredCamera(e.target.value as 'user' | 'environment')}
                  className="w-full border border-[#E8E6E2] px-3 py-2 text-sm bg-white focus:border-[#111111] focus:outline-none"
                >
                  <option value="user">Front Mirror</option>
                  <option value="environment">Rear Store Cam</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-[0.18em] text-[#252525]">Style Notes</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full border border-[#E8E6E2] px-3 py-2 text-sm focus:border-[#111111] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#111111] py-3 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#252525]"
            >
              Save Profile
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
