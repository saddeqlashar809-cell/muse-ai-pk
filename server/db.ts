import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminSettings,
  AiTool,
  AuditLog,
  CreditTransaction,
  CreditTxType,
  DatabaseSchema,
  NotificationItem,
  PaymentMethod,
  Plan,
  User,
  Wallet,
} from './types.ts';

const IS_VERCEL = Boolean(process.env.VERCEL);
const BUNDLED_DATA_DIR = path.resolve(process.cwd(), 'data');
const BUNDLED_DB_FILE = path.resolve(BUNDLED_DATA_DIR, 'muse-ai-pk.json');
const DATA_DIR = IS_VERCEL ? path.join('/tmp', 'muse-ai-pk-data') : BUNDLED_DATA_DIR;
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'muse-ai-pk.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (IS_VERCEL && !fs.existsSync(DB_FILE) && fs.existsSync(BUNDLED_DB_FILE)) {
    try {
      fs.copyFileSync(BUNDLED_DB_FILE, DB_FILE);
    } catch (err) {
      console.error('Failed to seed Vercel database from bundled file:', err);
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export function hashPasswordAsync(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve(`${salt}:${derived.toString('hex')}`);
    });
  });
}

export function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return resolve(false);
    const [salt, keyHex] = parts;
    if (!salt || !keyHex) return resolve(false);
    const expected = Buffer.from(keyHex, 'hex');
    crypto.scrypt(password, salt, 64, (err, derived) => {
      if (err || expected.length !== derived.length) return resolve(false);
      resolve(crypto.timingSafeEqual(expected, derived));
    });
  });
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hashNormalizedEmail(email: string): string {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function generateReferralCode(nameOrEmail: string): string {
  const clean = nameOrEmail
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4) || 'MUSE';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${clean}-${suffix}`;
}

function defaultPlans(): Plan[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'plan_starter',
      name: 'Starter Offer',
      slug: 'starter-offer',
      pricePkr: 10,
      durationDays: 7,
      credits: 200,
      creditsConfirmed: true,
      features: [
        '200 shared AI credits across enabled tools',
        '7-day workspace validity',
        'AI Chat, Writing, Coding, PDF & Translation',
        'Voice synthesis & download history',
      ],
      recommended: false,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'plan_standard',
      name: 'Standard Plan',
      slug: 'standard-plan',
      pricePkr: 200,
      durationDays: 10,
      credits: 50000,
      creditsConfirmed: true,
      features: [
        '50,000 shared AI credits across enabled tools',
        '10-day high-volume creative validity',
        'Priority access to multi-tool workspace',
        'Full creation archive & invoice history',
      ],
      recommended: true,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'plan_premium',
      name: 'Premium Plan',
      slug: 'premium-plan',
      pricePkr: 500,
      durationDays: 30,
      credits: 0,
      creditsConfirmed: false,
      creditsNote:
        'Pending admin confirmation: the requested monthly credit value ("100,000 lakh credits") is ambiguous. Configure the exact credit allocation in Admin Dashboard > Subscriptions before enabling checkout.',
      features: [
        '30-day monthly subscription cycle',
        'Admin-configurable monthly credit allocation',
        'All studio tools as providers are enabled',
        'Dedicated support ticket priority',
      ],
      recommended: false,
      enabled: false,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function defaultPaymentMethods(): PaymentMethod[] {
  return [
    {
      id: 'pm_jazzcash',
      name: 'JazzCash',
      type: 'jazzcash',
      accountTitle: 'Configure in Admin Panel',
      accountNumber: '0300-0000000',
      instructions:
        'Send the exact PKR plan amount via JazzCash mobile account transfer. Enter the Transaction ID (TID) and upload your payment screenshot. Credits activate only after admin verification.',
      enabled: true,
    },
    {
      id: 'pm_easypaisa',
      name: 'Easypaisa',
      type: 'easypaisa',
      accountTitle: 'Shafiq Ahmad',
      accountNumber: '03414229145',
      instructions:
        'Transfer the exact PKR plan amount via Easypaisa to Shafiq Ahmad (03414229145). Save your confirmation SMS/receipt, enter the Transaction ID (TID), and upload your receipt screenshot. Credits activate only after manual admin approval.',
      enabled: true,
    },
    {
      id: 'pm_bank',
      name: 'Bank Transfer',
      type: 'bank_transfer',
      bankName: 'Meezan Bank / SadaPay (Configurable)',
      accountTitle: 'Configure in Admin Panel',
      accountNumber: 'PK00MEZN0000000000000000',
      instructions:
        'Complete an IBFT transfer from your Pakistani banking app using the account details configured by the administrator. Submit the bank reference ID and receipt screenshot for review.',
      enabled: true,
    },
  ];
}

function defaultTools(): AiTool[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tool_chat',
      slug: 'chat',
      name: 'AI Chat Assistant',
      category: 'Conversation',
      description: 'Streaming multi-turn assistant with conversation history, file attachments, and Urdu/English fluency.',
      provider: 'gemini',
      model: 'gemini-helium',
      creditCost: 2,
      dailyLimit: 200,
      enabled: true,
      requiresPaidKey: false,
      route: '/tools/chat',
      updatedAt: now,
    },
    {
      id: 'tool_writing',
      slug: 'writing',
      name: 'AI Writing Assistant',
      category: 'Writing & Code',
      description: 'Articles, blogs, YouTube scripts, captions, emails, product copy, grammar correction, and summaries.',
      provider: 'gemini',
      model: 'gemini-helium',
      creditCost: 4,
      dailyLimit: 100,
      enabled: true,
      requiresPaidKey: false,
      route: '/tools/writing',
      updatedAt: now,
    },
    {
      id: 'tool_coding',
      slug: 'coding',
      name: 'AI Coding Assistant',
      category: 'Writing & Code',
      description: 'Generate, explain, debug, and review code across TypeScript, Python, JavaScript, PHP, C++, and SQL.',
      provider: 'gemini',
      model: 'gemini-helium',
      creditCost: 5,
      dailyLimit: 100,
      enabled: true,
      requiresPaidKey: false,
      route: '/tools/coding',
      updatedAt: now,
    },
    {
      id: 'tool_pdf',
      slug: 'pdf',
      name: 'PDF Assistant',
      category: 'Documents',
      description: 'Upload PDF documents to ask questions, summarize key sections, extract text, and run analysis.',
      provider: 'gemini',
      model: 'gemini-helium',
      creditCost: 6,
      dailyLimit: 50,
      enabled: true,
      requiresPaidKey: false,
      route: '/tools/pdf',
      updatedAt: now,
    },
    {
      id: 'tool_translation',
      slug: 'translation',
      name: 'Translation Tools',
      category: 'Documents',
      description: 'Multilingual translation covering Urdu, English, Russian, Arabic, Punjabi, Pashto, Sindhi, and more.',
      provider: 'gemini',
      model: 'gemini-helium',
      creditCost: 3,
      dailyLimit: 150,
      enabled: true,
      requiresPaidKey: false,
      route: '/tools/translation',
      updatedAt: now,
    },
    {
      id: 'tool_voice',
      slug: 'voice',
      name: 'AI Voice Generator',
      category: 'Audio',
      description: 'Text-to-speech synthesis producing downloadable WAV audio across multiple studio voices and languages.',
      provider: 'gemini',
      model: 'gemini-3.8-flash-lite-tts',
      creditCost: 8,
      dailyLimit: 50,
      enabled: true,
      requiresPaidKey: false,
      route: '/tools/voice',
      updatedAt: now,
    },
    {
      id: 'tool_image',
      slug: 'image',
      name: 'AI Image Generator',
      category: 'Visual',
      description: 'Text-to-image synthesis with aspect ratio, resolution, and style controls. Requires billing-enabled key.',
      provider: 'gemini_paid',
      model: 'gemini-3.1-flash-lite-image',
      creditCost: 15,
      dailyLimit: 40,
      enabled: true,
      requiresPaidKey: true,
      route: '/tools/image',
      updatedAt: now,
    },
    {
      id: 'tool_photo_editor',
      slug: 'photo-editor',
      name: 'AI Photo Editor',
      category: 'Visual',
      description: 'Browser-local resize, crop, brightness, contrast & filters plus AI prompt transform adapter.',
      provider: 'hybrid_canvas',
      model: 'gemini-3.1-flash-lite-image',
      creditCost: 12,
      dailyLimit: 40,
      enabled: true,
      requiresPaidKey: true,
      route: '/tools/photo-editor',
      updatedAt: now,
    },
    {
      id: 'tool_video',
      slug: 'video',
      name: 'AI Video Generator',
      category: 'Visual',
      description: 'Text-to-video and image-to-video via Gemini Omni Flash (v1beta). Requires billing-enabled key.',
      provider: 'gemini_paid',
      model: 'gemini-omni-1.2-flash',
      creditCost: 45,
      dailyLimit: 10,
      enabled: true,
      requiresPaidKey: true,
      route: '/tools/video',
      updatedAt: now,
    },
    {
      id: 'tool_music',
      slug: 'music',
      name: 'AI Music Generator',
      category: 'Audio',
      description: 'Text-to-music composition with genre, mood, and instrumental options via Lyria 4. Requires billing-enabled key.',
      provider: 'gemini_paid',
      model: 'lyria-4',
      creditCost: 30,
      dailyLimit: 15,
      enabled: true,
      requiresPaidKey: true,
      route: '/tools/music',
      updatedAt: now,
    },
  ];
}

function defaultSettings(): AdminSettings {
  return {
    siteName: 'MUSE AI PK',
    tagline: 'One Platform, Multiple AI Tools, One Credit Wallet',
    supportEmail: 'support@museaipk.example',
    supportPhone: '+92 300 0000000',
    welcomeCredits: 100,
    referralRewardCredits: 50,
    maintenanceMode: false,
    announcementBanner: '',
    adminSetupComplete: false,
    updatedAt: new Date().toISOString(),
  };
}

function createInitialDb(): DatabaseSchema {
  return {
    users: [],
    user_profiles: [],
    sessions: [],
    password_resets: [],
    email_verifications: [],
    wallets: [],
    credit_transactions: [],
    plans: defaultPlans(),
    subscriptions: [],
    payment_methods: defaultPaymentMethods(),
    payments: [],
    ai_tools: defaultTools(),
    ai_generations: [],
    generation_history: [],
    chat_threads: [],
    referrals: [],
    notifications: [
      {
        id: 'notif_welcome_system',
        userId: 'all',
        title: 'Welcome to MUSE AI PK',
        message: 'Explore AI Chat, Writing, Coding, PDF Assistant, Translation, and Voice Studio using your unified credit wallet.',
        kind: 'info',
        readBy: [],
        createdAt: new Date().toISOString(),
      },
    ],
    support_tickets: [],
    coupons: [
      {
        id: 'coupon_launch',
        code: 'MUSEPK50',
        credits: 50,
        maxUses: 500,
        usedBy: [],
        enabled: true,
        expiresAt: null,
        createdAt: new Date().toISOString(),
      },
    ],
    admin_settings: defaultSettings(),
    audit_logs: [],
    claimed_signup_bonuses: [],
  };
}

let dbCache: DatabaseSchema | null = null;
let walletIndex = new Map<string, Wallet>();
let walletIndexLen = -1;
let idempotencyIndex = new Map<string, CreditTransaction>();
let idempotencyIndexLen = -1;
let userByIdIndex = new Map<string, User>();
let userByEmailIndex = new Map<string, User>();
let userIndexLen = -1;
let sessionByHashIndex = new Map<string, { tokenHash: string; userId: string; createdAt: string; expiresAt: string }>();
let sessionIndexLen = -1;

// Non-blocking coalesced atomic write queue
let writeInFlight = false;
let writeDirty = false;
let writeTimer: NodeJS.Timeout | null = null;
let writeSeq = 0;

function rebuildUserIndexes(db: DatabaseSchema) {
  userByIdIndex = new Map();
  userByEmailIndex = new Map();
  for (const u of db.users) {
    userByIdIndex.set(u.id, u);
    userByEmailIndex.set(u.email.toLowerCase(), u);
  }
  userIndexLen = db.users.length;
}

function rebuildSessionIndex(db: DatabaseSchema) {
  sessionByHashIndex = new Map();
  for (const s of db.sessions) {
    sessionByHashIndex.set(s.tokenHash, s);
  }
  sessionIndexLen = db.sessions.length;
}

export function findUserById(userId: string): User | undefined {
  const db = getDb();
  if (userIndexLen !== db.users.length) {
    rebuildUserIndexes(db);
  }
  const hit = userByIdIndex.get(userId);
  return hit && hit.id === userId ? hit : db.users.find((u) => u.id === userId);
}

export function findUserByEmail(email: string): User | undefined {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  if (userIndexLen !== db.users.length) {
    rebuildUserIndexes(db);
  }
  const hit = userByEmailIndex.get(normalized);
  return hit && hit.email.toLowerCase() === normalized ? hit : db.users.find((u) => u.email.toLowerCase() === normalized);
}

export function findSessionByTokenHash(tokenHash: string) {
  const db = getDb();
  if (sessionIndexLen !== db.sessions.length) {
    rebuildSessionIndex(db);
  }
  const hit = sessionByHashIndex.get(tokenHash);
  return hit && hit.tokenHash === tokenHash ? hit : db.sessions.find((s) => s.tokenHash === tokenHash);
}

function rebuildWalletIndex(db: DatabaseSchema) {
  walletIndex = new Map();
  for (const w of db.wallets) {
    walletIndex.set(w.userId, w);
  }
  walletIndexLen = db.wallets.length;
}

function rebuildIdempotencyIndex(db: DatabaseSchema) {
  idempotencyIndex = new Map();
  for (const tx of db.credit_transactions) {
    if (tx.idempotencyKey) {
      idempotencyIndex.set(`${tx.userId}:${tx.idempotencyKey}`, tx);
    }
  }
  idempotencyIndexLen = db.credit_transactions.length;
}

function findTxByIdempotency(db: DatabaseSchema, userId: string, idempotencyKey: string): CreditTransaction | undefined {
  if (idempotencyIndexLen !== db.credit_transactions.length) {
    rebuildIdempotencyIndex(db);
  }
  const hit = idempotencyIndex.get(`${userId}:${idempotencyKey}`);
  if (hit && hit.userId === userId && hit.idempotencyKey === idempotencyKey) {
    return hit;
  }
  return undefined;
}

async function runAtomicWrite(): Promise<void> {
  if (writeInFlight || !writeDirty || !dbCache) return;
  writeInFlight = true;
  writeDirty = false;
  const seq = ++writeSeq;
  const tmpFile = `${DB_FILE}.${process.pid}.${seq}.tmp`;
  try {
    ensureDirs();
    const payload = JSON.stringify(dbCache);
    await fs.promises.writeFile(tmpFile, payload, 'utf-8');
    await fs.promises.rename(tmpFile, DB_FILE);
  } catch (err) {
    writeDirty = true;
    console.error('Database persistence error:', err);
    try {
      if (fs.existsSync(tmpFile)) await fs.promises.unlink(tmpFile);
    } catch {
      // Ignore cleanup error
    }
  } finally {
    writeInFlight = false;
    if (writeDirty) {
      setImmediate(() => {
        void runAtomicWrite();
      });
    }
  }
}

export function flushDbSync(): void {
  if (!dbCache) return;
  if (writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
  }
  if (!writeDirty && !writeInFlight) return;
  ensureDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.sync.tmp`;
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(dbCache), 'utf-8');
    fs.renameSync(tmpFile, DB_FILE);
    writeDirty = false;
  } catch (err) {
    console.error('Sync database flush error:', err);
  }
}

