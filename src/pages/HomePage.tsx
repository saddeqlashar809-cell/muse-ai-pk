import { ArrowRight, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';

const HERO_IMG = '/src/assets/images/hero_studio_backdrop_1798296455022.jpg';
const IMAGE_SHOWCASE = '/src/assets/images/showcase_image_gen_1798296454704.jpg';
const VIDEO_SHOWCASE = '/src/assets/images/showcase_video_gen_1798296455061.jpg';
const AUDIO_SHOWCASE = '/src/assets/images/showcase_voice_music_1798296454800.jpg';
const WORKSPACE_SHOWCASE = '/src/assets/images/showcase_pakistan_creative_1798296456352.jpg';

export function HomePage() {
  const { navigate, user, plans, tools } = useApp();

  return (
    <div className="bg-slate-50 dark:bg-[#060913]">
      {/* Hero section */}
      <section className="relative overflow-hidden border-b border-slate-200 dark:border-slate-800/70">
        <div className="absolute inset-0 bg-[#060913]">
          <img
            src={HERO_IMG}
            alt="Minimalist architectural studio environment"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#060913]/95 via-[#060913]/75 to-[#060913]/40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-20 sm:py-28 lg:py-32">
          <div className="max-w-2xl space-y-6">
            <p className="text-xs font-medium text-cyan-300 tracking-wide">
              Built for creators, students, and developers across Pakistan
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              One workspace for every AI tool you actually use.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Chat, write, code, summarize PDFs, translate Urdu and English, and synthesize studio voice—all powered by one transparent credit wallet with PKR billing.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate(user ? '/dashboard' : '/register')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer"
              >
                {user ? 'Open Dashboard' : 'Create Free Account'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/tools')}
                className="px-6 py-3 rounded-lg text-sm font-semibold text-white border border-slate-600 hover:border-slate-400 transition-colors cursor-pointer"
              >
                Browse AI Tools
              </button>
            </div>
            <div className="pt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
              <span>JazzCash</span>
              <span aria-hidden="true">·</span>
              <span>Easypaisa</span>
              <span aria-hidden="true">·</span>
              <span>Bank Transfer</span>
              <span aria-hidden="true">·</span>
              <span>Automatic refunds on failed runs</span>
            </div>
          </div>
        </div>
      </section>

      {/* Studio capabilities asymmetric bento */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-10">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ten focused studios backed by a single credit ledger.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Every generation validates your balance on the server, records an exact ledger entry, and refunds automatically if an upstream provider rejects or fails the call.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <article className="lg:col-span-2 group rounded-2xl overflow-hidden bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800/80 flex flex-col">
            <div className="relative h-64 sm:h-72 bg-slate-900 overflow-hidden">
              <img
                src={WORKSPACE_SHOWCASE}
                alt="Software architect working inside a dark minimalist studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-slate-200">
                <span>01. Conversation, Writing & Code</span>
                <span className="font-mono tabular-nums">2–5 credits / run</span>
              </div>
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  AI Chat, Writing, Coding, PDF & Translation
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Real-time streaming chat with Urdu and English fluency, 8 writing workflows, multi-language code review and debugging, uploaded PDF question answering, and Russian/Arabic/Urdu translation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/tools/chat')}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Open AI Chat
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>

          <article className="group rounded-2xl overflow-hidden bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800/80 flex flex-col">
            <div className="relative h-64 sm:h-72 bg-slate-900 overflow-hidden">
              <img
                src={AUDIO_SHOWCASE}
                alt="Broadcast condenser microphone and audio mixer"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-slate-200">
                <span>02. Audio Studio</span>
                <span className="font-mono tabular-nums">WAV & MP3</span>
              </div>
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Voice & Music Studios
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Generate downloadable WAV narration with multiple voice personas and style guidance, plus a Lyria 4 music adapter with clear provider status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/tools/voice')}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Try AI Voice
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>

          <article className="group rounded-2xl overflow-hidden bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800/80 flex flex-col">
            <div className="relative h-56 bg-slate-900 overflow-hidden">
              <img
                src={IMAGE_SHOWCASE}
                alt="Architectural glass pavilion reflection"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <span className="absolute bottom-3 left-5 text-xs text-slate-200">03. Visual Studio</span>
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Image Generator & Photo Editor
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Browser-local Canvas editing (resize, rotate, contrast, filters) ready immediately, paired with server AI image generation and transform adapters.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/tools/photo-editor')}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Open Photo Editor
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>

          <article className="lg:col-span-2 group rounded-2xl overflow-hidden bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row">
            <div className="relative sm:w-1/2 min-h-[220px] bg-slate-900 overflow-hidden">
              <img
                src={VIDEO_SHOWCASE}
                alt="Hunza Valley mountains in northern Pakistan at blue hour"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              />
            </div>
            <div className="p-6 sm:w-1/2 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">04. Cinema Adapter</p>
                <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  Video Generation (Text & Image-to-Video)
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Configure duration, 16:9 or 9:16 aspect ratio, and reference frames via our Omni Flash server adapter. Unconfigured or restricted tiers display explicit status and refund credits automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/tools/video')}
                className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
              >
                Inspect Video Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </article>
        </div>
      </section>

      {/* Transparent Tool Cost Ledger */}
      <section className="border-y border-slate-200 dark:border-slate-800/70 bg-white dark:bg-[#080C18]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Tool credit pricing
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Server-enforced and configurable from the Admin Dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/tools')}
              className="self-start text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              View full library →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-3 pr-4 font-medium">Tool</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Model</th>
                  <th className="py-3 px-4 font-medium">Availability</th>
                  <th className="py-3 pl-4 font-medium text-right">Credits / Run</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {tools.map((tool) => (
                  <tr key={tool.id} className="hover:bg-slate-50 dark:hover:bg-[#0D1326] transition-colors">
                    <td className="py-3 pr-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(tool.route)}
                        className="hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer"
                      >
                        {tool.name}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {tool.category}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {tool.model}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {!tool.enabled
                        ? 'Disabled by admin'
                        : tool.requiresPaidKey
                          ? 'Requires billing-enabled key'
                          : 'Included in core API'}
                    </td>
                    <td className="py-3 pl-4 font-mono text-xs font-semibold text-slate-900 dark:text-white text-right tabular-nums whitespace-nowrap">
                      {tool.creditCost}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PKR Subscription plans preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 space-y-10">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Simple PKR subscription plans.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Pay manually via JazzCash, Easypaisa, or Bank Transfer. Every payment is verified by an administrator before credits are allocated.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
                plan.recommended
                  ? 'bg-white dark:bg-[#0D1326] border-indigo-500/70'
                  : 'bg-white dark:bg-[#0B1020] border-slate-200 dark:border-slate-800/80'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-900 dark:text-white text-base font-display">
                    {plan.name}
                  </span>
                  <span>{plan.durationDays} days</span>
                </div>

                <div className="flex items-baseline gap-1 tabular-nums">
                  <span className="text-xs font-medium text-slate-500">Rs</span>
                  <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">
                    {plan.pricePkr.toLocaleString()}
                  </span>
                </div>

                <p className="text-xs font-mono text-indigo-600 dark:text-cyan-400 tabular-nums">
                  {plan.creditsConfirmed
                    ? `${plan.credits.toLocaleString()} credits allocated`
                    : 'Credits: Admin-configurable (pending confirmation)'}
                </p>

                <ul className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => navigate('/plans')}
                className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  plan.recommended
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                    : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {plan.creditsConfirmed ? 'Select Plan' : 'Awaiting Confirmation'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
