import type { ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import { MuseLogoMark } from './Logo';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { path, navigate, user, settings } = useApp();

  const navLinks = [
    { label: 'Tools', to: '/tools' },
    { label: 'Pricing', to: '/plans' },
    { label: 'Help', to: '/help' },
    { label: 'Contact', to: '/contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-[#060913] dark:text-slate-100">
      {settings.announcementBanner ? (
        <div className="bg-indigo-600 text-white text-xs py-2 px-4 text-center">
          {settings.announcementBanner}
        </div>
      ) : null}

      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 dark:border-slate-800/80 bg-white/90 dark:bg-[#060913]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MuseLogoMark className="h-9 w-9 sm:h-10 sm:w-10" />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
              MUSE AI PK
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            {navLinks.map((link) => (
              <button
                key={link.to}
                type="button"
                onClick={() => navigate(link.to)}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-slate-900 dark:hover:text-white ${
                  path === link.to ? 'text-indigo-600 dark:text-cyan-400' : ''
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => navigate(user ? '/dashboard' : '/login')}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Open Dashboard' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#080C18]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <MuseLogoMark className="h-9 w-9 sm:h-10 sm:w-10" />
              <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                MUSE AI PK
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-xs">
              One platform, multiple AI tools, one credit wallet. Designed for creators, students, developers, and teams across Pakistan.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">Platform</p>
            <div className="flex flex-col items-start gap-2 text-slate-600 dark:text-slate-400">
              <button type="button" onClick={() => navigate('/tools')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">AI Tools Library</button>
              <button type="button" onClick={() => navigate('/plans')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Subscription Plans (PKR)</button>
              <button type="button" onClick={() => navigate('/register')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Create Account</button>
              <button type="button" onClick={() => navigate('/login')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Member Sign In</button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">Support</p>
            <div className="flex flex-col items-start gap-2 text-slate-600 dark:text-slate-400">
              <button type="button" onClick={() => navigate('/help')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Help Center</button>
              <button type="button" onClick={() => navigate('/contact')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Contact Us</button>
              <button type="button" onClick={() => navigate('/admin/login')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Admin Portal</button>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <p className="font-semibold text-slate-900 dark:text-white">Legal & Billing</p>
            <div className="flex flex-col items-start gap-2 text-slate-600 dark:text-slate-400">
              <button type="button" onClick={() => navigate('/privacy')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Privacy Policy</button>
              <button type="button" onClick={() => navigate('/terms')} className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer">Terms & Conditions</button>
              <span className="text-slate-500 dark:text-slate-500">JazzCash · Easypaisa · Bank Transfer</span>
            </div>
          </div>
        </div>
        <div className="border-t border-slate-200 dark:border-slate-800/70 py-4 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-500">
            <span>© {new Date().getFullYear()} MUSE AI PK. All rights reserved.</span>
            <span>{settings.supportEmail}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
