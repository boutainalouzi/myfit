import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, Check, Layers, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { SecureImage } from '../components/SecureImage';
import type { Clothing } from '../types';

export const HomePage: React.FC = () => {
  const [catalog, setCatalog] = useState<Clothing[]>([]);

  useEffect(() => {
    apiFetch<{ items: Clothing[] }>('/api/catalog')
      .then((res) => setCatalog(res.items.slice(0, 6)))
      .catch(() => {});
  }, []);

  return (
    <div className="bg-white atelier-fade-in">
      {/* 1. Editorial Hero */}
      <section className="relative overflow-hidden border-b border-[#E8E6E2] bg-[#F8F7F4]">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 px-6 py-16 sm:px-12 lg:py-24 space-y-7 z-10">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#252525]/65">
              Private Digital Dressing Salon
            </p>
            <h1 className="font-editorial text-5xl sm:text-6xl lg:text-[64px] leading-[1.04] text-[#111111]">
              Your Style.
              <br />
              Your Mirror.
              <br />
              Your Rules.
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-[#252525]/80">
              Experience clothing in real time before you buy or step out. Capture garments in-store,
              curate your personal digital wardrobe, and layer complete silhouettes in your live
              virtual mirror.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link
                to="/mirror"
                className="inline-flex items-center gap-2.5 bg-[#111111] px-8 py-4 text-[11px] uppercase tracking-[0.22em] text-white transition-colors hover:bg-[#252525]"
              >
                Try It Now
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/wardrobe"
                className="inline-flex items-center gap-2 border border-[#111111] bg-white px-7 py-4 text-[11px] uppercase tracking-[0.22em] text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
              >
                Explore Your Wardrobe
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 h-[420px] sm:h-[520px] lg:h-[640px] w-full overflow-hidden">
            <img
              src="/images/hero-editorial.jpg"
              alt="MYFIT AR Editorial Silhouette"
              className="h-full w-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* 2. Featured Curated Collection */}
      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
          <div className="space-y-2">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
              Curated Atelier Pieces
            </p>
            <h2 className="font-editorial text-4xl text-[#111111]">
              Featured Collection
            </h2>
          </div>
          <Link
            to="/mirror"
            className="text-xs uppercase tracking-[0.2em] text-[#111111] underline underline-offset-8 hover:opacity-70"
          >
            Open All in Virtual Mirror
          </Link>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.map((item) => (
            <Link
              key={item.id}
              to="/mirror"
              className="group border border-[#E8E6E2] bg-white p-5 transition-colors hover:border-[#111111]"
            >
              <div className="aspect-[4/5] bg-[#F8F7F4] overflow-hidden mb-5 flex items-center justify-center">
                <SecureImage
                  src={item.primary_image?.url}
                  alt={item.name}
                  className="h-full w-full object-contain p-6 transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#252525]/60">
                    {item.category?.name} · {item.brand}
                  </p>
                  <h3 className="font-editorial text-xl text-[#111111] mt-1">{item.name}</h3>
                </div>
                <span className="text-[10px] uppercase tracking-[0.18em] border border-[#E8E6E2] px-2.5 py-1 text-[#252525]">
                  Try On
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. How It Works */}
      <section className="border-y border-[#E8E6E2] bg-[#F8F7F4] py-20">
        <div className="mx-auto max-w-7xl px-6 sm:px-8">
          <div className="max-w-xl mb-14 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
              The Atelier Method
            </p>
            <h2 className="font-editorial text-4xl text-[#111111]">
              How MYFIT AR Works
            </h2>
          </div>

          <div className="grid gap-8 md:grid-cols-3">
            <div className="border border-[#E8E6E2] bg-white p-8 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-editorial text-3xl text-[#111111]">01</span>
                <Camera className="h-5 w-5 text-[#111111]" />
              </div>
              <h3 className="font-editorial text-2xl text-[#111111]">Digitize Any Garment</h3>
              <p className="text-sm leading-relaxed text-[#252525]/75">
                Photograph garments directly inside boutiques or upload from your gallery. Crop,
                rotate, and remove backgrounds cleanly into transparent wardrobe assets.
              </p>
            </div>

            <div className="border border-[#E8E6E2] bg-white p-8 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-editorial text-3xl text-[#111111]">02</span>
                <Sparkles className="h-5 w-5 text-[#111111]" />
              </div>
              <h3 className="font-editorial text-2xl text-[#111111]">Live Virtual Mirror</h3>
              <p className="text-sm leading-relaxed text-[#252525]/75">
                Real-time 33-point MediaPipe body tracking, perspective garment warping, person
                segmentation, and depth-aware arm occlusion—all processed locally on your device.
              </p>
            </div>

            <div className="border border-[#E8E6E2] bg-white p-8 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-editorial text-3xl text-[#111111]">03</span>
                <Layers className="h-5 w-5 text-[#111111]" />
              </div>
              <h3 className="font-editorial text-2xl text-[#111111]">Compose & Save Looks</h3>
              <p className="text-sm leading-relaxed text-[#252525]/75">
                Combine tops, outerwear, trousers, footwear, bags, and accessories into complete
                outfits, launch them directly in the mirror, and archive your favorite looks.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Live Mirror & Personal Wardrobe Split Showcases */}
      <section className="mx-auto max-w-7xl px-6 py-20 sm:px-8 space-y-20">
        <div className="grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 aspect-[4/5] max-h-[540px] w-full overflow-hidden border border-[#E8E6E2]">
            <img
              src="/images/mirror-editorial.jpg"
              alt="Live Virtual Mirror Fitting Salon"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 space-y-5 lg:pl-8">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
              Real-Time AR Fitting
            </p>
            <h2 className="font-editorial text-4xl text-[#111111]">
              Switch Garments Without Interrupting Your Reflection
            </h2>
            <p className="text-sm leading-relaxed text-[#252525]/80">
              Your camera stream remains active and fluid while you swap jackets, blouses, trousers,
              and accessories. Temporal landmark smoothing keeps silhouettes poised, while
              luminance adaptation harmonizes fabrics with your room light.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                to="/mirror"
                className="bg-[#111111] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] text-white hover:bg-[#252525]"
              >
                Launch Virtual Mirror
              </Link>
              <Link
                to="/photo-tryon"
                className="border border-[#111111] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#F8F7F4]"
              >
                Photo Try-On Studio
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5 lg:pr-8 order-2 lg:order-1">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
              Personal Digital Wardrobe
            </p>
            <h2 className="font-editorial text-4xl text-[#111111]">
              Every Piece Organized With Editorial Clarity
            </h2>
            <p className="text-sm leading-relaxed text-[#252525]/80">
              Keep your entire closet—from boutique finds to timeless staples—cataloged across 16
              specialized categories. Filter by color, search by house or silhouette, and build
              versatile looks in seconds.
            </p>
            <div className="pt-2">
              <Link
                to="/wardrobe"
                className="inline-flex items-center gap-2 border border-[#111111] px-6 py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
              >
                Open My Wardrobe
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <div className="lg:col-span-6 aspect-[4/3] max-h-[500px] w-full overflow-hidden border border-[#E8E6E2] order-1 lg:order-2">
            <img
              src="/images/atelier-wardrobe.jpg"
              alt="Personal Digital Wardrobe Rack"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 5. Premium Membership */}
      <section className="border-t border-[#E8E6E2] bg-[#F8F7F4] py-20">
        <div className="mx-auto max-w-5xl px-6 sm:px-8">
          <div className="text-center space-y-3 mb-12">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
              Membership
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl text-[#111111]">
              Elevate Your Atelier
            </h2>
            <p className="text-sm text-[#252525]/75">
              Start free with your personal virtual mirror, or unlock full multi-item styling for
              USD $0.99/month.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="border border-[#E8E6E2] bg-white p-8 space-y-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#252525]/60">
                  Atelier Free
                </p>
                <p className="font-editorial text-4xl text-[#111111] mt-2">$0.00</p>
              </div>
              <ul className="space-y-3 text-sm text-[#252525]/80">
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Live AR Virtual Mirror access</li>
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 25 wardrobe garments</li>
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> 2-piece outfit combinations</li>
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 10 saved looks</li>
              </ul>
              <Link
                to="/register"
                className="block text-center border border-[#111111] py-3 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#F8F7F4]"
              >
                Create Free Account
              </Link>
            </div>

            <div className="border border-[#111111] bg-[#111111] text-white p-8 space-y-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-white/60">
                  MYFIT AR Premium
                </p>
                <p className="font-editorial text-4xl text-white mt-2">
                  $0.99 <span className="text-base font-sans font-normal text-white/60">/ month</span>
                </p>
              </div>
              <ul className="space-y-3 text-sm text-white/85">
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Full multi-item Outfit Builder (up to 12 layers)</li>
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Combine tops, jackets, trousers, shoes & bags</li>
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> 500 wardrobe garments & 500 saved looks</li>
                <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> 30 monthly Photo Try-On credits</li>
              </ul>
              <Link
                to="/premium"
                className="block text-center bg-white py-3 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#F8F7F4]"
              >
                View Premium & PayPal Billing
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
