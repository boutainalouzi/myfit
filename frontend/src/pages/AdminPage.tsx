import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { Category, Clothing } from '../types';

interface OverviewResponse {
  metrics: {
    total_users: number;
    active_users: number;
    active_premium_subscriptions: number;
    total_revenue_usd: number;
    total_clothes: number;
    catalog_clothes: number;
    total_outfits: number;
    total_saved_looks: number;
    tryon_jobs_total: number;
  };
  recent_logs: Array<{
    id: number;
    action: string;
    target_type?: string | null;
    target_id?: number | null;
    created_at: string;
    admin_user?: { name: string; email: string } | null;
  }>;
}

interface AdminUserRow {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  clothes_count: number;
  outfits_count: number;
  saved_looks_count: number;
}

export const AdminPage: React.FC = () => {
  const [tab, setTab] = useState<'overview' | 'users' | 'categories' | 'clothes' | 'billing'>('overview');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [clothes, setClothes] = useState<Clothing[]>([]);
  const [subs, setSubs] = useState<Array<{ id: number; status: string; paypal_subscription_id?: string | null; user?: { email: string }; plan?: { name: string } }>>([]);

  // New category form
  const [catName, setCatName] = useState('');
  const [catGroup, setCatGroup] = useState('top');
  const [catLayer, setCatLayer] = useState(20);

  const loadTab = useCallback(async () => {
    const [ov, us, cats, cl, sb] = await Promise.all([
      apiFetch<OverviewResponse>('/api/admin/overview'),
      apiFetch<{ data: AdminUserRow[] }>('/api/admin/users'),
      apiFetch<{ categories: Category[] }>('/api/categories'),
      apiFetch<{ items: Clothing[] }>('/api/admin/clothes'),
      apiFetch<{ subscriptions: Array<{ id: number; status: string; paypal_subscription_id?: string | null; user?: { email: string }; plan?: { name: string } }> }>('/api/admin/subscriptions'),
    ]);
    setOverview(ov);
    setUsers(us.data);
    setCategories(cats.categories);
    setClothes(cl.items);
    setSubs(sb.subscriptions);
  }, []);

  useEffect(() => {
    void loadTab();
  }, [loadTab]);

  const toggleUser = async (id: number) => {
    await apiFetch(`/api/admin/users/${id}/toggle-active`, { method: 'POST' });
    await loadTab();
  };

  const toggleModeration = async (id: number) => {
    await apiFetch(`/api/admin/clothes/${id}/toggle-moderation`, { method: 'POST' });
    await loadTab();
  };

  const toggleCatalog = async (id: number) => {
    await apiFetch(`/api/admin/clothes/${id}/toggle-catalog`, { method: 'POST' });
    await loadTab();
  };

  const createCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({
        name: catName,
        garment_group: catGroup,
        fitting_layer: catLayer,
      }),
    });
    setCatName('');
    await loadTab();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8 space-y-8 atelier-fade-in">
      <div className="border-b border-[#E8E6E2] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#252525]/60">
            MYFIT AR Administration
          </p>
          <h1 className="font-editorial text-4xl text-[#111111]">Atelier Operations Console</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['overview', 'users', 'categories', 'clothes', 'billing'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-[10px] uppercase tracking-[0.18em] ${
                tab === t ? 'bg-[#111111] text-white' : 'bg-[#F8F7F4] text-[#111111]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'overview' && overview && (
        <div className="space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-5">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">Total Users</p>
              <p className="font-editorial text-4xl mt-1">{overview.metrics.total_users}</p>
            </div>
            <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-5">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">Active Premium</p>
              <p className="font-editorial text-4xl mt-1">{overview.metrics.active_premium_subscriptions}</p>
            </div>
            <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-5">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">Verified Revenue</p>
              <p className="font-editorial text-4xl mt-1">${overview.metrics.total_revenue_usd.toFixed(2)}</p>
            </div>
            <div className="border border-[#E8E6E2] bg-[#F8F7F4] p-5">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#252525]/60">Total Garments</p>
              <p className="font-editorial text-4xl mt-1">{overview.metrics.total_clothes}</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-editorial text-2xl">Recent Admin Activity Logs</h2>
            <div className="border border-[#E8E6E2] divide-y divide-[#E8E6E2] bg-white">
              {overview.recent_logs.length === 0 ? (
                <p className="p-4 text-xs text-[#252525]/65">No administrative events logged yet.</p>
              ) : (
                overview.recent_logs.map((log) => (
                  <div key={log.id} className="p-3.5 flex items-center justify-between text-xs">
                    <span>
                      <strong>{log.action}</strong> · {log.admin_user?.email || 'System'}
                    </span>
                    <span className="text-[#252525]/60">
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="overflow-x-auto border border-[#E8E6E2]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F7F4] uppercase tracking-[0.16em]">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Clothes / Outfits / Looks</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E6E2]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#111111]">{u.name}</p>
                    <p className="text-[#252525]/65">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 uppercase">{u.role}</td>
                  <td className="px-4 py-3">
                    {u.clothes_count} / {u.outfits_count} / {u.saved_looks_count}
                  </td>
                  <td className="px-4 py-3">{u.is_active ? 'Active' : 'Suspended'}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleUser(u.id)}
                      className="border border-[#111111] px-3 py-1 text-[10px] uppercase tracking-[0.15em]"
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid gap-8 lg:grid-cols-12">
          <form onSubmit={createCategory} className="lg:col-span-4 border border-[#E8E6E2] bg-[#F8F7F4] p-5 space-y-4 h-fit">
            <h2 className="font-editorial text-2xl">Add Category</h2>
            <input
              type="text"
              required
              placeholder="Category name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-full border border-[#E8E6E2] bg-white px-3 py-2 text-sm"
            />
            <select
              value={catGroup}
              onChange={(e) => setCatGroup(e.target.value)}
              className="w-full border border-[#E8E6E2] bg-white px-3 py-2 text-sm"
            >
              <option value="top">top</option>
              <option value="outerwear">outerwear</option>
              <option value="bottom">bottom</option>
              <option value="dress">dress</option>
              <option value="footwear">footwear</option>
              <option value="bag">bag</option>
              <option value="accessory">accessory</option>
            </select>
            <input
              type="number"
              min={1}
              max={100}
              value={catLayer}
              onChange={(e) => setCatLayer(parseInt(e.target.value, 10))}
              className="w-full border border-[#E8E6E2] bg-white px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full bg-[#111111] py-2.5 text-xs uppercase tracking-[0.18em] text-white">
              Create Category
            </button>
          </form>

          <div className="lg:col-span-8 border border-[#E8E6E2] divide-y divide-[#E8E6E2]">
            {categories.map((c) => (
              <div key={c.id} className="p-3.5 flex items-center justify-between text-xs">
                <div>
                  <span className="font-medium text-[#111111]">{c.name}</span>{' '}
                  <span className="text-[#252525]/60">({c.garment_group} · layer {c.fitting_layer})</span>
                </div>
                <span className="uppercase text-[10px]">{c.is_active ? 'Active' : 'Disabled'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'clothes' && (
        <div className="border border-[#E8E6E2] divide-y divide-[#E8E6E2]">
          {clothes.map((item) => (
            <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-medium text-[#111111]">{item.name}</p>
                <p className="text-[#252525]/65">
                  {item.category?.name} · {item.color}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void toggleCatalog(item.id)}
                  className="border border-[#E8E6E2] px-3 py-1 text-[10px] uppercase tracking-[0.14em]"
                >
                  {item.is_public_catalog ? 'Public Catalog' : 'Private'}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleModeration(item.id)}
                  className="border border-[#111111] px-3 py-1 text-[10px] uppercase tracking-[0.14em]"
                >
                  {item.is_moderated_hidden ? 'Unhide' : 'Moderate / Hide'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'billing' && (
        <div className="overflow-x-auto border border-[#E8E6E2]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F7F4] uppercase tracking-[0.16em]">
              <tr>
                <th className="px-4 py-3">Subscriber</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">PayPal ID</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E6E2]">
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3">{s.user?.email}</td>
                  <td className="px-4 py-3">{s.plan?.name}</td>
                  <td className="px-4 py-3 font-mono">{s.paypal_subscription_id || '—'}</td>
                  <td className="px-4 py-3 uppercase">{s.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