let shutdownHooksAttached = false;
function attachShutdownHooks() {
  if (shutdownHooksAttached) return;
  shutdownHooksAttached = true;
  const flushAndContinue = () => {
    flushDbSync();
  };
  process.once('beforeExit', flushAndContinue);
  process.once('SIGINT', () => {
    flushAndContinue();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    flushAndContinue();
    process.exit(0);
  });
}

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  attachShutdownHooks();
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      const base = createInitialDb();
      dbCache = {
        ...base,
        ...parsed,
        admin_settings: {
          ...base.admin_settings,
          ...(parsed.admin_settings ?? {}),
        },
        claimed_signup_bonuses: Array.isArray(parsed.claimed_signup_bonuses)
          ? parsed.claimed_signup_bonuses
          : [],
      };
      rebuildWalletIndex(dbCache);
      rebuildIdempotencyIndex(dbCache);
      rebuildUserIndexes(dbCache);
      rebuildSessionIndex(dbCache);
      return dbCache;
    } catch {
      dbCache = createInitialDb();
      rebuildWalletIndex(dbCache);
      rebuildIdempotencyIndex(dbCache);
      rebuildUserIndexes(dbCache);
      rebuildSessionIndex(dbCache);
      saveDb();
      return dbCache;
    }
  }
  dbCache = createInitialDb();
  rebuildWalletIndex(dbCache);
  rebuildIdempotencyIndex(dbCache);
  rebuildUserIndexes(dbCache);
  rebuildSessionIndex(dbCache);
  saveDb();
  return dbCache;
}

