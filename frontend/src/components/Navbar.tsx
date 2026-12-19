import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Shield, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/mirror', label: 'Virtual Mirror' },
  { to: '/photo-tryon', label: 'Photo Try-On' },
  { to: '/wardrobe', label: 'My Wardrobe' },
  { to: '/outfits', label: 'Outfit Builder' },
  { to: '/looks', label: 'My Looks' },
  { to: '/premium', label: 'Premium' },
];

export const Navbar: React.FC = () => {
  const { user, billing, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8E6E2] bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-8">
        <Link to="/" className="flex items-center gap-3 group" onClick={() => setMobileOpen(false)}>
          <span className="inline-flex h-8 w-8 items-center justify-center border border-[#111111] text-[11px] font-medium tracking-[0.18em] transition-colors group-hover:bg-[#111111] group-hover:text-white">
            MA
          </span>
          <span className="font-editorial text-xl font-medium tracking-[0.22em] text-[#111111]">
            MYFIT AR
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-7">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-[11px] uppercase tracking-[0.18em] transition-colors ${
                  isActive
                    ? 'text-[#111111] font-medium underline underline-offset-8 decoration-[#111111]'
                    : 'text-[#252525]/70 hover:text-[#111111]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-4">
          {user ? (
            <>
              {billing?.plan.code === 'premium' && (
                <span className="border border-[#111111] px-2.5 py-0.5 text-[10px] uppercase tracking-[0.18em] text-[#111111]">
                  Premium
                </span>
              )}
              {user.role === 'admin' && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#252525] hover:text-[#111111]"
                >
                  <Shield className="h-3.5 w-3.5" />
                  Admin
                </Link>
              )}
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-[#111111] hover:opacity-70"
              >
                <UserIcon className="h-3.5 w-3.5" />
                {user.name.split(' ')[0]}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="border border-[#E8E6E2] px-3.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-[#252525] transition-colors hover:border-[#111111] hover:text-[#111111]"
              >
                Sign Out
              </button>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <Link
                to="/login"
                className="text-[11px] uppercase tracking-[0.18em] text-[#252525] hover:text-[#111111]"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="bg-[#111111] px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-white transition-colors hover:bg-[#252525]"
              >
                Register
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          className="lg:hidden p-2 text-[#111111]"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E8E6E2] bg-white px-6 py-6 space-y-4">
          <div className="flex flex-col space-y-3">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `py-1.5 text-xs uppercase tracking-[0.18em] ${
                    isActive ? 'text-[#111111] font-semibold' : 'text-[#252525]/75'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
          <div className="border-t border-[#E8E6E2] pt-4 flex flex-wrap items-center gap-3">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="bg-[#111111] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-white"
                >
                  My Atelier
                </Link>
                {user.role === 'admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className="border border-[#111111] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-[#111111]"
                  >
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="border border-[#E8E6E2] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-[#252525]"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="border border-[#111111] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-[#111111]"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="bg-[#111111] px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-white"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
