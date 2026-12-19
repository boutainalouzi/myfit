const TOKEN_KEY = 'myfit_ar_token';

function normalizeApiBase(raw?: string): string {
  const trimmed = (raw || '').trim().replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed.slice(0, -4) : trimmed;
}

export const API_BASE = normalizeApiBase(import.meta.env.VITE_API_URL as string | undefined);

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAuthToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  status: number;
  code?: string;
  errors?: Record<string, string[]>;

  constructor(message: string, status: number, code?: string, errors?: Record<string, string[]>) {
    super(message);
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

/**
 * Resolves a backend API or storage URL safely for both dev proxy (/api, /storage)
 * and explicit backend origin (VITE_API_URL).
 */
export function resolveBackendUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) {
    try {
      const parsed = new URL(url);
      if (
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') &&
        parsed.port === '8000'
      ) {
        if (!API_BASE) {
          return `${parsed.pathname}${parsed.search}`;
        }
        return `${API_BASE}${parsed.pathname}${parsed.search}`;
      }
    } catch {
      return url;
    }
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE}${normalizedPath}`;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  headers.set('Accept', 'application/json');

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const res = await fetch(`${API_BASE}${normalizedPath}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const firstValidationErr = data?.errors
      ? Object.values<string[]>(data.errors)[0]?.[0]
      : undefined;
    throw new ApiError(
      firstValidationErr || data?.message || `Request failed (${res.status})`,
      res.status,
      data?.code,
      data?.errors
    );
  }

  return data as T;
}

export async function fetchAuthorizedBlobUrl(rawUrl: string): Promise<string> {
  const url = resolveBackendUrl(rawUrl);
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }

  // Public catalog storage assets: use Vite dev proxy path when on dev server to prevent cross-origin canvas tainting
  try {
    const parsed = url.startsWith('http') ? new URL(url) : null;
    if (url.startsWith('/storage/')) {
      return url;
    }
    if (parsed && parsed.pathname.startsWith('/storage/')) {
      return typeof window !== 'undefined' && window.location.port === '5173'
        ? `${parsed.pathname}${parsed.search}`
        : url;
    }
  } catch {
    // Continue with authenticated fetch
  }

  const token = getAuthToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Unable to load protected media (${res.status})`);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
