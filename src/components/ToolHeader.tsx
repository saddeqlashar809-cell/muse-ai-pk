import { ArrowLeft, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { AiTool } from '../types';

export function ToolHeader({
  slug,
  fallbackTitle,
  fallbackDescription,
}: {
  slug: string;
  fallbackTitle: string;
  fallbackDescription: string;
}) {
  const { tools, navigate } = useApp();
  const tool: AiTool | undefined = tools.find((t) => t.slug === slug);

  return (
    <div className="mb-6 pb-5 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
      <button
        type="button"
        onClick={() => navigate('/tools')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to AI Tools
      </button>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {tool?.name || fallbackTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {tool?.description || fallbackDescription}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 shrink-0 tabular-nums">
          <span className="font-mono font-semibold text-slate-900 dark:text-white">
            {tool ? `${tool.creditCost} credits` : '—'}
          </span>
          <span aria-hidden="true">·</span>
          <span>{tool?.model || 'server adapter'}</span>
        </div>
      </div>

      {tool && !tool.enabled ? (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>This tool is currently paused by the administrator.</span>
        </div>
      ) : null}

      {tool && tool.requiresPaidKey ? (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-blue-500/10 border border-blue-500/25 text-xs text-blue-800 dark:text-blue-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            This tool connects to a paid-tier model ({tool.model}). If the server key is not enabled for billing or quota, the request will display an explicit status error and automatically refund your credits.
          </span>
        </div>
      ) : null}

      {tool && tool.providerConfigured === false ? (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Server AI provider is not currently configured. Generations cannot run until server environment secrets are set.
          </span>
        </div>
      ) : null}
    </div>
  );
}
