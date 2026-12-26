import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import type { AiTool, CurrentUser, Plan, PublicSettings, ToastMessage } from '../types';

interface AppContextValue {
  path: string;
  navigate: (to: string) => void;
  user: CurrentUser | null;
  authLoading: boolean;
  setUser: (user: CurrentUser | null) => void;
  updateWalletBalance: (balance: number) => void;
  refreshUser: () => Promise<void>;
  loginWithToken: (token: string, user: CurrentUser) => void;
  logout: () => Promise<void>;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  plans: Plan[];
  tools: AiTool[];
  settings: PublicSettings;
  refreshPublicCatalog: () => Promise<void>;
  toasts: ToastMessage[];
  toast: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: (id: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

const defaultSettings: PublicSettings = {
  siteName: 'MUSE AI PK',
  tagline: 'One Platform, Multiple AI Tools, One Credit Wallet',
  supportEmail: 'support@museaipk.example',
  supportPhone: '+92 300 0000000',
  welcomeCredits: 100,
  referralRewardCredits: 50,
  maintenanceMode: false,
  announcementBanner: '',
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = window.localStorage.getItem('muse_theme');
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [plans, setPlans] = useState<Plan[]>([]);
  const [tools, setTools] = useState<AiTool[]>([]);
  const [settings, setSettings] = useState<PublicSettings>(defaultSettings);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Keep <html class="dark"> synced with theme state
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('muse_theme', theme);
    } catch {
      // Ignore storage restrictions
    }
  }, [theme]);

  // Listen to browser back/forward
  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to.startsWith('http')) {
      return;
    }
    const clean = to.startsWith('/') ? to : `/${to}`;
    window.history.pushState({}, '', clean);
    setPath(clean);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const toast = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshPublicCatalog = useCallback(async () => {
    try {
      const res = await apiFetch<{
        plans: Plan[];
        tools: AiTool[];
        settings: PublicSettings;
      }>('/api/public/bootstrap');
      setPlans(res.plans);
      setTools(res.tools);
      setSettings(res.settings);
    } catch {
      // Keep existing state on transient error
    }
  }, []);

  useEffect(() => {
    void refreshPublicCatalog();
  }, [refreshPublicCatalog]);

  const refreshUser = useCallback(async () => {
    if (!getAuthToken()) return;
    setAuthLoading(true);
    try {
      const res = await apiFetch<{ user: CurrentUser }>('/api/auth/me');
      setUser(res.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const loginWithToken = useCallback((token: string, nextUser: CurrentUser) => {
    setAuthToken(token);
    setUser(nextUser);
  }, []);

  const updateWalletBalance = useCallback((balance: number) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            wallet: {
              ...prev.wallet,
              balance,
            },
          }
        : prev,
    );
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getAuthToken()) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } catch {
      // Proceed with local sign-out
    }
    setAuthToken(null);
    setUser(null);
    toast('Signed out successfully.', 'info');
    navigate('/');
  }, [navigate, toast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      path,
      navigate,
      user,
      authLoading,
      setUser,
      updateWalletBalance,
      refreshUser,
      loginWithToken,
      logout,
      theme,
      toggleTheme,
      plans,
      tools,
      settings,
      refreshPublicCatalog,
      toasts,
      toast,
      dismissToast,
      searchQuery,
      setSearchQuery,
    }),
    [
      path,
      navigate,
      user,
      authLoading,
      updateWalletBalance,
      refreshUser,
      loginWithToken,
      logout,
      theme,
      toggleTheme,
      plans,
      tools,
      settings,
      refreshPublicCatalog,
      toasts,
      toast,
      dismissToast,
      searchQuery,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
