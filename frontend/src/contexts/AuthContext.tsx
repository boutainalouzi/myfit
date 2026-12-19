import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import type { BillingSummary, User } from '../types';

interface AuthContextValue {
  user: User | null;
  billing: BillingSummary | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, passwordConfirmation: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [billing, setBilling] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setBilling(null);
      setLoading(false);
      return;
    }

    try {
      const res = await apiFetch<{ user: User; billing: BillingSummary }>('/api/auth/me');
      setUser(res.user);
      setBilling(res.billing);
    } catch {
      setAuthToken(null);
      setUser(null);
      setBilling(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; user: User; billing: BillingSummary }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setBilling(res.billing);
  };

  const register = async (name: string, email: string, password: string, passwordConfirmation: string) => {
    const res = await apiFetch<{ token: string; user: User; billing: BillingSummary }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name,
        email,
        password,
        password_confirmation: passwordConfirmation,
      }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setBilling(res.billing);
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session even if token already expired
    }
    setAuthToken(null);
    setUser(null);
    setBilling(null);
  };

  return (
    <AuthContext.Provider value={{ user, billing, loading, refreshUser, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
