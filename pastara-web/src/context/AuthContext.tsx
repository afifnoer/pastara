import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { onUnauthorized } from '@/services/httpClient';
import { pastaraService } from '@/services/pastaraService';
import type { User } from '@/types/pastara';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    passwordConfirmation?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateUser: (nextUser: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getDefaultRouteForRole(role: User['role']): string {
  switch (role) {
    case 'WARGA':
      return '/warga';
    case 'ADMIN_UNIT':
      return '/admin-unit';
    case 'PETUGAS':
      return '/petugas';
    case 'INSPEKTORAT':
      return '/inspektorat';
    case 'SUPER_ADMIN':
      return '/super-admin';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const refreshUser = useCallback(async () => {
    try {
      const current = await pastaraService.getSessionUser();
      setUser(current);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    return onUnauthorized(() => {
      setUser(null);
      queryClient.clear();
    });
  }, [queryClient]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await pastaraService.login(email, password);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient],
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      phone?: string;
      password: string;
      passwordConfirmation?: string;
    }) => {
      const res = await pastaraService.registerWarga(input);
      setUser(res.user);
      await queryClient.invalidateQueries();
      return res.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await pastaraService.logout();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const updateUser = useCallback((nextUser: User) => {
    setUser(nextUser);
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