/**
 * Schedules a non-blocking, coalesced atomic JSON write so mutations never stall SSE streams or event loop.
 */
export function saveDb(immediate = false): void {
  if (!dbCache) return;
  writeDirty = true;
  if (IS_VERCEL) {
    flushDbSync();
    return;
  }
  if (immediate) {
    if (writeTimer) {
      clearTimeout(writeTimer);
      writeTimer = null;
    }
    void runAtomicWrite();
    return;
  }
  if (!writeTimer) {
    writeTimer = setTimeout(() => {
      writeTimer = null;
      void runAtomicWrite();
    }, 35);
    writeTimer.unref?.();
  }
}

export function getOrCreateWallet(userId: string): Wallet {
  const db = getDb();
  if (walletIndexLen !== db.wallets.length) {
    rebuildWalletIndex(db);
  }
  let wallet = walletIndex.get(userId);
  if (!wallet) {
    wallet = {
      userId,
      balance: 0,
      reserved: 0,
      totalPurchased: 0,
      totalSpent: 0,
      totalRefunded: 0,
      updatedAt: new Date().toISOString(),
    };
    db.wallets.push(wallet);
    walletIndex.set(userId, wallet);
    walletIndexLen = db.wallets.length;
  }
  return wallet;
}

export function logAudit(actor: Pick<User, 'id' | 'email'>, action: string, targetType: string, targetId: string, details: string): void {
  const db = getDb();
  const entry: AuditLog = {
    id: generateId('audit'),
    actorId: actor.id,
    actorEmail: actor.email,
    action,
    targetType,
    targetId,
    details,
    createdAt: new Date().toISOString(),
  };
  db.audit_logs.unshift(entry);
  if (db.audit_logs.length > 500) {
    db.audit_logs = db.audit_logs.slice(0, 500);
  }
}

