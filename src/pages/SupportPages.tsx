import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../context/AppContext';
import { apiFetch, formatDateTime } from '../lib/api';

const FAQS = [
  {
    q: 'How do credits work on MUSE AI PK?',
    a: 'Every AI tool displays its exact credit cost before you run it. Credits are checked and deducted atomically on the server. If a provider fails or is unconfigured, the exact credits are refunded automatically.',
  },
  {
    q: 'How do I pay in Pakistani Rupees (PKR)?',
    a: 'Go to Subscription Plans, pick Starter Offer (Rs 10) or Standard Plan (Rs 200), send the exact amount via JazzCash, Easypaisa, or Bank Transfer, and submit your Transaction ID and optional receipt screenshot. Credits activate after administrator verification.',
  },
  {
    q: 'Why is the Premium Plan waiting for confirmation?',
    a: 'The originally supplied monthly credit quantity ("100,000 lakh credits") is ambiguous. To avoid guessing, the administrator sets and confirms the exact monthly allocation in the Admin Console before enabling checkout.',
  },
  {
    q: 'Why do Image, Video, or Music tools show a billing-key message?',
    a: 'Core text tools (Chat, Writing, Coding, PDF, Translation) and Voice TTS work directly on standard Gemini API tiers. Image, Video (Omni Flash), and Music (Lyria 4) require a billing-enabled server key. When unavailable, failed requests display a clear status and refund credits.',
  },
  {
    q: 'Can I delete my account?',
    a: 'Yes. Open Settings, enter your account email to confirm, and your account and workspace history will be permanently removed.',
  },
];

