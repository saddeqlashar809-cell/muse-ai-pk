import { useMemo, useState, type ReactNode } from 'react';
import {
  Bell,
  Code2,
  Coins,
  CreditCard,
  Download,
  FileText,
  FolderOpen,
  Gift,
  Grid2x2,
  HelpCircle,
  Image as ImageIcon,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Music,
  PenTool,
  Receipt,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sun,
  User as UserIcon,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MuseLogoMark } from './Logo';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
  group: 'Workspace' | 'AI Tools' | 'Library' | 'Account' | 'Admin';
}

const ALL_NAV: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, group: 'Workspace' },
  { label: 'AI Tools Hub', to: '/tools', icon: Grid2x2, group: 'Workspace' },
  { label: 'AI Chat', to: '/tools/chat', icon: MessageSquare, group: 'AI Tools' },
  { label: 'AI Image', to: '/tools/image', icon: ImageIcon, group: 'AI Tools' },
  { label: 'AI Video', to: '/tools/video', icon: Video, group: 'AI Tools' },
  { label: 'AI Voice', to: '/tools/voice', icon: Mic, group: 'AI Tools' },
  { label: 'AI Music', to: '/tools/music', icon: Music, group: 'AI Tools' },
  { label: 'Photo Editor', to: '/tools/photo-editor', icon: SlidersHorizontal, group: 'AI Tools' },
  { label: 'AI Writing', to: '/tools/writing', icon: PenTool, group: 'AI Tools' },
  { label: 'AI Coding', to: '/tools/coding', icon: Code2, group: 'AI Tools' },
  { label: 'PDF Assistant', to: '/tools/pdf', icon: FileText, group: 'AI Tools' },
  { label: 'Translation', to: '/tools/translation', icon: Languages, group: 'AI Tools' },
  { label: 'My Creations', to: '/creations', icon: FolderOpen, group: 'Library' },
  { label: 'Downloads', to: '/downloads', icon: Download, group: 'Library' },
  { label: 'Credit Wallet', to: '/wallet', icon: Coins, group: 'Account' },
  { label: 'Plans (PKR)', to: '/plans', icon: CreditCard, group: 'Account' },
  { label: 'Payment History', to: '/payments', icon: Receipt, group: 'Account' },
  { label: 'Referrals', to: '/referrals', icon: Gift, group: 'Account' },
  { label: 'Notifications', to: '/notifications', icon: Bell, group: 'Account' },
  { label: 'Profile', to: '/profile', icon: UserIcon, group: 'Account' },
  { label: 'Settings', to: '/settings', icon: Settings, group: 'Account' },
  { label: 'Help Center', to: '/help', icon: HelpCircle, group: 'Account' },
  { label: 'Admin Console', to: '/admin', icon: Shield, group: 'Admin' },
];

export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { path, navigate, user, theme, toggleTheme, logout, searchQuery, setSearchQuery } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const visibleNav = useMemo(
    () => ALL_NAV.filter((item) => item.group !== 'Admin' || user?.role === 'admin'),
    [user?.role],
  );

  const quickMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleNav.filter((item) => item.label.toLowerCase().includes(q)).slice(0, 6);
  }, [searchQuery, visibleNav]);

  const groups: Array<NavItem['group']> = ['Workspace', 'AI Tools', 'Library', 'Account', 'Admin'];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={() => {
            navigate('/');
            setMobileOpen(false);
          }}
          className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
        >
          <MuseLogoMark className="h-9 w-9 sm:h-10 sm:w-10" />
          <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            MUSE AI PK
          </span>
        </button>
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => {
          const items = visibleNav.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group}>
              <p className="px-3 mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-500">
                {group}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = path === item.to;
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => {
                        navigate(item.to);
                        setMobileOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-indigo-600/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-cyan-300'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {user ? (
        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => {
              navigate('/wallet');
              setMobileOpen(false);
            }}
            className="w-full p-3 rounded-xl bg-slate-100 dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 text-left hover:border-indigo-500/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Credit Wallet</span>
              <span className="text-indigo-600 dark:text-cyan-400 font-medium">Top up</span>
            </div>
            <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
              {user.wallet.balance.toLocaleString()}
              <span className="ml-1 font-sans text-xs font-normal text-slate-500">credits</span>
            </p>
          </button>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-[#060913] dark:text-slate-100">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#080C18] sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close drawer backdrop"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white dark:bg-[#080C18] border-r border-slate-200 dark:border-slate-800">
            {renderSidebarContent()}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Workspace header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#060913]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to tool or page…"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-slate-100 dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
              />
              {quickMatches.length > 0 ? (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 shadow-xl py-1 z-50">
                  {quickMatches.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.to}
                        type="button"
                        onClick={() => {
                          navigate(item.to);
                          setSearchQuery('');
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                      >
                        <Icon className="h-3.5 w-3.5 text-indigo-500 dark:text-cyan-400 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => navigate('/wallet')}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 text-xs font-mono font-medium tabular-nums text-slate-900 dark:text-white hover:border-indigo-500/50 cursor-pointer whitespace-nowrap"
              >
                <Coins className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400" />
                {user.wallet.balance.toLocaleString()}
              </button>
            ) : null}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light or dark theme"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/notifications')}
                  aria-label="Notifications"
                  className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                  >
                    <span className="h-7 w-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-semibold text-xs shrink-0">
                      {(user.profile?.fullName || user.email).slice(0, 1).toUpperCase()}
                    </span>
                    <span className="hidden md:inline max-w-[120px] truncate text-slate-800 dark:text-slate-200">
                      {user.profile?.fullName || user.email}
                    </span>
                  </button>

                  {profileMenuOpen ? (
                    <>
                      <button
                        type="button"
                        aria-label="Close profile menu"
                        onClick={() => setProfileMenuOpen(false)}
                        className="fixed inset-0 z-40"
                      />
                      <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white dark:bg-[#0D1326] border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 z-50 text-xs">
                        <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">
                            {user.profile?.fullName || 'Account'}
                          </p>
                          <p className="text-slate-500 truncate">{user.email}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            navigate('/profile');
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Profile & Verification
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            navigate('/settings');
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Settings
                        </button>
                        {user.role === 'admin' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              navigate('/admin');
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 dark:text-cyan-400 cursor-pointer"
                          >
                            Admin Console
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            void logout();
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-red-500/10 text-red-600 dark:text-red-400 flex items-center gap-2 cursor-pointer border-t border-slate-200 dark:border-slate-800 mt-1 pt-2"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Sign Out
                        </button>
                      </div>
                    </>
                  ) : null}
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
              >
                Sign In
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
