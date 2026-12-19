import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Check, Download, Save, Sparkles, Trash2, Upload } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { SecureImage } from '../components/SecureImage';
import type { Clothing, PhotoTryonJob } from '../types';

interface VtonCapabilities {
  available: boolean;
  provider: string;
  model_name: string;
  reason?: string | null;
}

export const PhotoTryonPage: React.FC = () => {
  const { user, billing, refreshUser } = useAuth();
  const [capabilities, setCapabilities] = useState<VtonCapabilities | null>(null);
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [personFile, setPersonFile] = useState<File | null>(null);
  const [personPreview, setPersonPreview] = useState<string>('');
  const [jobs, setJobs] = useState<PhotoTryonJob[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestJob, setLatestJob] = useState<PhotoTryonJob | null>(null);

  useEffect(() => {
    apiFetch<VtonCapabilities>('/api/tryon/capabilities')
      .then(setCapabilities)
      .catch(() => {});

    if (user) {
      apiFetch<{ items: Clothing[] }>('/api/clothes?include_catalog=1')
        .then((res) => setClothes(res.items))
        .catch(() => {});
      apiFetch<{ jobs: PhotoTryonJob[] }>('/api/tryon/jobs')
        .then((res) => setJobs(res.jobs))
        .catch(() => {});
    } else {
      apiFetch<{ items: Clothing[] }>('/api/catalog')
        .then((res) => setClothes(res.items))
        .catch(() => {});
    }
  }, [user]);

  const handlePersonSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please upload a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('Image exceeds 8 MB limit.');
      return;
    }

    setPersonFile(file);
    const reader = new FileReader();
    reader.onload = () => setPersonPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const toggleGarment = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 6 ? prev : [...prev, id]
    );
  };

  const submitTryon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMsg('Please sign in to submit Photo Virtual Try-On requests.');
      return;
    }
    if (!personFile || selectedIds.length === 0) {
      setErrorMsg('Select a personal photograph and at least one garment.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setLatestJob(null);

    try {
      const form = new FormData();
      form.append('person_image', personFile);
      selectedIds.forEach((id) => form.append('clothing_ids[]', String(id)));

      const res = await apiFetch<{ job: PhotoTryonJob }>('/api/tryon/photo', {
        method: 'POST',
        body: form,
      });
      setLatestJob(res.job);
      setJobs((prev) => [res.job, ...prev]);
      await refreshUser();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to process photo try-on request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const deleteJob = async (jobId: number) => {
    try {
      await apiFetch(`/api/tryon/jobs/${jobId}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      if (latestJob?.id === jobId) setLatestJob(null);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E8E6E2] pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#252525]/60">
            Photorealistic Studio
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl text-[#111111]">
            Photo Virtual Try-On
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#252525]/75">
            Upload a full or half-body portrait (JPEG, PNG, or WebP) and pair garments from your
            wardrobe for dedicated GPU diffusion try-on inference.
          </p>
        </div>
        {billing && (
          <div className="border border-[#E8E6E2] bg-[#F8F7F4] px-4 py-3 text-right">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">
              Monthly Credits ({billing.usage.photo_tryon.period})
            </p>
            <p className="font-editorial text-2xl text-[#111111]">
              {billing.usage.photo_tryon.remaining} / {billing.usage.photo_tryon.limit} remaining
            </p>
          </div>
        )}
      </div>

      {/* Honest Availability Notice when external GPU worker is not connected */}
      {capabilities && !capabilities.available && (
        <div className="border border-[#111111] bg-[#F8F7F4] p-6 flex flex-col sm:flex-row items-start gap-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-[#111111] mt-0.5" />
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#111111]">
              GPU Try-On Inference Service Currently Unconfigured ({capabilities.model_name})
            </p>
            <p className="text-sm leading-relaxed text-[#252525]/80">
              {capabilities.reason} MYFIT AR never returns a fake or unchanged image as a try-on
              result. Configure <code className="bg-white px-1.5 py-0.5 text-xs">VTON_PROVIDER=external_http</code> and{' '}
              <code className="bg-white px-1.5 py-0.5 text-xs">VTON_ENDPOINT_URL</code> in{' '}
              <code className="bg-white px-1.5 py-0.5 text-xs">backend/.env</code> to enable remote GPU rendering, or use the{' '}
              <Link to="/mirror" className="underline font-medium text-[#111111]">
                Live Virtual Mirror
              </Link>{' '}
              for real-time local AR fitting right now.
            </p>
          </div>
        </div>
      )}

      <form onSubmit={submitTryon} className="grid gap-8 lg:grid-cols-12">
        {/* Step 1: Person Upload */}
        <div className="lg:col-span-5 space-y-4">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#252525]/60">
            01 · Personal Photograph
          </p>
          <label className="flex flex-col items-center justify-center aspect-[3/4] border border-dashed border-[#111111]/35 bg-[#F8F7F4] cursor-pointer hover:border-[#111111] transition-colors overflow-hidden">
            {personPreview ? (
              <img src={personPreview} alt="Person upload" className="h-full w-full object-contain" />
            ) : (
              <div className="p-8 text-center space-y-3">
                <Upload className="h-7 w-7 mx-auto text-[#111111]" />
                <p className="text-xs uppercase tracking-[0.18em] text-[#111111]">
                  Upload Portrait (JPEG / PNG / WebP)
                </p>
                <p className="text-xs text-[#252525]/60">
                  Max 8 MB · Stored privately and deletable anytime
                </p>
              </div>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePersonSelect}
              className="hidden"
            />
          </label>
        </div>

        {/* Step 2: Select Garments */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#252525]/60">
              02 · Select Garments ({selectedIds.length} selected)
            </p>
            <Link to="/wardrobe" className="text-xs underline text-[#111111]">
              Manage Wardrobe
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[430px] overflow-y-auto pr-1">
            {clothes.map((item) => {
              const selected = selectedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleGarment(item.id)}
                  className={`relative border p-2 text-left transition ${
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
                  <p className="truncate text-xs font-medium text-[#111111]">{item.name}</p>
                  <p className="truncate text-[10px] uppercase tracking-[0.14em] text-[#252525]/60">
                    {item.category?.name}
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

          {errorMsg && (
            <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 bg-[#111111] px-7 py-3.5 text-xs uppercase tracking-[0.2em] text-white transition hover:bg-[#252525] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {submitting ? 'Submitting to VTON Worker…' : 'Generate Photo Try-On'}
          </button>

          {latestJob && latestJob.status === 'completed' && latestJob.result_url && (
            <div className="border border-[#111111] bg-[#F8F7F4] p-5 space-y-3">
              <p className="text-xs uppercase tracking-[0.18em] text-[#111111]">
                Generated Result ({latestJob.processing_ms}ms)
              </p>
              <SecureImage
                src={latestJob.result_url}
                alt="Generated try-on"
                className="max-h-96 w-full object-contain bg-white"
              />
              <div className="flex gap-3">
                <a
                  href={latestJob.result_url}
                  download={`myfit-tryon-${latestJob.id}.png`}
                  className="inline-flex items-center gap-2 border border-[#111111] px-4 py-2 text-xs uppercase tracking-[0.16em]"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <Link
                  to="/looks"
                  className="inline-flex items-center gap-2 bg-[#111111] px-4 py-2 text-xs uppercase tracking-[0.16em] text-white"
                >
                  <Save className="h-3.5 w-3.5" /> View My Looks
                </Link>
              </div>
            </div>
          )}
        </div>
      </form>

      {/* Previous Photo Try-On Jobs */}
      {jobs.length > 0 && (
        <div className="border-t border-[#E8E6E2] pt-8 space-y-4">
          <h2 className="font-editorial text-2xl text-[#111111]">Recent Photo Try-On History</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <div key={job.id} className="border border-[#E8E6E2] p-4 space-y-2 bg-white">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.18em] border border-[#E8E6E2] px-2 py-0.5">
                    {job.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteJob(job.id)}
                    className="text-[#252525]/60 hover:text-red-700"
                    title="Delete private photos"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {job.result_url ? (
                  <SecureImage
                    src={job.result_url}
                    alt="Try-on output"
                    className="h-48 w-full object-contain bg-[#F8F7F4]"
                  />
                ) : (
                  <p className="text-xs text-[#252525]/70">
                    {job.error_message || 'No generated image.'}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