export function HelpCenterPage() {
  const [query, setQuery] = useState('');
  const { navigate } = useApp();
  const filtered = FAQS.filter(
    (f) => f.q.toLowerCase().includes(query.toLowerCase()) || f.a.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Help Center</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Clear answers on credits, PKR billing, providers, and account controls.</p>
      </div>

      <input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search help articles…"
        className="w-full px-4 py-2.5 rounded-xl text-sm bg-white dark:bg-[#0B1020] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
      />

      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800">
        {filtered.map((item) => (
          <div key={item.q} className="p-5 space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">{item.q}</h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.a}</p>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-500 text-center">
        Need direct assistance?{' '}
        <button type="button" onClick={() => navigate('/contact')} className="text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer">
          Open a support ticket
        </button>
      </p>
    </div>
  );
}

export function ContactPage() {
  const { user, settings, toast } = useApp();
  const [name, setName] = useState(user?.profile?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [tickets, setTickets] = useState<Array<{ id: string; subject: string; status: string; adminReply?: string; createdAt: string }>>([]);

  useEffect(() => {
    if (user) {
      apiFetch<{ tickets: typeof tickets }>('/api/tickets/mine')
        .then((res) => setTickets(res.tickets))
        .catch(() => {});
    }
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({ name, email, subject, message }),
      });
      toast('Support ticket submitted.', 'success');
      setSubject('');
      setMessage('');
      if (user) {
        const res = await apiFetch<{ tickets: typeof tickets }>('/api/tickets/mine');
        setTickets(res.tickets);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Contact Support</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Reach our team at {settings.supportEmail} or submit a ticket below.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Name</span>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Email</span>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Subject</span>
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Payment inquiry, tool issue, or account help" className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
        </label>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Message</span>
          <textarea required rows={5} minLength={10} value={message} onChange={(e) => setMessage(e.target.value)} className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
        </label>
        <button type="submit" disabled={submitting} className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">
          {submitting ? 'Sending…' : 'Submit Ticket'}
        </button>
      </form>

      {tickets.length > 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
          {tickets.map((t) => (
            <div key={t.id} className="p-4 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-900 dark:text-white">{t.subject}</span>
                <span className="text-slate-500 capitalize">{t.status.replace('_', ' ')} · {formatDateTime(t.createdAt)}</span>
              </div>
              {t.adminReply ? (
                <p className="text-indigo-600 dark:text-cyan-400 pt-1">Admin reply: {t.adminReply}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ProfilePage() {
  const { user, setUser, toast } = useApp();
  const [fullName, setFullName] = useState(user?.profile?.fullName || '');
  const [phone, setPhone] = useState(user?.profile?.phone || '');
  const [city, setCity] = useState(user?.profile?.city || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: NonNullable<typeof user> }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone, city, bio }),
      });
      setUser(res.user);
      toast('Profile saved.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async () => {
    try {
      const res = await apiFetch<{ user: NonNullable<typeof user> }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setUser(res.user);
      toast('Email marked verified.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Verification failed.', 'error');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">User Profile</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{user?.email} · {user?.emailVerified ? 'Email verified' : 'Verification pending'}</p>
      </div>

      {!user?.emailVerified ? (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4 text-xs text-amber-800 dark:text-amber-200">
          <span>Your email address is pending verification.</span>
          <button type="button" onClick={() => void handleVerify()} className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold cursor-pointer whitespace-nowrap">
            Verify Now
          </button>
        </div>
      ) : null}

      <form onSubmit={handleSave} className="p-6 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 space-y-4">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Full name</span>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 3XX XXXXXXX" className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">City</span>
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Karachi / Lahore / Islamabad" className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Bio</span>
          <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white" />
        </label>
        <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer">
          {saving ? 'Saving…' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}

export function SettingsPage() {
  const { theme, toggleTheme, user, logout, toast } = useApp();
  const [confirmEmail, setConfirmEmail] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async (e: FormEvent) => {
    e.preventDefault();
    setDeleting(true);
    try {
      await apiFetch('/api/auth/account', {
        method: 'DELETE',
        body: JSON.stringify({ confirmEmail }),
      });
      toast('Account deleted.', 'info');
      await logout();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Deletion failed.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">Appearance preferences and account management.</p>
      </div>

      <div className="p-6 rounded-xl bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">Interface Theme</p>
          <p className="text-xs text-slate-500">Current mode: {theme === 'dark' ? 'Dark' : 'Light'}</p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="px-4 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          Switch to {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </div>

      <form onSubmit={handleDelete} className="p-6 rounded-xl bg-white dark:bg-[#0B1020] border border-red-500/30 space-y-4">
        <div>
          <p className="text-sm font-semibold text-red-600 dark:text-red-400">Delete Account</p>
          <p className="text-xs text-slate-500 mt-0.5">
            This permanently deletes your profile, chats, and saved creations. Type <span className="font-mono text-slate-900 dark:text-white">{user?.email}</span> to confirm.
          </p>
        </div>
        <input
          required
          type="email"
          value={confirmEmail}
          onChange={(e) => setConfirmEmail(e.target.value)}
          placeholder={user?.email || 'your@email.com'}
          className="w-full px-3.5 py-2 rounded-lg text-sm bg-slate-50 dark:bg-[#060913] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
        />
        <button
          type="submit"
          disabled={deleting}
          className="px-4 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
        >
          {deleting ? 'Deleting…' : 'Permanently Delete Account'}
        </button>
      </form>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
      <p>MUSE AI PK stores account profiles, wallet ledgers, payment submissions, and saved creations privately per user account. Passwords are stored exclusively as salted scrypt hashes and session tokens are verified server-side.</p>
      <p>We never request or store payment PINs, MPINs, OTP codes, card CVVs, or mobile banking passwords. Receipt uploads submitted for PKR payment verification are restricted to authorized administrators.</p>
      <p>AI requests are routed securely through our backend server. Single-turn text, coding, PDF, and translation requests opt out of long-term provider retention where supported.</p>
      <p>You may permanently delete your account and associated workspace items at any time from Settings.</p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
      <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">Terms & Conditions</h1>
      <p>By using MUSE AI PK, you agree to use AI tools responsibly and comply with Pakistani law and applicable upstream model safety policies.</p>
      <p>Subscription credits are allocated only after a verified PKR transfer is approved by an administrator. Fake or duplicated transaction IDs result in rejection and potential account suspension.</p>
      <p>Tool credit costs and availability may be adjusted by the administrator. Any generation that fails due to upstream provider errors or unconfigured billing tiers is automatically refunded to your wallet.</p>
      <p>The Premium Plan credit allocation remains pending until explicitly confirmed and enabled by the platform administrator.</p>
    </div>
  );
}
