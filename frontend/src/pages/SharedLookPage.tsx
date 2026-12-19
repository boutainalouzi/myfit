import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch, resolveBackendUrl } from '../lib/api';

interface PublicLook {
  id: number;
  title: string;
  source_type: string;
  image_url: string;
  created_at?: string;
}

export const SharedLookPage: React.FC = () => {
  const { shareToken } = useParams<{ shareToken: string }>();
  const [look, setLook] = useState<PublicLook | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!shareToken) return;
    apiFetch<{ look: PublicLook }>(`/api/public/looks/${shareToken}`)
      .then((res) => setLook(res.look))
      .catch(() => setError(true));
  }, [shareToken]);

  if (error) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-center space-y-4">
        <h1 className="font-editorial text-4xl text-[#111111]">Look Not Found</h1>
        <p className="text-sm text-[#252525]/70">This shared look is private or has been removed.</p>
        <Link to="/" className="bg-[#111111] px-6 py-3 text-xs uppercase tracking-[0.2em] text-white">
          Return Home
        </Link>
      </div>
    );
  }

  if (!look) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[#252525]/60">
        Loading Shared Look…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 space-y-6 text-center">
      <p className="text-[10px] uppercase tracking-[0.25em] text-[#252525]/60">
        MYFIT AR Shared Atelier Look
      </p>
      <h1 className="font-editorial text-4xl text-[#111111]">{look.title}</h1>
      <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-4">
        <img
          src={resolveBackendUrl(look.image_url)}
          alt={look.title}
          className="mx-auto max-h-[70vh] object-contain"
        />
      </div>
      <Link
        to="/mirror"
        className="inline-block bg-[#111111] px-7 py-3.5 text-xs uppercase tracking-[0.2em] text-white"
      >
        Try Virtual Mirror Yourself
      </Link>
    </div>
  );
};
