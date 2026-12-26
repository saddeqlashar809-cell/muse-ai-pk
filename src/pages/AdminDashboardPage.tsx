import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, formatDateTime, mediaUrlWithAuth } from '../lib/api';
import type { AiTool, CurrentUser, Payment, PaymentMethod, Plan } from '../types';

type AdminTab = 'overview' | 'users' | 'tools' | 'payments' | 'plans' | 'credits' | 'referrals' | 'support' | 'audit' | 'setup';

interface OverviewData {
  totalUsers: number;
  activeUsers: number;
  totalRevenuePkr: number;
  totalCreditsSold: number;
  pendingPayments: number;
  totalGenerations: number;
  failedGenerations: number;
  activeSubscriptions: number;
  openTickets: number;
  geminiConfigured: boolean;
}

export function AdminDashboardPage() {
  const { toast, refreshPublicCatalog } = useApp();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<CurrentUser[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [tools, setTools] = useState<AiTool[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [creditLogs, setCreditLogs] = useState<Array<{ id: string; userId: string; type: string; amount: number; balanceAfter: number; description: string; createdAt: string }>>([]);
  const [referrals, setReferrals] = useState<Array<{ id: string; referrerEmail: string; referredEmail: string; rewardCredits: number; status: string; createdAt: string }>>([]);
  const [coupons, setCoupons] = useState<Array<{ id: string; code: string; credits: number; maxUses: number; usedBy: string[]; enabled: boolean }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; name: string; email: string; subject: string; message: string; status: string; adminReply?: string; createdAt: string }>>([]);
  const [logs, setLogs] = useState<Array<{ id: string; actorEmail: string; action: string; targetType: string; details: string; createdAt: string }>>([]);

  // Forms state
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponCredits, setNewCouponCredits] = useState(50);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMessage, setAnnounceMessage] = useState('');
  const [premiumDraftCredits, setPremiumDraftCredits] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState<{
    title: string;
    fields: Array<{ key: string; label: string; value: string; type?: 'text' | 'number' }>;
    onConfirm: (values: Record<string, string>) => Promise<void>;
  } | null>(null);

  const openDialog = (
    title: string,
    fields: Array<{ key: string; label: string; value: string; type?: 'text' | 'number' }>,
    onConfirm: (values: Record<string, string>) => Promise<void>,
  ) => setDialog({ title, fields, onConfirm });

  const loadTab = async (activeTab: AdminTab) => {
    try {
      if (activeTab === 'overview') {
        const res = await apiFetch<OverviewData>('/api/admin/overview');
        setOverview(res);
      } else if (activeTab === 'users') {
        const res = await apiFetch<{ users: CurrentUser[] }>(`/api/admin/users?q=${encodeURIComponent(userSearch)}`);
        setUsers(res.users);
      } else if (activeTab === 'tools') {
        const res = await apiFetch<{ tools: AiTool[] }>('/api/admin/tools');
        setTools(res.tools);
      } else if (activeTab === 'payments') {
        const res = await apiFetch<{ payments: Payment[]; methods: PaymentMethod[] }>('/api/admin/payments');
        setPayments(res.payments);
        setMethods(res.methods);
      } else if (activeTab === 'plans') {
        const res = await apiFetch<{ plans: Plan[] }>('/api/admin/plans');
        setPlans(res.plans);
      } else if (activeTab === 'credits') {
        const res = await apiFetch<{ transactions: typeof creditLogs }>('/api/admin/credits/logs');
        setCreditLogs(res.transactions);
      } else if (activeTab === 'referrals') {
        const [r, c] = await Promise.all([
          apiFetch<{ referrals: typeof referrals }>('/api/admin/referrals'),
          apiFetch<{ coupons: typeof coupons }>('/api/admin/coupons'),
        ]);
        setReferrals(r.referrals);
        setCoupons(c.coupons);
      } else if (activeTab === 'support') {
        const res = await apiFetch<{ tickets: typeof tickets }>('/api/admin/tickets');
        setTickets(res.tickets);
      } else if (activeTab === 'audit') {
        const res = await apiFetch<{ logs: typeof logs }>('/api/admin/audit-logs');
        setLogs(res.logs);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load admin data.', 'error');
    }
  };

  useEffect(() => {
    void loadTab(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleToggleUserStatus = async (u: CurrentUser) => {
    const nextStatus = u.status === 'active' ? 'suspended' : 'active';
    await apiFetch(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    toast(`Account set to ${nextStatus}.`, 'success');
    void loadTab('users');
  };

  const handleAdjustCredits = (userId: string) => {
    openDialog(
      'Adjust User Credits',
      [
        { key: 'amount', label: 'Credit delta (e.g. 500 or -100)', value: '100', type: 'number' },
        { key: 'reason', label: 'Reason', value: 'Admin panel adjustment' },
      ],
      async (vals) => {
        const amount = Number(vals.amount);
        if (!Number.isFinite(amount) || amount === 0) return;
        await apiFetch('/api/admin/credits/adjust', {
          method: 'POST',
          body: JSON.stringify({ userId, amount, reason: vals.reason || 'Admin panel adjustment' }),
        });
        toast('Credits adjusted.', 'success');
        void loadTab('users');
      },
    );
  };

  const handleUpdateTool = async (t: AiTool, patch: Partial<AiTool>) => {
    await apiFetch(`/api/admin/tools/${t.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    toast(`Updated ${t.name}.`, 'success');
    void loadTab('tools');
    void refreshPublicCatalog();
  };

  const handleApprovePayment = async (p: Payment) => {
    await apiFetch(`/api/admin/payments/${p.id}/approve`, { method: 'POST' });
    toast(`Approved Rs ${p.amountPkr} & allocated ${p.creditsToAllocate.toLocaleString()} credits.`, 'success');
    void loadTab('payments');
  };

  const handleRejectPayment = (p: Payment) => {
    openDialog(
      `Reject Payment (${p.transactionId})`,
      [{ key: 'reason', label: 'Rejection reason for user', value: 'Transaction ID could not be verified' }],
      async (vals) => {
        if (!vals.reason?.trim()) return;
        await apiFetch(`/api/admin/payments/${p.id}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason: vals.reason.trim() }),
        });
        toast('Payment rejected.', 'info');
        void loadTab('payments');
      },
    );
  };

  const handleSavePlan = async (plan: Plan, enableAfter = false) => {
    const customCredits = premiumDraftCredits[plan.id];
    const creditsVal = customCredits !== undefined && customCredits !== '' ? Number(customCredits) : plan.credits;
    try {
      await apiFetch(`/api/admin/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          credits: creditsVal,
          creditsConfirmed: creditsVal > 0,
          enabled: enableAfter ? true : plan.enabled,
        }),
      });
      toast(`Updated ${plan.name}.`, 'success');
      void loadTab('plans');
      void refreshPublicCatalog();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Plan update failed.', 'error');
    }
  };

  const handleCreateCoupon = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({ code: newCouponCode, credits: newCouponCredits, maxUses: 100 }),
      });
      setNewCouponCode('');
      toast('Coupon created.', 'success');
      void loadTab('referrals');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Coupon failed.', 'error');
    }
  };

  const handleBroadcast = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: announceTitle, message: announceMessage, kind: 'info' }),
    });
    setAnnounceTitle('');
    setAnnounceMessage('');
    toast('Announcement sent to all users.', 'success');
  };

  const handleReplyTicket = (id: string) => {
    openDialog(
      'Reply & Resolve Ticket',
      [{ key: 'reply', label: 'Message sent to user', value: '' }],
      async (vals) => {
        if (!vals.reply?.trim()) return;
        await apiFetch(`/api/admin/tickets/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'resolved', adminReply: vals.reply.trim() }),
        });
        toast('Ticket replied & resolved.', 'success');
        void loadTab('support');
      },
    );
  };

  const tabs: Array<[AdminTab, string]> = [
    ['overview', 'Overview'],
    ['users', 'Users'],
    ['tools', 'AI Tools'],
    ['payments', 'Payments'],
    ['plans', 'Plans'],
    ['credits', 'Credit Logs'],
    ['referrals', 'Referrals & Coupons'],
    ['support', 'Support & Broadcast'],
    ['audit', 'Audit Logs'],
    ['setup', 'Setup Guide'],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Admin Console
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage accounts, AI tool pricing, PKR payment verification, subscription plans, and audit logs.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap ${
              tab === id
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && overview ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Total Users', overview.totalUsers],
            ['Active Users', overview.activeUsers],
            ['Revenue (PKR)', `Rs ${overview.totalRevenuePkr.toLocaleString()}`],
            ['Credits Sold', overview.totalCreditsSold.toLocaleString()],
            ['Pending Payments', overview.pendingPayments],
            ['Total Generations', overview.totalGenerations],
            ['Refunded / Failed', overview.failedGenerations],
            ['Open Tickets', overview.openTickets],
          ].map(([label, value]) => (
            <div key={String(label)} className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-1">
              <p className="text-xs text-slate-500">{label}</p>
              <p className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'users' ? (
        <div className="space-y-4">
          <div className="flex gap-2">
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by email or name…"
              className="flex-1 max-w-sm px-3.5 py-2 rounded-lg text-xs bg-white dark:bg-[#0B1020] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
            <button type="button" onClick={() => void loadTab('users')} className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white cursor-pointer">
              Search
            </button>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-3 px-4 font-medium">User</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Credits</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-white">{u.profile?.fullName || '—'}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">{u.role}</td>
                    <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">{u.status}</td>
                    <td className="py-3 px-4 font-mono text-right tabular-nums">{u.wallet.balance.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => void handleAdjustCredits(u.id)} className="text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer">
                        Adjust Credits
                      </button>
                      <button type="button" onClick={() => void handleToggleUserStatus(u)} className="text-slate-600 dark:text-slate-300 hover:underline cursor-pointer">
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === 'tools' ? (
        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 font-medium">Tool</th>
                <th className="py-3 px-4 font-medium">Model</th>
                <th className="py-3 px-4 font-medium text-right">Credits / Run</th>
                <th className="py-3 px-4 font-medium text-right">Daily Limit</th>
                <th className="py-3 px-4 font-medium text-right">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {tools.map((t) => (
                <tr key={t.id}>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">{t.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-500">{t.model}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        openDialog(
                          `Edit Credit Cost — ${t.name}`,
                          [
                            { key: 'creditCost', label: 'Credits per run', value: String(t.creditCost), type: 'number' },
                            { key: 'dailyLimit', label: 'Daily limit', value: String(t.dailyLimit), type: 'number' },
                          ],
                          async (vals) => {
                            const cost = Number(vals.creditCost);
                            const limit = Number(vals.dailyLimit);
                            if (Number.isFinite(cost) && cost >= 0) {
                              await handleUpdateTool(t, {
                                creditCost: Math.floor(cost),
                                ...(Number.isFinite(limit) && limit >= 1 ? { dailyLimit: Math.floor(limit) } : {}),
                              });
                            }
                          },
                        );
                      }}
                      className="font-mono tabular-nums text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
                    >
                      {t.creditCost}
                    </button>
                  </td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">{t.dailyLimit}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void handleUpdateTool(t, { enabled: !t.enabled })}
                      className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                        t.enabled ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {t.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'payments' ? (
        <div className="space-y-6">
          <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-3 px-4 font-medium">User / Plan</th>
                  <th className="py-3 px-4 font-medium">TID & Sender</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {payments.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-500">No payments submitted yet.</td></tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-white">{p.userEmail}</p>
                        <p className="text-slate-500">{p.planName} · {p.creditsToAllocate.toLocaleString()} credits</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-mono text-slate-900 dark:text-white">{p.transactionId}</p>
                        <p className="text-slate-500">{p.paymentMethodName} · {p.senderName} ({p.senderNumber})</p>
                        {p.receiptFilename ? (
                          <a href={mediaUrlWithAuth(`/api/media/${p.receiptFilename}`)} target="_blank" rel="noreferrer" className="text-indigo-600 dark:text-cyan-400 hover:underline">
                            View receipt
                          </a>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">Rs {p.amountPkr.toLocaleString()}</td>
                      <td className="py-3 px-4 capitalize">{p.status}</td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        {p.status === 'pending' ? (
                          <>
                            <button type="button" onClick={() => void handleApprovePayment(p)} className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer">
                              Approve
                            </button>
                            <button type="button" onClick={() => void handleRejectPayment(p)} className="text-red-600 dark:text-red-400 font-semibold hover:underline cursor-pointer">
                              Reject
                            </button>
                          </>
                        ) : (
                          <span className="text-slate-500">{p.reviewedBy || '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">Configured Pakistan Payment Accounts</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {methods.map((m) => (
                <div key={m.id} className="p-4 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white">{m.name}</p>
                  <p className="text-slate-500">{m.accountTitle}</p>
                  <p className="font-mono text-indigo-600 dark:text-cyan-400">{m.accountNumber}</p>
                  <button
                    type="button"
                    onClick={() => {
                      openDialog(
                        `Configure ${m.name}`,
                        [
                          { key: 'accountTitle', label: 'Account title', value: m.accountTitle },
                          { key: 'accountNumber', label: 'Account / Mobile number', value: m.accountNumber },
                        ],
                        async (vals) => {
                          if (!vals.accountTitle?.trim() || !vals.accountNumber?.trim()) return;
                          await apiFetch(`/api/admin/payment-methods/${m.id}`, {
                            method: 'PUT',
                            body: JSON.stringify({
                              accountTitle: vals.accountTitle.trim(),
                              accountNumber: vals.accountNumber.trim(),
                            }),
                          });
                          toast(`${m.name} updated.`, 'success');
                          void loadTab('payments');
                        },
                      );
                    }}
                    className="text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    Edit Account Details
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'plans' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((p) => (
            <div key={p.id} className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{p.name}</h2>
                <p className="text-xs text-slate-500">Rs {p.pricePkr.toLocaleString()} · {p.durationDays} days</p>
              </div>
              {p.creditsNote ? (
                <p className="text-[11px] p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-200 leading-relaxed">
                  {p.creditsNote}
                </p>
              ) : null}
              <label className="block space-y-1">
                <span className="text-xs text-slate-500">Credits allocation</span>
                <input
                  type="number"
                  min={0}
                  value={premiumDraftCredits[p.id] ?? String(p.credits)}
                  onChange={(e) => setPremiumDraftCredits((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg text-sm font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleSavePlan(p, false)}
                  className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Save Credits
                </button>
                <button
                  type="button"
                  onClick={() => void handleSavePlan(p, !p.enabled)}
                  className="flex-1 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {p.enabled ? 'Confirm' : 'Enable Plan'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'credits' ? (
        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 font-medium">Description</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium text-right">Balance</th>
                <th className="py-3 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {creditLogs.map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-4 text-slate-900 dark:text-white">{tx.description}</td>
                  <td className="py-3 px-4 text-slate-500 capitalize">{tx.type}</td>
                  <td className={`py-3 px-4 font-mono text-right tabular-nums ${tx.amount >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                    {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                  </td>
                  <td className="py-3 px-4 font-mono text-right tabular-nums">{tx.balanceAfter.toLocaleString()}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-500">{formatDateTime(tx.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'referrals' ? (
        <div className="space-y-6">
          <form onSubmit={handleCreateCoupon} className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 items-end">
            <label className="space-y-1">
              <span className="text-xs text-slate-500">Coupon Code</span>
              <input required value={newCouponCode} onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())} placeholder="EID2027" className="px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            </label>
            <label className="space-y-1">
              <span className="text-xs text-slate-500">Credits</span>
              <input type="number" min={1} value={newCouponCredits} onChange={(e) => setNewCouponCredits(Number(e.target.value))} className="w-28 px-3 py-2 rounded-lg text-xs font-mono bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            </label>
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer">
              Create Coupon
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">Active Coupons</p>
              {coupons.map((c) => (
                <div key={c.id} className="flex justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                  <span className="font-mono text-slate-900 dark:text-white">{c.code} ({c.credits} cr)</span>
                  <span className="text-slate-500">{c.usedBy.length}/{c.maxUses} used</span>
                </div>
              ))}
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
              <p className="font-semibold text-slate-900 dark:text-white">Recent Referrals</p>
              {referrals.length === 0 ? <p className="text-slate-500">No referrals recorded yet.</p> : referrals.map((r) => (
                <div key={r.id} className="flex justify-between py-1.5 border-b border-slate-200 dark:border-slate-800/60">
                  <span className="truncate">{r.referrerEmail} → {r.referredEmail}</span>
                  <span className="font-mono text-emerald-500">+{r.rewardCredits}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'support' ? (
        <div className="space-y-6">
          <form onSubmit={handleBroadcast} className="p-5 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Broadcast Announcement</p>
            <input required value={announceTitle} onChange={(e) => setAnnounceTitle(e.target.value)} placeholder="Title" className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            <textarea required rows={3} value={announceMessage} onChange={(e) => setAnnounceMessage(e.target.value)} placeholder="Message sent to every user's notification center…" className="w-full px-3 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer">
              Send Broadcast
            </button>
          </form>

          <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
            {tickets.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No support tickets.</p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="p-4 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-white">{t.subject} — {t.name} ({t.email})</span>
                    <button type="button" onClick={() => void handleReplyTicket(t.id)} className="text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer">
                      Reply & Resolve
                    </button>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400">{t.message}</p>
                  {t.adminReply ? <p className="text-emerald-600 dark:text-emerald-400">Reply: {t.adminReply}</p> : null}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}

      {tab === 'audit' ? (
        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Details</th>
                <th className="py-3 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 text-slate-900 dark:text-white">{l.actorEmail}</td>
                  <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">{l.action}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">{l.details}</td>
                  <td className="py-3 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {tab === 'setup' ? (
        <div className="p-6 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Deployment & Provider Setup Guide</h2>
          <p><strong>1. Database Storage:</strong> Because external Firebase provisioning was declined, MUSE AI PK persists all collections atomically on the server in <code>data/muse-ai-pk.json</code> with uploaded receipts and media confined inside <code>data/uploads/</code>. Back up the <code>data/</code> directory on production hosts.</p>
          <p><strong>2. Environment Secrets:</strong> Configure <code>GEMINI_API_KEY</code> and optional <code>ADMIN_PASSCODE</code> in your hosting environment secrets panel. Keys stay strictly server-side.</p>
          <p><strong>3. Paid Media Models:</strong> Text tools (Chat, Writing, Coding, PDF, Translation) and Voice TTS run directly via standard Gemini endpoints. Image, Photo AI Edit, Video (Omni Flash), and Music (Lyria 4) require a billing-enabled key; otherwise they return an explicit status and auto-refund credits.</p>
          <p><strong>4. Pakistan Payments:</strong> Update JazzCash, Easypaisa, and Bank Transfer account titles and numbers inside the <strong>Payments</strong> tab. All user submissions stay <code>pending</code> until you verify the TID/receipt and click Approve.</p>
          <p><strong>5. Premium Plan:</strong> Before enabling the Rs 500 Premium Plan, enter the exact confirmed monthly credit quantity inside the <strong>Plans</strong> tab.</p>
        </div>
      ) : null}
      {dialog ? (
        <AdminModal
          title={dialog.title}
          fields={dialog.fields}
          onClose={() => setDialog(null)}
          onConfirm={async (vals) => {
            await dialog.onConfirm(vals);
            setDialog(null);
          }}
        />
      ) : null}
    </div>
  );
}

function AdminModal({
  title,
  fields,
  onClose,
  onConfirm,
}: {
  title: string;
  fields: Array<{ key: string; label: string; value: string; type?: 'text' | 'number' }>;
  onClose: () => void;
  onConfirm: (vals: Record<string, string>) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.key, f.value])),
  );
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm(values);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl"
      >
        <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
        {fields.map((f) => (
          <label key={f.key} className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{f.label}</span>
            <input
              type={f.type || 'text'}
              required
              value={values[f.key] ?? ''}
              onChange={(e) => setValues((prev) => ({ ...prev, [f.key]: e.target.value }))}
              className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
            />
          </label>
        ))}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            {saving ? 'Saving…' : 'Confirm'}
          </button>
        </div>
      </form>
    </div>
  );
}
