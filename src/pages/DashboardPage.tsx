import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Code2,
  FileText,
  Image as ImageIcon,
  Languages,
  MessageSquare,
  Mic,
  Music,
  PenTool,
  SlidersHorizontal,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiFetch, formatDateTime } from '../lib/api';
import { MuseLogoMark } from '../components/Logo';
import type { AiTool } from '../types';

const TOOL_ICONS: Record<string, typeof MessageSquare> = {
  chat: MessageSquare,
  writing: PenTool,
  coding: Code2,
  pdf: FileText,
  translation: Languages,
  voice: Mic,
  image: ImageIcon,
  'photo-editor': SlidersHorizontal,
  video: Video,
  music: Music,
};

interface DashboardStats {
  wallet: { balance: number; totalPurchased: number; totalSpent: number; totalRefunded: number };
  activeSubscription: { planName: string; expiresAt: string } | null;
  recentGenerations: Array<{
    id: string;
    toolName: string;
    prompt: string;
    status: string;
    creditsCharged: number;
    createdAt: string;
  }>;
  pendingPayments: number;
  unreadNotifications: number;
  totalCreations: number;
  geminiConfigured: boolean;
}

export function DashboardPage() {
  const { user, tools, navigate } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    apiFetch<DashboardStats>('/api/dashboard')
      .then(setStats)
      .catch(() => {});
  }, []);

  const balance = stats?.wallet.balance ?? user?.wallet.balance ?? 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <MuseLogoMark className="h-12 w-12 sm:h-14 sm:w-14" />
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Welcome, {user?.profile?.fullName?.split(' ')[0] || 'Creator'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Launch any studio below or manage your PKR credits and subscription.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/plans')}
          className="self-start px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
        >
          Upgrade Plan (PKR)
        </button>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs text-slate-500">Credit balance</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {balance.toLocaleString()}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs text-slate-500">Saved creations</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {(stats?.totalCreations ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs text-slate-500">Active plan</p>
          <p className="text-lg font-semibold text-slate-900 dark:text-white truncate">
            {stats?.activeSubscription?.planName || 'Starter Wallet'}
          </p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-xs text-slate-500">Pending payments</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
            {stats?.pendingPayments ?? 0}
          </p>
        </div>
      </div>

      {/* Quick launch grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            AI Studios
          </h2>
          <button
            type="button"
            onClick={() => navigate('/tools')}
            className="text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
          >
            All tools →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tools.slice(0, 6).map((tool) => {
            const Icon = TOOL_ICONS[tool.slug] || MessageSquare;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => navigate(tool.route)}
                className="text-left p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="h-9 w-9 rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {tool.creditCost} cr
                  </span>
                </div>
                <div className="space-y-1">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {tool.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {tool.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent generations table */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={() => navigate('/creations')}
            className="text-xs font-medium text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
          >
            View creations →
          </button>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          {!stats || stats.recentGenerations.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900 dark:text-white">No generations yet</p>
              <p className="text-xs text-slate-500">
                Start with AI Chat, Writing, Coding, PDF Assistant, Translation, or Voice Studio.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-3 px-4 font-medium">Tool</th>
                  <th className="py-3 px-4 font-medium">Prompt</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Credits</th>
                  <th className="py-3 px-4 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {stats.recentGenerations.map((g) => (
                  <tr key={g.id} className="hover:bg-slate-50 dark:hover:bg-[#0D1326]">
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {g.toolName}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {g.prompt}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap capitalize text-slate-700 dark:text-slate-300">
                      {g.status}
                    </td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-900 dark:text-white">
                      {g.creditsCharged}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">
                      {formatDateTime(g.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

export function ToolsCatalogPage() {
  const { tools, navigate } = useApp();
  const [category, setCategory] = useState<string>('All');
  const categories = ['All', 'Conversation', 'Writing & Code', 'Documents', 'Audio', 'Visual'];

  const filtered = tools.filter((t: AiTool) => category === 'All' || t.category === category);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          AI Tools Library
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Every studio has a dedicated interface, transparent credit cost, and server-side error protection with automatic refunds.
        </p>
      </div>

      {/* Interactive segmented filter tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 w-fit">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              category === cat
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((tool) => {
          const Icon = TOOL_ICONS[tool.slug] || MessageSquare;
          return (
            <div
              key={tool.id}
              className="p-6 rounded-2xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="h-10 w-10 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-cyan-400 flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="text-right text-xs tabular-nums">
                    <p className="font-mono font-semibold text-slate-900 dark:text-white">
                      {tool.creditCost} credits
                    </p>
                    <p className="text-slate-500">{tool.category}</p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {tool.name}
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {tool.description}
                  </p>
                </div>

                <p className="text-[11px] font-mono text-slate-500">
                  {tool.model} · {!tool.enabled ? 'Disabled' : tool.requiresPaidKey ? 'Billing-enabled key required' : 'Core API ready'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate(tool.route)}
                className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                Open Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
