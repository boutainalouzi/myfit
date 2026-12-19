import React from 'react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-[#E8E6E2] bg-[#111111] text-white">
      <div className="mx-auto max-w-7xl px-6 py-16 sm:px-8">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <p className="font-editorial text-2xl tracking-[0.22em]">MYFIT AR</p>
            <p className="max-w-md text-sm leading-relaxed text-white/65">
              An independent digital dressing salon uniting real-time pose tracking, personal garment
              curation, and intentional outfit architecture. Camera streams remain local on your
              device by default.
            </p>
          </div>
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Atelier</p>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li><Link to="/mirror" className="hover:text-white transition-colors">Live Virtual Mirror</Link></li>
              <li><Link to="/photo-tryon" className="hover:text-white transition-colors">Photo Try-On Studio</Link></li>
              <li><Link to="/wardrobe" className="hover:text-white transition-colors">Personal Wardrobe</Link></li>
              <li><Link to="/outfits" className="hover:text-white transition-colors">Outfit Builder</Link></li>
            </ul>
          </div>
          <div className="space-y-3">
            <p className="text-[11px] uppercase tracking-[0.2em] text-white/50">Membership & Privacy</p>
            <ul className="space-y-2.5 text-sm text-white/80">
              <li><Link to="/premium" className="hover:text-white transition-colors">Premium — $0.99 / mo</Link></li>
              <li><Link to="/looks" className="hover:text-white transition-colors">My Looks Gallery</Link></li>
              <li><Link to="/dashboard" className="hover:text-white transition-colors">Account & Security</Link></li>
              <li className="text-xs text-white/50 pt-2">
                Verified PayPal Billing · Local WebRTC Camera Processing
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-14 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-white/15 pt-8 text-xs tracking-[0.14em] text-white/45 uppercase">
          <span>© {new Date().getFullYear()} MYFIT AR. Original Luxury Digital Atelier.</span>
          <span>Pure White · Soft Ivory · Deep Obsidian</span>
        </div>
      </div>
    </footer>
  );
};