export function pushNotification(
  userId: string | 'all',
  title: string,
  message: string,
  kind: NotificationItem['kind'] = 'info',
): void {
  const db = getDb();
  db.notifications.unshift({
    id: generateId('notif'),
    userId,
    title,
    message,
    kind,
    readBy: [],
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
}

/**
 * Atomically add credits to a user wallet with idempotency protection.
 */
export function creditWallet(params: {
  userId: string;
  amount: number;
  type: CreditTxType;
  description: string;
  paymentId?: string;
  generationId?: string;
  toolId?: string;
  idempotencyKey?: string;
}): { wallet: Wallet; transaction: CreditTransaction } {
  if (!Number.isFinite(params.amount) || params.amount <= 0) {
    throw new Error('Credit amount must be a positive number.');
  }
  const db = getDb();
  if (params.idempotencyKey) {
    const existing = findTxByIdempotency(db, params.userId, params.idempotencyKey);
    if (existing) {
      return { wallet: getOrCreateWallet(params.userId), transaction: existing };
    }
  }
  const wallet = getOrCreateWallet(params.userId);
  const delta = Math.floor(params.amount);
  wallet.balance += delta;
  if (params.type === 'purchase') wallet.totalPurchased += delta;
  if (params.type === 'refund') wallet.totalRefunded += delta;
  wallet.updatedAt = new Date().toISOString();

  const tx: CreditTransaction = {
    id: generateId('tx'),
    userId: params.userId,
    type: params.type,
    amount: delta,
    balanceAfter: wallet.balance,
    paymentId: params.paymentId,
    generationId: params.generationId,
    toolId: params.toolId,
    idempotencyKey: params.idempotencyKey,
    description: params.description,
    createdAt: new Date().toISOString(),
  };
  db.credit_transactions.unshift(tx);
  if (tx.idempotencyKey) {
    idempotencyIndex.set(`${tx.userId}:${tx.idempotencyKey}`, tx);
  }
  idempotencyIndexLen = db.credit_transactions.length;
  saveDb(params.type === 'purchase' || params.type === 'welcome_bonus');
  return { wallet, transaction: tx };
}

/**
 * Strictly award signup bonus credits at most once per user account and normalized email.
 */
export function awardSignupCreditsOnce(params: {
  userId: string;
  email: string;
  amount: number;
}): { awarded: boolean; amount: number; wallet: Wallet } {
  const db = getDb();
  const wallet = getOrCreateWallet(params.userId);
  const delta = Math.max(0, Math.floor(params.amount));
  if (delta <= 0) {
    return { awarded: false, amount: 0, wallet };
  }

  if (!Array.isArray(db.claimed_signup_bonuses)) {
    db.claimed_signup_bonuses = [];
  }
  const emailHash = hashNormalizedEmail(params.email);
  const idempotencyKey = `welcome_${params.userId}`;
  const alreadyClaimedEmail = db.claimed_signup_bonuses.includes(emailHash);
  const existingForUser =
    Boolean(findTxByIdempotency(db, params.userId, idempotencyKey)) ||
    db.credit_transactions.some((t) => t.userId === params.userId && t.type === 'welcome_bonus');

  if (alreadyClaimedEmail || existingForUser) {
    return { awarded: false, amount: 0, wallet };
  }

  const result = creditWallet({
    userId: params.userId,
    amount: delta,
    type: 'welcome_bonus',
    idempotencyKey,
    description: `Free signup bonus credits (${delta} credits)`,
  });
  db.claimed_signup_bonuses.push(emailHash);
  saveDb(true);
  return { awarded: true, amount: delta, wallet: result.wallet };
}

/**
 * Atomically deduct credits from a user wallet before executing an AI request.
 * Prevents negative balances and duplicate deductions via idempotency key.
 */
export function debitWallet(params: {
  userId: string;
  amount: number;
  type: CreditTxType;
  description: string;
  toolId?: string;
  generationId?: string;
  idempotencyKey?: string;
}): { wallet: Wallet; transaction: CreditTransaction; duplicate: boolean } {
  const cost = Math.max(0, Math.floor(params.amount));
  const db = getDb();
  if (params.idempotencyKey) {
    const existing = findTxByIdempotency(db, params.userId, params.idempotencyKey);
    if (existing) {
      return { wallet: getOrCreateWallet(params.userId), transaction: existing, duplicate: true };
    }
  }
  const wallet = getOrCreateWallet(params.userId);
  if (wallet.balance < cost) {
    throw new Error(`Insufficient credits. Required: ${cost}, Available: ${wallet.balance}.`);
  }
  wallet.balance -= cost;
  if (params.type === 'usage') {
    wallet.totalSpent += cost;
  }
  wallet.updatedAt = new Date().toISOString();

  const tx: CreditTransaction = {
    id: generateId('tx'),
    userId: params.userId,
    type: params.type,
    amount: -cost,
    balanceAfter: wallet.balance,
    toolId: params.toolId,
    generationId: params.generationId,
    idempotencyKey: params.idempotencyKey,
    description: params.description,
    createdAt: new Date().toISOString(),
  };
  db.credit_transactions.unshift(tx);
  if (tx.idempotencyKey) {
    idempotencyIndex.set(`${tx.userId}:${tx.idempotencyKey}`, tx);
  }
  idempotencyIndexLen = db.credit_transactions.length;
  saveDb();
  return { wallet, transaction: tx, duplicate: false };
}

export function sanitizeUser(user: User) {
  const db = getDb();
  const profile = db.user_profiles.find((p) => p.userId === user.id) ?? null;
  const wallet = getOrCreateWallet(user.id);
  const now = Date.now();
  const activeSubscription =
    db.subscriptions.find(
      (s) => s.userId === user.id && s.status === 'active' && new Date(s.expiresAt).getTime() > now,
    ) ?? null;
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    referralCode: user.referralCode,
    referredBy: user.referredBy,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    profile,
    wallet: {
      balance: wallet.balance,
      reserved: wallet.reserved,
      totalPurchased: wallet.totalPurchased,
      totalSpent: wallet.totalSpent,
      totalRefunded: wallet.totalRefunded,
    },
    activeSubscription,
  };
}

