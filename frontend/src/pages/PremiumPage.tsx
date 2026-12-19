import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Check, CreditCard, ShieldCheck } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import type { BillingSummary } from '../types';

interface PaymentRecord {
  id: number;
  provider_transaction_id?: string | null;
  amount: string;
  currency: string;
  status: string;
  paid_at?: string | null;
}

interface CurrentBillingResponse {
  billing: BillingSummary;
  payments: PaymentRecord[];
  paypal_configured: boolean;
  paypal_mode: string;
}

export const PremiumPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const paypalReturn = searchParams.get('paypal_return');
  const paypalCancel = searchParams.get('paypal_cancel');

  const [data, setData] = useState<CurrentBillingResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadCurrent = useCallback(async () => {
    if (!user) return;
    const res = await apiFetch<CurrentBillingResponse>('/api/subscriptions/current');
    setData(res);
  }, [user]);

  useEffect(() => {
    void loadCurrent();
  }, [loadCurrent]);

  // Server-side verification when returning from PayPal (never activates blindly from query params)
  useEffect(() => {
    if (!user) return;
    if (paypalReturn === '1') {
      setStatusMessage('Verifying your subscription status directly with PayPal…');
      apiFetch<{ subscription: { status: string }; billing: BillingSummary }>('/api/subscriptions/verify', {
        method: 'POST',
        body: JSON.stringify({}),
      })
        .then(async (res) => {
          setStatusMessage(
            res.subscription.status === 'active'
              ? 'Your MYFIT AR Premium membership is verified and active.'
              : `PayPal subscription status is currently: ${res.subscription.status}. Premium activates once PayPal confirms payment.`
          );
          await Promise.all([loadCurrent(), refreshUser()]);
        })
        .catch((err) => {
          setErrorMessage(err instanceof Error ? err.message : 'Unable to verify PayPal status.');
        });
    } else if (paypalCancel === '1') {
      setStatusMessage('PayPal checkout was cancelled. Your plan has not been charged.');
    }
  }, [user, paypalReturn, paypalCancel, loadCurrent, refreshUser]);

  const startPayPalSubscription = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ approval_url?: string | null; message: string }>(
        '/api/subscriptions/paypal',
        { method: 'POST' }
      );
      if (res.approval_url) {
        window.location.href = res.approval_url;
      } else {
        setStatusMessage(res.message);
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'PayPal checkout failed to initialize.');
    } finally {
      setBusy(false);
    }
  };

  const cancelSubscription = async () => {
    if (!window.confirm('Are you sure you want to cancel your MYFIT AR Premium subscription?')) {
      return;
    }
    setErrorMessage(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/subscriptions/cancel', {
        method: 'POST',
        body: JSON.stringify({ reason: 'User cancelled via MYFIT AR Premium page' }),
      });
      setStatusMessage(res.message);
      await Promise.all([loadCurrent(), refreshUser()]);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to cancel subscription.');
    } finally {
      setBusy(false);
    }
  };

  const isPremium = data?.billing.plan.code === 'premium';

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-8 space-y-12 atelier-fade-in">
      <div className="text-center space-y-3 max-w-2xl mx-auto">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[#252525]/60">
          Transparent Atelier Membership
        </p>
        <h1 className="font-editorial text-5xl text-[#111111]">MYFIT AR Premium</h1>
        <p className="text-sm text-[#252525]/75">
          Unlock full multi-item Outfit Builder layering, expanded wardrobe storage, and priority
          Photo Try-On credits for USD $0.99 per month. Cancel anytime.
        </p>
      </div>

      {statusMessage && (
        <div className="border border-[#111111] bg-[#F8F7F4] p-4 text-xs text-[#111111]">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="border border-red-300 bg-red-50 p-4 flex items-start gap-2.5 text-xs text-red-900">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Current Subscription Status Card */}
      {user && data && (
        <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#252525]/60">
              Current Plan & Status
            </p>
            <h2 className="font-editorial text-3xl text-[#111111]">
              {data.billing.plan.name}{' '}
              <span className="text-base font-sans uppercase tracking-[0.16em] border border-[#111111] px-2.5 py-0.5 ml-2">
                {data.billing.subscription?.status || 'active (free)'}
              </span>
            </h2>
            {data.billing.subscription?.current_period_end && (
              <p className="text-xs text-[#252525]/75">
                Next renewal date:{' '}
                {new Date(data.billing.subscription.current_period_end).toLocaleDateString()}
              </p>
            )}
            <p className="text-xs text-[#252525]/65">
              PayPal environment: {data.paypal_mode.toUpperCase()} ·{' '}
              {data.paypal_configured
                ? 'Server credentials configured'
                : 'Awaiting server PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET'}
            </p>
          </div>

          {isPremium && data.billing.subscription?.status === 'active' && (
            <button
              type="button"
              onClick={() => void cancelSubscription()}
              disabled={busy}
              className="border border-[#111111] bg-white px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
            >
              Cancel Subscription
            </button>
          )}
        </div>
      )}

      {/* Plans Comparison */}
      <div className="grid gap-8 md:grid-cols-2">
        <div className="border border-[#E8E6E2] bg-white p-8 space-y-6 flex flex-col">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#252525]/60">Free Tier</p>
            <h3 className="font-editorial text-3xl text-[#111111] mt-1">Atelier Free</h3>
            <p className="font-editorial text-4xl text-[#111111] mt-4">$0.00</p>
            <p className="text-xs text-[#252525]/65 mt-1">No card required</p>
          </div>

          <ul className="space-y-3 text-sm text-[#252525]/80 flex-1">
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Real-time Live AR Virtual Mirror</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 25 wardrobe items</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 2 garments per saved outfit</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 10 saved looks</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> 2 monthly Photo Try-On credits</li>
          </ul>

          {!user && (
            <Link
              to="/register"
              className="block text-center border border-[#111111] py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#111111]"
            >
              Start Free
            </Link>
          )}
        </div>

        <div className="border border-[#111111] bg-[#111111] text-white p-8 space-y-6 flex flex-col">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-white/60">
              Full Digital Dressing Suite
            </p>
            <h3 className="font-editorial text-3xl text-white mt-1">MYFIT AR Premium</h3>
            <p className="font-editorial text-4xl text-white mt-4">
              $0.99 <span className="text-sm font-sans text-white/60">USD / month</span>
            </p>
            <p className="text-xs text-white/60 mt-1">
              Recurring monthly billing via PayPal · Cancel anytime
            </p>
          </div>

          <ul className="space-y-3 text-sm text-white/85 flex-1">
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Full multi-item Outfit Builder (up to 12 layers)</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Combine tops, jackets, trousers, footwear & bags</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 500 wardrobe pieces & 200 outfits</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> Up to 500 saved looks in My Looks</li>
            <li className="flex items-center gap-2.5"><Check className="h-4 w-4" /> 30 monthly Photo Try-On credits</li>
          </ul>

          {user ? (
            isPremium ? (
              <div className="border border-white/30 py-3.5 text-center text-[11px] uppercase tracking-[0.2em] text-white">
                Current Active Plan
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void startPayPalSubscription()}
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 bg-white py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#111111] hover:bg-[#F8F7F4] disabled:opacity-50"
              >
                <CreditCard className="h-4 w-4" />
                {busy ? 'Connecting to PayPal…' : 'Subscribe via PayPal — $0.99/mo'}
              </button>
            )
          ) : (
            <Link
              to="/login"
              className="block text-center bg-white py-3.5 text-[11px] uppercase tracking-[0.2em] text-[#111111]"
            >
              Sign In to Subscribe
            </Link>
          )}

          <p className="flex items-center gap-1.5 text-[11px] text-white/60">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Premium activates only after PayPal server verification & webhook signature check.
          </p>
        </div>
      </div>

      {/* Payment History */}
      {user && data && data.payments.length > 0 && (
        <div className="border-t border-[#E8E6E2] pt-8 space-y-4">
          <h2 className="font-editorial text-2xl text-[#111111]">Payment History</h2>
          <div className="overflow-x-auto border border-[#E8E6E2]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F7F4] uppercase tracking-[0.16em] text-[#252525]/70">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Transaction ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E6E2]">
                {data.payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono">{p.provider_transaction_id || '—'}</td>
                    <td className="px-4 py-3">
                      {p.amount} {p.currency}
                    </td>
                    <td className="px-4 py-3 uppercase">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
