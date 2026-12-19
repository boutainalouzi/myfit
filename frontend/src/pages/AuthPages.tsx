import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F7F4] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md border border-[#E8E6E2] bg-white p-8 sm:p-10 space-y-6">
        <div className="space-y-2 text-center">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#252525]/60">MYFIT AR Atelier</p>
          <h1 className="font-editorial text-4xl text-[#111111]">Sign In</h1>
          <p className="text-xs text-[#252525]/70">Access your private wardrobe and virtual mirror.</p>
        </div>

        {error && (
          <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[10px] uppercase tracking-[0.2em] text-[#252525]">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] uppercase tracking-[0.2em] text-[#252525]">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#111111] py-3.5 text-[11px] uppercase tracking-[0.22em] text-white transition hover:bg-[#252525] disabled:opacity-50"
          >
            {submitting ? 'Signing In…' : 'Enter Atelier'}
          </button>
        </form>

        <div className="flex items-center justify-between pt-2 text-xs text-[#252525]/75 border-t border-[#E8E6E2]">
          <Link to="/forgot-password" className="underline hover:text-[#111111]">
            Forgot password?
          </Link>
          <Link to="/register" className="underline hover:text-[#111111]">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(name, email, password, passwordConfirmation);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F7F4] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md border border-[#E8E6E2] bg-white p-8 sm:p-10 space-y-6">
        <div className="space-y-2 text-center">
          <p className="text-[10px] uppercase tracking-[0.26em] text-[#252525]/60">MYFIT AR Atelier</p>
          <h1 className="font-editorial text-4xl text-[#111111]">Create Account</h1>
          <p className="text-xs text-[#252525]/70">
            Begin your private digital wardrobe and live virtual mirror.
          </p>
        </div>

        {error && (
          <div className="border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-900">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[10px] uppercase tracking-[0.2em] text-[#252525]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] uppercase tracking-[0.2em] text-[#252525]">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] uppercase tracking-[0.2em] text-[#252525]">
              Password (min 8 chars, letters & numbers)
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[10px] uppercase tracking-[0.2em] text-[#252525]">
              Confirm Password
            </label>
            <input
              type="password"
              required
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
              className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-[#111111] py-3.5 text-[11px] uppercase tracking-[0.22em] text-white transition hover:bg-[#252525] disabled:opacity-50"
          >
            {submitting ? 'Creating Account…' : 'Join MYFIT AR'}
          </button>
        </form>

        <p className="text-center text-xs text-[#252525]/75 border-t border-[#E8E6E2] pt-4">
          Already registered?{' '}
          <Link to="/login" className="underline text-[#111111]">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset request.');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F8F7F4] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md border border-[#E8E6E2] bg-white p-8 sm:p-10 space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="font-editorial text-3xl text-[#111111]">Password Recovery</h1>
          <p className="text-xs text-[#252525]/70">Enter your email address to request a reset token.</p>
        </div>
        {message && <div className="border border-[#111111] bg-[#F8F7F4] p-3 text-xs">{message}</div>}
        {error && <div className="border border-red-300 bg-red-50 p-3 text-xs text-red-900">{error}</div>}
        <form onSubmit={submit} className="space-y-4">
          <input
            type="email"
            required
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-[#E8E6E2] px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
          />
          <button
            type="submit"
            className="w-full bg-[#111111] py-3 text-[11px] uppercase tracking-[0.2em] text-white"
          >
            Request Reset
          </button>
        </form>
        <p className="text-center text-xs">
          <Link to="/login" className="underline text-[#111111]">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
};
