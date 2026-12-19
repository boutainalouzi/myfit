import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, Heart, Share2, Trash2 } from 'lucide-react';
import { apiFetch, fetchAuthorizedBlobUrl } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SecureImage } from '../components/SecureImage';
import type { SavedLook } from '../types';

export const MyLooksPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const [looks, setLooks] = useState<SavedLook[]>([]);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const loadLooks = useCallback(async () => {
    const res = await apiFetch<{ looks: SavedLook[] }>('/api/looks');
    setLooks(res.looks);
  }, []);

  useEffect(() => {
    void loadLooks();
  }, [loadLooks]);

  const toggleFavorite = async (look: SavedLook) => {
    await apiFetch(`/api/looks/${look.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_favorite: !look.is_favorite }),
    });
    await loadLooks();
  };

  const toggleShare = async (look: SavedLook) => {
    const res = await apiFetch<{ look: SavedLook }>(`/api/looks/${look.id}`, {
      method: 'PUT',
      body: JSON.stringify({ is_shared: !look.is_shared }),
    });
    if (res.look.share_url) {
      await navigator.clipboard?.writeText(res.look.share_url).catch(() => {});
      setCopiedId(look.id);
      setTimeout(() => setCopiedId(null), 2500);
    }
    await loadLooks();
  };

  const downloadLook = async (look: SavedLook) => {
    const blobUrl = await fetchAuthorizedBlobUrl(look.image_url);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${look.title.toLowerCase().replace(/\s+/g, '-')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  };

  const deleteLook = async (id: number) => {
    await apiFetch(`/api/looks/${id}`, { method: 'DELETE' });
    await Promise.all([loadLooks(), refreshUser()]);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 space-y-8 atelier-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E8E6E2] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
            Personal Lookbook
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#111111]">My Looks</h1>
        </div>
        <Link
          to="/mirror"
          className="bg-[#111111] px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-white"
        >
          Capture New Look
        </Link>
      </div>

      {looks.length === 0 ? (
        <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-12 text-center space-y-4">
          <p className="font-editorial text-3xl text-[#111111]">No Saved Looks Yet</p>
          <p className="text-sm text-[#252525]/75">
            Capture a reflection in the Live Virtual Mirror or save a Photo Try-On result.
          </p>
          <Link
            to="/mirror"
            className="inline-block bg-[#111111] px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-white"
          >
            Open Virtual Mirror
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {looks.map((look) => (
            <div key={look.id} className="border border-[#E8E6E2] bg-white p-4 flex flex-col space-y-3">
              <div className="relative aspect-[4/5] bg-[#F8F7F4] overflow-hidden">
                <SecureImage
                  src={look.image_url}
                  alt={look.title}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => void toggleFavorite(look)}
                  className="absolute right-2 top-2 bg-white/90 p-1.5 border border-[#E8E6E2]"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      look.is_favorite ? 'fill-[#111111] text-[#111111]' : 'text-[#252525]/60'
                    }`}
                  />
                </button>
              </div>

              <div>
                <h2 className="font-editorial text-2xl text-[#111111] truncate">{look.title}</h2>
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#252525]/60">
                  {look.source_type.replace('_', ' ')} ·{' '}
                  {look.created_at ? new Date(look.created_at).toLocaleDateString() : ''}
                </p>
              </div>

              {look.is_shared && look.share_url && (
                <p className="truncate bg-[#F8F7F4] px-2.5 py-1.5 text-[11px] text-[#252525]">
                  Shared: {look.share_url}
                </p>
              )}

              <div className="mt-auto pt-3 border-t border-[#E8E6E2] flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => void downloadLook(look)}
                  className="inline-flex items-center gap-1.5 text-[#111111] hover:opacity-70"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>

                <button
                  type="button"
                  onClick={() => void toggleShare(look)}
                  className="inline-flex items-center gap-1.5 text-[#111111] hover:opacity-70"
                >
                  {copiedId === look.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Link Copied
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" /> {look.is_shared ? 'Unshare' : 'Share'}
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void deleteLook(look.id)}
                  className="inline-flex items-center gap-1 text-[#252525]/60 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
