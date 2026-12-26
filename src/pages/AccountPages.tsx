import { useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Download, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  apiFetch,
  downloadTextFile,
  formatDateShort,
  formatDateTime,
  mediaUrlWithAuth,
  readFileAsDataUrl,
} from '../lib/api';
import type {
  CreationItem,
  CreditTransaction,
  Payment,
  PaymentMethod,
  Plan,
  Subscription,
  WalletSummary,
} from '../types';

export function CreationsPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<CreationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ items: CreationItem[] }>('/api/creations');
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDownload = async (item: CreationItem) => {
    try {
      await apiFetch(`/api/creations/${item.id}/download`, { method: 'POST' });
      if (item.textContent) {
        downloadTextFile(`${item.toolName.toLowerCase().replace(/\s+/g, '-')}-${item.id}.txt`, item.textContent);
      } else if (item.mediaDataUrl) {
        const a = document.createElement('a');
        a.href = mediaUrlWithAuth(item.mediaDataUrl);
        a.download = `muse-ai-${item.id}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      void load();
      toast('Download recorded.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Download failed.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/creations/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast('Creation removed.', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">My Creations</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Your private library of generated text, code, audio, images, and video.</p>
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading creations…</p>
      ) : items.length === 0 ? (
        <div className="p-12 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 text-center text-sm text-slate-500">
          No saved creations yet. Run any AI tool to populate your library.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div key={item.id} className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.toolName} · {formatDateTime(item.createdAt)}</p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">{item.downloadCount} dl</span>
              </div>

              {item.textContent ? (
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-4 whitespace-pre-wrap leading-relaxed">
                  {item.textContent}
                </p>
              ) : null}

              {item.contentType === 'audio' && item.mediaDataUrl ? (
                <audio controls src={mediaUrlWithAuth(item.mediaDataUrl)} className="w-full" />
              ) : null}

              {item.contentType === 'image' && item.mediaDataUrl ? (
                <img src={mediaUrlWithAuth(item.mediaDataUrl)} alt={item.title} referrerPolicy="no-referrer" className="rounded-lg max-h-48 object-cover" />
              ) : null}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => void handleDownload(item)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(item.id)}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DownloadsPage() {
  const [items, setItems] = useState<CreationItem[]>([]);
  useEffect(() => {
    apiFetch<{ items: CreationItem[] }>('/api/downloads')
      .then((res) => setItems(res.items))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Download History</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Files exported from your creations library.</p>
      </div>
      <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
        {items.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">No downloads recorded yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 font-medium">Title</th>
                <th className="py-3 px-4 font-medium">Tool</th>
                <th className="py-3 px-4 font-medium text-right">Downloads</th>
                <th className="py-3 px-4 font-medium text-right">Last Downloaded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{item.title}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{item.toolName}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">{item.downloadCount}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-500">
                    {item.lastDownloadedAt ? formatDateTime(item.lastDownloadedAt) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function WalletPage() {
  const { updateWalletBalance, navigate, toast } = useApp();
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [txs, setTxs] = useState<CreditTransaction[]>([]);
  const [coupon, setCoupon] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const res = await apiFetch<{ wallet: WalletSummary; transactions: CreditTransaction[] }>('/api/wallet');
    setWallet(res.wallet);
    setTxs(res.transactions);
    updateWalletBalance(res.wallet.balance);
  };

  useEffect(() => {
    void load().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRedeem = async (e: FormEvent) => {
    e.preventDefault();
    if (!coupon.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ creditsAdded: number; wallet: WalletSummary }>('/api/coupons/redeem', {
        method: 'POST',
        body: JSON.stringify({ code: coupon }),
      });
      toast(`${res.creditsAdded} promo credits added to your wallet.`, 'success');
      setCoupon('');
      void load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Coupon invalid.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Credit Wallet</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">One unified balance covering every studio tool with automatic failure refunds.</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/plans')}
          className="self-start px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
        >
          Buy Credits (PKR)
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Available balance</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{(wallet?.balance ?? 0).toLocaleString()}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Total purchased</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{(wallet?.totalPurchased ?? 0).toLocaleString()}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Total spent</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{(wallet?.totalSpent ?? 0).toLocaleString()}</p>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Total refunded</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{(wallet?.totalRefunded ?? 0).toLocaleString()}</p>
        </div>
      </div>

      <form onSubmit={handleRedeem} className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 items-end">
        <label className="flex-1 w-full space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Redeem promo coupon</span>
          <input
            type="text"
            value={coupon}
            onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            placeholder="Enter code (e.g. MUSEPK50)"
            className="w-full px-3.5 py-2 rounded-lg text-sm font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer whitespace-nowrap"
        >
          {submitting ? 'Applying…' : 'Apply Code'}
        </button>
      </form>

      <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-3 px-4 font-medium">Description</th>
              <th className="py-3 px-4 font-medium">Type</th>
              <th className="py-3 px-4 font-medium text-right">Amount</th>
              <th className="py-3 px-4 font-medium text-right">Balance After</th>
              <th className="py-3 px-4 font-medium text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
            {txs.length === 0 ? (
              <tr><td colSpan={5} className="py-8 text-center text-slate-500">No ledger transactions yet.</td></tr>
            ) : (
              txs.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-4 text-slate-800 dark:text-slate-200">{tx.description}</td>
                  <td className="py-3 px-4 text-slate-500 capitalize">{tx.type.replace('_', ' ')}</td>
                  <td className={`py-3 px-4 font-mono text-right tabular-nums font-semibold ${tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                  </td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums text-slate-700 dark:text-slate-300">{tx.balanceAfter.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">{formatDateTime(tx.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PlansPage() {
  const { plans, user, navigate, toast } = useApp();
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);
  const [methodId, setMethodId] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [receipt, setReceipt] = useState<{ name: string; dataUrl: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ methods: PaymentMethod[] }>('/api/public/payment-methods')
      .then((res) => {
        setMethods(res.methods);
        const preferred = res.methods.find((m) => m.id === 'pm_easypaisa') || res.methods[0];
        if (preferred) setMethodId(preferred.id);
      })
      .catch(() => {});
  }, []);

  const selectedMethod = methods.find((m) => m.id === methodId);

  const handleReceiptFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
      toast('Receipt must be an image under 5 MB.', 'error');
      return;
    }
    const dataUrl = await readFileAsDataUrl(file);
    setReceipt({ name: file.name, dataUrl });
  };

  const handleSubmitPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedPlan) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/payments', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan.id,
          paymentMethodId: methodId,
          senderName,
          senderNumber,
          transactionId,
          receiptDataUrl: receipt?.dataUrl,
          receiptOriginalName: receipt?.name,
        }),
      });
      toast('Payment submitted for admin verification. Credits activate after approval.', 'success');
      setSelectedPlan(null);
      setSenderName('');
      setSenderNumber('');
      setTransactionId('');
      setReceipt(null);
      navigate('/payments');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Subscription Plans (PKR)
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Payments are never auto-approved from a screenshot or transaction ID alone. An administrator verifies every transfer before activating your plan and crediting your wallet.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
              plan.recommended
                ? 'bg-white dark:bg-[#0D1326] border-indigo-500/70'
                : 'bg-white dark:bg-[#0B1020] border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{plan.name}</h2>
                <span className="text-xs text-slate-500">{plan.durationDays} days</span>
              </div>
              <div className="flex items-baseline gap-1 tabular-nums">
                <span className="text-xs text-slate-500">Rs</span>
                <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">{plan.pricePkr.toLocaleString()}</span>
              </div>
              <p className="text-xs font-mono text-indigo-600 dark:text-cyan-400">
                {plan.creditsConfirmed ? `${plan.credits.toLocaleString()} credits` : 'Admin-configurable (pending confirmation)'}
              </p>
              {plan.creditsNote ? (
                <p className="text-[11px] leading-relaxed p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200">
                  {plan.creditsNote}
                </p>
              ) : null}
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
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
              disabled={!plan.enabled || !plan.creditsConfirmed}
              onClick={() => {
                if (!user) {
                  navigate('/login');
                  return;
                }
                setSelectedPlan(plan);
              }}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-400 disabled:dark:bg-slate-800 disabled:text-slate-100 disabled:dark:text-slate-400 text-white cursor-pointer disabled:cursor-not-allowed"
            >
              {!plan.enabled || !plan.creditsConfirmed ? 'Awaiting Admin Confirmation' : `Pay Rs ${plan.pricePkr.toLocaleString()}`}
            </button>
          </div>
        ))}
      </div>

      {selectedPlan ? (
        <div className="rounded-2xl bg-white dark:bg-[#0B1020] border border-indigo-500/50 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Complete PKR Payment — {selectedPlan.name}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                Amount: Rs {selectedPlan.pricePkr.toLocaleString()} · Credits after approval: {selectedPlan.credits.toLocaleString()}
              </p>
            </div>
            <button type="button" onClick={() => setSelectedPlan(null)} className="text-xs text-slate-500 hover:text-white cursor-pointer">
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {methods.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethodId(m.id)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border cursor-pointer ${
                      methodId === m.id
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              {selectedMethod ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#060913] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <p><span className="text-slate-500">Payment Method:</span> <span className="font-medium text-slate-900 dark:text-white">{selectedMethod.name}</span></p>
                  {selectedMethod.bankName ? (
                    <p><span className="text-slate-500">Bank:</span> <span className="font-medium text-slate-900 dark:text-white">{selectedMethod.bankName}</span></p>
                  ) : null}
                  <p><span className="text-slate-500">Account Holder Name:</span> <span className="font-medium text-slate-900 dark:text-white">{selectedMethod.accountTitle}</span></p>
                  <p className="flex items-center justify-between gap-2">
                    <span>
                      <span className="text-slate-500">Account / Number:</span>{' '}
                      <span className="font-mono font-semibold text-indigo-600 dark:text-cyan-400">{selectedMethod.accountNumber}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(selectedMethod.accountNumber);
                        toast(`${selectedMethod.name} number copied.`, 'success');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Copy className="h-3 w-3" />
                      Copy Number
                    </button>
                  </p>
                  <p><span className="text-slate-500">Currency:</span> <span className="font-medium text-slate-900 dark:text-white">PKR</span></p>
                  <p className="pt-2 text-slate-600 dark:text-slate-400 leading-relaxed">{selectedMethod.instructions}</p>
                </div>
              ) : null}
            </div>

            <form onSubmit={handleSubmitPayment} className="space-y-3.5">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Sender account name</span>
                <input required value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="Name on JazzCash / Easypaisa / Bank" className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Sender phone / account number</span>
                <input required value={senderNumber} onChange={(e) => setSenderNumber(e.target.value)} placeholder="03XX-XXXXXXX" className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Transaction ID (TID / Reference)</span>
                <input required minLength={4} value={transactionId} onChange={(e) => setTransactionId(e.target.value)} placeholder="e.g. TXN123456789" className="w-full px-3 py-2 rounded-lg text-sm font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
              </label>
              <label className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleReceiptFile(e.target.files?.[0])} />
                <Upload className="h-4 w-4 text-indigo-500" />
                {receipt ? receipt.name : 'Optional: Attach payment receipt screenshot'}
              </label>
              <p className="text-[11px] text-slate-500">Never enter your mobile wallet PIN, MPIN, OTP, or bank password.</p>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                {submitting ? 'Submitting…' : 'Submit for Verification'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PaymentHistoryPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ payments: Payment[] }>('/api/payments'),
      apiFetch<{ subscriptions: Subscription[] }>('/api/subscriptions'),
    ])
      .then(([p, s]) => {
        setPayments(p.payments);
        setSubs(s.subscriptions);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Payment History</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Track submitted PKR transfers and active subscription periods.</p>
      </div>

      {subs.length > 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Subscriptions</h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {subs.map((s) => (
              <div key={s.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-slate-900 dark:text-white">{s.planName} · {s.creditsAllocated.toLocaleString()} credits</span>
                <span className="text-slate-500 tabular-nums">Valid until {formatDateShort(s.expiresAt)} · {s.status}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-3 px-4 font-medium">Plan</th>
              <th className="py-3 px-4 font-medium">Method</th>
              <th className="py-3 px-4 font-medium">Transaction ID</th>
              <th className="py-3 px-4 font-medium text-right">Amount</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Submitted</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
            {payments.length === 0 ? (
              <tr><td colSpan={6} className="py-10 text-center text-slate-500">No payment submissions yet.</td></tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{p.planName}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{p.paymentMethodName}</td>
                  <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">{p.transactionId}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">Rs {p.amountPkr.toLocaleString()}</td>
                  <td className="py-3 px-4 capitalize">
                    <span className={p.status === 'approved' ? 'text-emerald-600 dark:text-emerald-400' : p.status === 'rejected' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}>
                      {p.status}
                    </span>
                    {p.rejectionReason ? <span className="block text-[11px] text-slate-500">{p.rejectionReason}</span> : null}
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ReferralsPage() {
  const { toast } = useApp();
  const [data, setData] = useState<{
    referralCode: string;
    rewardPerReferral: number;
    totalEarned: number;
    records: Array<{ id: string; referredEmail: string; rewardCredits: number; status: string; createdAt: string }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<NonNullable<typeof data>>('/api/referrals')
      .then(setData)
      .catch(() => {});
  }, []);

  const link = data ? `${window.location.origin}/register?ref=${data.referralCode}` : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Referral Center</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Invite friends to MUSE AI PK and earn {data?.rewardPerReferral ?? 50} credits per eligible signup. Self-referrals are automatically blocked.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-3">
          <p className="text-xs text-slate-500">Your referral link</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input readOnly value={link} className="flex-1 px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(link);
                toast('Referral link copied.', 'success');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Link
            </button>
          </div>
          <p className="text-xs text-slate-500">Code: <span className="font-mono text-slate-900 dark:text-white">{data?.referralCode || '—'}</span></p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-col justify-center">
          <p className="text-xs text-slate-500">Total credits earned</p>
          <p className="font-mono text-3xl font-semibold tabular-nums text-slate-900 dark:text-white mt-1">
            {(data?.totalEarned ?? 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-3 px-4 font-medium">Referred User</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Reward</th>
              <th className="py-3 px-4 font-medium text-right">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
            {!data || data.records.length === 0 ? (
              <tr><td colSpan={4} className="py-10 text-center text-slate-500">No referrals tracked yet.</td></tr>
            ) : (
              data.records.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4 text-slate-900 dark:text-white">{r.referredEmail}</td>
                  <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-400">{r.status}</td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums text-emerald-600 dark:text-emerald-400">+{r.rewardCredits}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-500">{formatDateShort(r.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { toast } = useApp();
  const [items, setItems] = useState<Array<{ id: string; title: string; message: string; kind: string; read: boolean; createdAt: string }>>([]);

  const load = async () => {
    const res = await apiFetch<{ items: typeof items }>('/api/notifications');
    setItems(res.items);
  };

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  const markAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    toast('All notifications marked read.', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">Billing reviews, referral rewards, and platform announcements.</p>
        </div>
        <button
          type="button"
          onClick={() => void markAllRead()}
          className="text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
        >
          Mark all read
        </button>
      </div>

      <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
        {items.length === 0 ? (
          <p className="p-10 text-center text-xs text-slate-500">You are all caught up.</p>
        ) : (
          items.map((n) => (
            <div key={n.id} className={`p-5 space-y-1 ${n.read ? 'opacity-70' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                <span className="text-[11px] text-slate-500 tabular-nums">{formatDateTime(n.createdAt)}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
