import type { ReactNode } from 'react';
import { Lock, Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function RequireUser({ children }: { children: ReactNode }) {
  const { user, navigate } = useApp();
  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-20 text-center space-y-5">
        <div className="mx-auto h-12 w-12 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-cyan-400 flex items-center justify-center">
          <Lock className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Sign in to access your workspace
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Your AI creations, credit wallet, PKR payments, and conversations are protected inside your private account.
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Create Account
          </button>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, navigate } = useApp();
  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto py-20 text-center space-y-5">
        <div className="mx-auto h-12 w-12 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-cyan-400 flex items-center justify-center">
          <Shield className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Administrator access required
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sign in through the administrator portal to manage users, AI tools, PKR payment verification, and subscription plans.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/login')}
          className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
        >
          Go to Admin Login
        </button>
      </div>
    );
  }
  return <>{children}</>;
}
