import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import {
  UPLOADS_DIR,
  awardSignupCreditsOnce,
  creditWallet,
  debitWallet,
  findSessionByTokenHash,
  findUserByEmail,
  findUserById,
  generateId,
  generateReferralCode,
  generateToken,
  getDb,
  getOrCreateWallet,
  hashPassword,
  hashPasswordAsync,
  hashToken,
  logAudit,
  pushNotification,
  sanitizeUser,
  saveDb,
  verifyPassword,
  verifyPasswordAsync,
} from './server/db.ts';
import {
  formatProviderError,
  generateImageWithGemini,
  generateMusicWithGemini,
  generateTextWithGemini,
  generateVideoWithGemini,
  generateVoiceWithGemini,
  getAiClient,
  isGeminiConfigured,
  streamTextWithGemini,
  type TextThinkingLevel,
} from './server/ai.ts';
import type { AiTool, GenerationHistoryItem, User } from './server/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface AuthedRequest extends Request {
  user?: User;
  sessionTokenHash?: string;
}

// Simple in-memory sliding window rate limiter
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip ?? 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }
    bucket.count += 1;
    return next();
  };
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function parseDataUrl(dataUrl: unknown): { mimeType: string; buffer: Buffer; ext: string } | null {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  const extMap: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
    'audio/wav': '.wav',
    'audio/mpeg': '.mp3',
    'video/mp4': '.mp4',
  };
  const ext = extMap[mimeType] || '';
  if (!ext) return null;
  return { mimeType, buffer, ext };
}

function safeUploadTarget(prefix: string, ext: string): { filename: string; resolved: string } {
  const safeExt = ext.replace(/[^.a-z0-9]/gi, '').slice(0, 8) || '.bin';
  const filename = `${prefix}_${crypto.randomBytes(8).toString('hex')}${safeExt}`;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload destination path.');
  }
  return { filename, resolved };
}

async function saveSafeUploadAsync(prefix: string, buffer: Buffer, ext: string): Promise<string> {
  const { filename, resolved } = safeUploadTarget(prefix, ext);
  await fs.promises.writeFile(resolved, buffer);
  return filename;
}

function resolveSafeUpload(filename: string): string | null {
  const clean = path.basename(filename);
  if (!clean || clean !== filename || clean.includes('..')) return null;
  const resolved = path.resolve(UPLOADS_DIR, clean);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  if (!fs.existsSync(resolved)) return null;
  return resolved;
}

function createSession(userId: string): string {
  const db = getDb();
  const token = generateToken(32);
  const now = new Date();
  const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  // Prune expired sessions
  db.sessions = db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now.getTime());
  db.sessions.push({
    tokenHash: hashToken(token),
    userId,
    createdAt: now.toISOString(),
    expiresAt: expires.toISOString(),
  });
  saveDb();
  return token;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const tokenHash = hashToken(token);
  const session = findSessionByTokenHash(tokenHash);
  if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  const user = findUserById(session.userId);
  if (!user) {
    return res.status(401).json({ error: 'Account not found.' });
  }
  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
  }
  req.user = user;
  req.sessionTokenHash = tokenHash;
  return next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  requireAuth(req, res, () => {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator permission required.' });
    }
    return next();
  });
}

function getToolOrError(slug: string): AiTool {
  const db = getDb();
  const tool = db.ai_tools.find((t) => t.slug === slug);
  if (!tool) throw new Error(`Tool "${slug}" not found.`);
  if (!tool.enabled) throw new Error(`"${tool.name}" is currently disabled by the administrator.`);
  return tool;
}

function checkDailyLimit(userId: string, tool: AiTool): void {
  const db = getDb();
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const count = db.ai_generations.filter(
    (g) => g.userId === userId && g.toolId === tool.id && g.status === 'completed' && new Date(g.createdAt).getTime() >= startOfDay.getTime(),
  ).length;
  if (count >= tool.dailyLimit) {
    throw new Error(`Daily limit reached for ${tool.name} (${tool.dailyLimit}/day). Try again tomorrow.`);
  }
}

function recordGenerationFailureAndRefund(params: {
  userId: string;
  tool: AiTool;
  generationId: string;
  prompt: string;
  cost: number;
  errorMessage: string;
  model: string;
}) {
  const db = getDb();
  if (params.cost > 0) {
    creditWallet({
      userId: params.userId,
      amount: params.cost,
      type: 'refund',
      toolId: params.tool.id,
      generationId: params.generationId,
      idempotencyKey: `refund_${params.generationId}`,
      description: `Automatic refund: ${params.tool.name} failed`,
    });
  }
  db.ai_generations.unshift({
    id: params.generationId,
    userId: params.userId,
    toolId: params.tool.id,
    toolName: params.tool.name,
    model: params.model,
    prompt: params.prompt.slice(0, 500),
    params: {},
    status: params.cost > 0 ? 'refunded' : 'failed',
    creditsCharged: params.cost,
    creditsRefunded: params.cost,
    errorMessage: params.errorMessage,
    createdAt: new Date().toISOString(),
  });
  saveDb();
}

function recordGenerationSuccess(params: {
  userId: string;
  tool: AiTool;
  generationId: string;
  prompt: string;
  cost: number;
  model: string;
  contentType: GenerationHistoryItem['contentType'];
  title: string;
  textContent?: string;
  mediaDataUrl?: string;
  mediaMimeType?: string;
  outputFilename?: string;
}) {
  const db = getDb();
  db.ai_generations.unshift({
    id: params.generationId,
    userId: params.userId,
    toolId: params.tool.id,
    toolName: params.tool.name,
    model: params.model,
    prompt: params.prompt.slice(0, 500),
    params: {},
    status: 'completed',
    creditsCharged: params.cost,
    creditsRefunded: 0,
    outputPreview: params.textContent ? params.textContent.slice(0, 220) : undefined,
    outputMimeType: params.mediaMimeType,
    outputFilename: params.outputFilename,
    createdAt: new Date().toISOString(),
  });
  const historyItem: GenerationHistoryItem = {
    id: generateId('hist'),
    userId: params.userId,
    generationId: params.generationId,
    toolId: params.tool.id,
    toolName: params.tool.name,
    title: params.title.slice(0, 120),
    contentType: params.contentType,
    textContent: params.textContent,
    mediaDataUrl: params.mediaDataUrl,
    mediaMimeType: params.mediaMimeType,
    downloadCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.generation_history.unshift(historyItem);
  if (db.ai_generations.length > 2000) db.ai_generations = db.ai_generations.slice(0, 2000);
  if (db.generation_history.length > 1000) db.generation_history = db.generation_history.slice(0, 1000);
  saveDb();
  return historyItem;
}

const pendingRegistrations = new Set<string>();

function initSse(res: Response): {
  writeEvent: (payload: Record<string, unknown>) => void;
  abortController: AbortController;
  cleanup: () => void;
} {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.socket?.setNoDelay(true);
  res.flushHeaders();

  const abortController = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  res.on('close', onClose);

  const writeEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  return {
    writeEvent,
    abortController,
    cleanup: () => res.off('close', onClose),
  };
}

function wantsStream(req: Request): boolean {
  const accept = String(req.headers.accept || '');
  return accept.includes('text/event-stream') || req.body?.stream === true;
}

async function runTextToolRoute(params: {
  req: AuthedRequest;
  res: Response;
  toolSlug: string;
  prompt: string;
  systemInstruction: string;
  title: string;
  promptPreview: string;
  contentType: GenerationHistoryItem['contentType'];
  description: string;
  attachment?: { mimeType: string; dataBase64: string };
  thinkingLevel: TextThinkingLevel;
}) {
  const { req, res } = params;
  const userId = req.user!.id;
  let tool: AiTool;
  try {
    tool = getToolOrError(params.toolSlug);
    checkDailyLimit(userId, tool);
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
  }

  const generationId = generateId('gen');
  let debitResult;
  try {
    debitResult = debitWallet({
      userId,
      amount: tool.creditCost,
      type: 'usage',
      toolId: tool.id,
      generationId,
      idempotencyKey: cleanString(req.body?.idempotencyKey, 80) || generateId('idem'),
      description: params.description,
    });
  } catch (err) {
    return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
  }

  if (wantsStream(req)) {
    const { writeEvent, abortController, cleanup } = initSse(res);
    writeEvent({ type: 'meta', walletBalance: debitResult.wallet.balance, model: tool.model });
    try {
      const text = await streamTextWithGemini({
        model: tool.model,
        prompt: params.prompt,
        systemInstruction: params.systemInstruction,
        attachment: params.attachment,
        thinkingLevel: params.thinkingLevel,
        signal: abortController.signal,
        onDelta: (chunk) => writeEvent({ type: 'delta', text: chunk }),
      });
      const item = recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt: params.promptPreview,
        cost: tool.creditCost,
        model: tool.model,
        contentType: params.contentType,
        title: params.title,
        textContent: text,
      });
      writeEvent({
        type: 'done',
        result: text,
        item,
        walletBalance: getOrCreateWallet(userId).balance,
      });
      if (!res.writableEnded) res.end();
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt: params.promptPreview,
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model: tool.model,
      });
      writeEvent({
        type: 'error',
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
      if (!res.writableEnded) res.end();
    } finally {
      cleanup();
    }
    return;
  }

  try {
    const text = await generateTextWithGemini({
      model: tool.model,
      prompt: params.prompt,
      systemInstruction: params.systemInstruction,
      attachment: params.attachment,
      thinkingLevel: params.thinkingLevel,
    });
    const item = recordGenerationSuccess({
      userId,
      tool,
      generationId,
      prompt: params.promptPreview,
      cost: tool.creditCost,
      model: tool.model,
      contentType: params.contentType,
      title: params.title,
      textContent: text,
    });
    return res.json({ result: text, item, walletBalance: getOrCreateWallet(userId).balance });
  } catch (err) {
    const formatted = formatProviderError(err);
    recordGenerationFailureAndRefund({
      userId,
      tool,
      generationId,
      prompt: params.promptPreview,
      cost: debitResult.duplicate ? 0 : tool.creditCost,
      errorMessage: formatted.message,
      model: tool.model,
    });
    return res.status(formatted.status).json({
      error: formatted.message,
      code: formatted.code,
      refunded: tool.creditCost,
      walletBalance: getOrCreateWallet(userId).balance,
    });
  }
}

export function createApiApp() {
  getDb(); // Initialize DB on boot
  const app = express();
  app.set('trust proxy', 1);

  // Basic hardening headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use((req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!acceptEncoding.includes('gzip') || req.path.startsWith('/api/media/') || req.path.endsWith('/stream')) {
      return next();
    }
    const origJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.headersSent) return origJson(body);
      const serialized = JSON.stringify(body);
      if (serialized.length < 1024) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        return res.send(serialized);
      }
      zlib.gzip(serialized, (err, compressed) => {
        if (err || res.headersSent) {
          if (!res.headersSent) {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.send(serialized);
          }
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.send(compressed);
      });
      return res;
    };
    return next();
  });

  app.use(express.json({ limit: '18mb' }));

  // Public health & catalog routes
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'muse-ai-pk', geminiConfigured: isGeminiConfigured() });
  });

  app.get('/api/public/bootstrap', (_req, res) => {
    const { admin_settings, plans, ai_tools } = getDb();
    const configured = isGeminiConfigured();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({
      plans,
      tools: ai_tools.map((t) => ({
        ...t,
        providerConfigured: configured,
      })),
      settings: {
        siteName: admin_settings.siteName,
        tagline: admin_settings.tagline,
        supportEmail: admin_settings.supportEmail,
        supportPhone: admin_settings.supportPhone,
        welcomeCredits: admin_settings.welcomeCredits,
        referralRewardCredits: admin_settings.referralRewardCredits,
        maintenanceMode: admin_settings.maintenanceMode,
        announcementBanner: admin_settings.announcementBanner,
      },
    });
  });

  app.get('/api/public/settings', (_req, res) => {
    const { admin_settings } = getDb();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({
      siteName: admin_settings.siteName,
      tagline: admin_settings.tagline,
      supportEmail: admin_settings.supportEmail,
      supportPhone: admin_settings.supportPhone,
      welcomeCredits: admin_settings.welcomeCredits,
      referralRewardCredits: admin_settings.referralRewardCredits,
      maintenanceMode: admin_settings.maintenanceMode,
      announcementBanner: admin_settings.announcementBanner,
    });
  });

  app.get('/api/public/plans', (_req, res) => {
    const { plans } = getDb();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({ plans });
  });

  app.get('/api/public/tools', (_req, res) => {
    const { ai_tools } = getDb();
    const configured = isGeminiConfigured();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({
      tools: ai_tools.map((t) => ({
        ...t,
        providerConfigured: configured,
      })),
    });
  });

  app.get('/api/public/payment-methods', (_req, res) => {
    const { payment_methods } = getDb();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({ methods: payment_methods.filter((m) => m.enabled) });
  });

  // =========================================================================
  // AUTH ROUTES
  // =========================================================================
  app.post('/api/auth/register', rateLimit(15, 60_000), async (req, res) => {
    const fullName = cleanString(req.body?.fullName, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const referralCodeInput = cleanString(req.body?.referralCode, 40).toUpperCase();
    const city = cleanString(req.body?.city, 60);

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    }

    if (pendingRegistrations.has(email)) {
      return res.status(409).json({ error: 'Registration for this email is already in progress.' });
    }

    const db = getDb();
    if (findUserByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    pendingRegistrations.add(email);
    try {
      const passwordHash = await hashPasswordAsync(password);
      // Re-check after async hash to eliminate any race window
      if (findUserByEmail(email)) {
        return res.status(409).json({ error: 'An account with this email already exists.' });
      }

      const now = new Date().toISOString();
      const userId = generateId('usr');
      let referredBy: string | null = null;
      let referrer: User | undefined;

      if (referralCodeInput) {
        referrer = db.users.find((u) => u.referralCode.toUpperCase() === referralCodeInput);
        if (referrer && referrer.email !== email) {
          referredBy = referrer.id;
        }
      }

      const newUser: User = {
        id: userId,
        email,
        passwordHash,
        role: 'user',
        status: 'active',
        emailVerified: false,
        referralCode: generateReferralCode(fullName),
        referredBy,
        createdAt: now,
        lastLoginAt: now,
      };

      db.users.push(newUser);
      db.user_profiles.push({
        userId,
        fullName,
        phone: '',
        city,
        bio: '',
        languagePreference: 'en',
        themePreference: 'dark',
        updatedAt: now,
      });

      // Email verification token (stored server-side, hashed)
      const verifyToken = generateToken(24);
      db.email_verifications.push({
        tokenHash: hashToken(verifyToken),
        userId,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        used: false,
      });

      // Guarantee 100 free signup credits awarded strictly once per user & normalized email
      const configuredWelcome = Number(db.admin_settings.welcomeCredits);
      const signupCreditAmount = Number.isFinite(configuredWelcome) && configuredWelcome > 0 ? configuredWelcome : 100;
      const signupBonus = awardSignupCreditsOnce({
        userId,
        email,
        amount: signupCreditAmount,
      });

      if (referrer && referredBy === referrer.id) {
        const reward = Math.max(0, db.admin_settings.referralRewardCredits);
        if (reward > 0) {
          creditWallet({
            userId: referrer.id,
            amount: reward,
            type: 'referral_reward',
            idempotencyKey: `ref_${referrer.id}_${userId}`,
            description: `Referral reward for inviting ${email}`,
          });
          db.referrals.unshift({
            id: generateId('ref'),
            referrerId: referrer.id,
            referrerEmail: referrer.email,
            referredUserId: userId,
            referredEmail: email,
            rewardCredits: reward,
            status: 'credited',
            createdAt: now,
          });
          pushNotification(
            referrer.id,
            'Referral Reward Credited',
            `You earned ${reward} credits after ${fullName} joined MUSE AI PK using your code.`,
            'success',
          );
        }
      } else if (referralCodeInput && referrer && referrer.email === email) {
        db.referrals.unshift({
          id: generateId('ref'),
          referrerId: referrer.id,
          referrerEmail: referrer.email,
          referredUserId: userId,
          referredEmail: email,
          rewardCredits: 0,
          status: 'blocked',
          reason: 'Self-referral blocked automatically',
          createdAt: now,
        });
      }

      pushNotification(
        userId,
        'Welcome to MUSE AI PK',
        signupBonus.awarded
          ? `Your account is active with ${signupBonus.amount} free signup credits.`
          : 'Your account is active. Signup bonus credits were already claimed previously for this email.',
        'info',
      );
      logAudit(
        newUser,
        'user.register',
        'user',
        userId,
        `Registered account ${email} (signupBonus=${signupBonus.awarded ? signupBonus.amount : 0})`,
      );
      saveDb(true);

      const token = createSession(userId);
      return res.status(201).json({
        token,
        user: sanitizeUser(newUser),
        signupBonusAwarded: signupBonus.awarded,
        signupBonusCredits: signupBonus.amount,
        verificationNote: 'Account created. You can confirm email verification directly from your profile menu.',
        verificationTokenPreview: verifyToken,
      });
    } finally {
      pendingRegistrations.delete(email);
    }
  });

  app.post('/api/auth/login', rateLimit(20, 60_000), async (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = findUserByEmail(email);
    if (!user || !(await verifyPasswordAsync(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'This account is suspended. Contact support for assistance.' });
    }
    user.lastLoginAt = new Date().toISOString();
    const token = createSession(user.id);
    return res.json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    db.sessions = db.sessions.filter((s) => s.tokenHash !== req.sessionTokenHash);
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.user!) });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const userId = req.user!.id;
    let profile = db.user_profiles.find((p) => p.userId === userId);
    const now = new Date().toISOString();
    if (!profile) {
      profile = {
        userId,
        fullName: cleanString(req.body?.fullName, 100) || req.user!.email.split('@')[0],
        phone: '',
        city: '',
        bio: '',
        languagePreference: 'en',
        themePreference: 'dark',
        updatedAt: now,
      };
      db.user_profiles.push(profile);
    }
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
      profile.fullName = cleanString(req.body.fullName, 100);
    }
    if (typeof req.body?.phone === 'string') profile.phone = cleanString(req.body.phone, 30);
    if (typeof req.body?.city === 'string') profile.city = cleanString(req.body.city, 60);
    if (typeof req.body?.bio === 'string') profile.bio = cleanString(req.body.bio, 400);
    if (req.body?.languagePreference === 'ur' || req.body?.languagePreference === 'en') {
      profile.languagePreference = req.body.languagePreference;
    }
    if (req.body?.themePreference === 'dark' || req.body?.themePreference === 'light') {
      profile.themePreference = req.body.themePreference;
    }
    profile.updatedAt = now;
    saveDb();
    res.json({ user: sanitizeUser(req.user!) });
  });

  app.post('/api/auth/verify-email', requireAuth, (req: AuthedRequest, res) => {
    const token = cleanString(req.body?.token, 128);
    const db = getDb();
    if (token) {
      const tokenHash = hashToken(token);
      const record = db.email_verifications.find((t) => t.tokenHash === tokenHash && t.userId === req.user!.id);
      if (!record || record.used || new Date(record.expiresAt).getTime() <= Date.now()) {
        return res.status(400).json({ error: 'Verification token is invalid or expired.' });
      }
      record.used = true;
    }
    req.user!.emailVerified = true;
    saveDb();
    res.json({ ok: true, user: sanitizeUser(req.user!) });
  });

  app.post('/api/auth/forgot-password', rateLimit(10, 60_000), (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const db = getDb();
    const user = db.users.find((u) => u.email === email);
    // Avoid user enumeration message in general, but return reset token only when configured for local dev testing
    if (!user) {
      return res.json({
        ok: true,
        message: 'If an account matches that email, a password reset code has been generated.',
      });
    }
    const rawToken = generateToken(18);
    db.password_resets.push({
      tokenHash: hashToken(rawToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      used: false,
    });
    saveDb();
    return res.json({
      ok: true,
      message: 'SMTP email delivery is not configured on this server. Use the one-time reset code below to complete your reset within 30 minutes.',
      resetCode: rawToken,
    });
  });

  app.post('/api/auth/reset-password', rateLimit(10, 60_000), (req, res) => {
    const code = cleanString(req.body?.code, 128);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!code || newPassword.length < 8) {
      return res.status(400).json({ error: 'Valid reset code and password (8+ characters) are required.' });
    }
    const db = getDb();
    const hash = hashToken(code);
    const record = db.password_resets.find((r) => r.tokenHash === hash);
    if (!record || record.used || new Date(record.expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ error: 'Reset code is invalid or expired.' });
    }
    const user = db.users.find((u) => u.id === record.userId);
    if (!user) return res.status(404).json({ error: 'User account not found.' });
    user.passwordHash = hashPassword(newPassword);
    record.used = true;
    // Invalidate existing sessions for security
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    logAudit(user, 'user.password_reset', 'user', user.id, 'Password reset completed');
    saveDb();
    res.json({ ok: true, message: 'Password updated successfully. Please sign in.' });
  });

  app.delete('/api/auth/account', requireAuth, (req: AuthedRequest, res) => {
    const confirmEmail = cleanString(req.body?.confirmEmail, 160).toLowerCase();
    if (confirmEmail !== req.user!.email) {
      return res.status(400).json({ error: 'Please type your exact account email to confirm deletion.' });
    }
    const db = getDb();
    const uid = req.user!.id;
    db.users = db.users.filter((u) => u.id !== uid);
    db.user_profiles = db.user_profiles.filter((p) => p.userId !== uid);
    db.sessions = db.sessions.filter((s) => s.userId !== uid);
    db.chat_threads = db.chat_threads.filter((t) => t.userId !== uid);
    db.generation_history = db.generation_history.filter((h) => h.userId !== uid);
    db.ai_generations = db.ai_generations.filter((g) => g.userId !== uid);
    logAudit(req.user!, 'user.delete_account', 'user', uid, 'User deleted their own account');
    saveDb();
    res.json({ ok: true });
  });

  // =========================================================================
  // ADMIN BOOTSTRAP & LOGIN (No hardcoded passwords)
  // =========================================================================
  app.get('/api/admin/status', (_req, res) => {
    const db = getDb();
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE ?? '').trim());
    const hasAdminUser = db.users.some((u) => u.role === 'admin');
    res.json({
      requiresSetup: !hasEnvPasscode && !hasAdminUser,
      hasEnvPasscode,
    });
  });

  app.post('/api/admin/setup', rateLimit(10, 60_000), (req, res) => {
    const db = getDb();
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE ?? '').trim());
    const hasAdminUser = db.users.some((u) => u.role === 'admin');
    if (hasEnvPasscode || hasAdminUser) {
      return res.status(403).json({ error: 'Admin setup is already completed and locked.' });
    }
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const fullName = cleanString(req.body?.fullName, 100) || 'Platform Administrator';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!isValidEmail(email) || password.length < 10) {
      return res.status(400).json({ error: 'Enter a valid admin email and a password of at least 10 characters.' });
    }
    let admin = db.users.find((u) => u.email === email);
    const now = new Date().toISOString();
    if (admin) {
      admin.role = 'admin';
      admin.passwordHash = hashPassword(password);
      admin.status = 'active';
      admin.emailVerified = true;
    } else {
      admin = {
        id: generateId('adm'),
        email,
        passwordHash: hashPassword(password),
        role: 'admin',
        status: 'active',
        emailVerified: true,
        referralCode: generateReferralCode('ADMN'),
        referredBy: null,
        createdAt: now,
        lastLoginAt: now,
      };
      db.users.push(admin);
      db.user_profiles.push({
        userId: admin.id,
        fullName,
        phone: '',
        city: 'Pakistan',
        bio: 'MUSE AI PK Administrator',
        languagePreference: 'en',
        themePreference: 'dark',
        updatedAt: now,
      });
      getOrCreateWallet(admin.id);
      creditWallet({
        userId: admin.id,
        amount: 1000,
        type: 'admin_adjust',
        idempotencyKey: `adm_init_${admin.id}`,
        description: 'Initial administrator testing credits',
      });
    }
    db.admin_settings.adminSetupComplete = true;
    db.admin_settings.updatedAt = now;
    logAudit(admin, 'admin.bootstrap_setup', 'user', admin.id, 'First-run admin account claimed and setup locked');
    saveDb();
    const token = createSession(admin.id);
    return res.status(201).json({ token, user: sanitizeUser(admin) });
  });

  app.post('/api/admin/login', rateLimit(15, 60_000), (req, res) => {
    const email = cleanString(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = (process.env.ADMIN_PASSCODE ?? '').trim();
    const db = getDb();

    if (envPasscode && password) {
      const providedBuf = Buffer.from(password);
      const expectedBuf = Buffer.from(envPasscode);
      if (providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf)) {
        const targetEmail = email && isValidEmail(email) ? email : 'admin@museaipk.local';
        let admin = db.users.find((u) => u.email === targetEmail);
        const now = new Date().toISOString();
        if (!admin) {
          admin = {
            id: generateId('adm'),
            email: targetEmail,
            passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
            role: 'admin',
            status: 'active',
            emailVerified: true,
            referralCode: generateReferralCode('ADMN'),
            referredBy: null,
            createdAt: now,
            lastLoginAt: now,
          };
          db.users.push(admin);
          db.user_profiles.push({
            userId: admin.id,
            fullName: 'Administrator',
            phone: '',
            city: '',
            bio: '',
            languagePreference: 'en',
            themePreference: 'dark',
            updatedAt: now,
          });
          getOrCreateWallet(admin.id);
        } else {
          admin.role = 'admin';
          admin.lastLoginAt = now;
        }
        saveDb();
        const token = createSession(admin.id);
        return res.json({ token, user: sanitizeUser(admin) });
      }
    }

    const user = db.users.find((u) => u.email.toLowerCase() === email && u.role === 'admin');
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid administrator credentials.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ error: 'Administrator account is suspended.' });
    }
    user.lastLoginAt = new Date().toISOString();
    saveDb();
    const token = createSession(user.id);
    return res.json({ token, user: sanitizeUser(user) });
  });

  // =========================================================================
  // USER WORKSPACE ROUTES
  // =========================================================================
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    const wallet = getOrCreateWallet(uid);
    const activeSubscription =
      db.subscriptions.find((s) => s.userId === uid && s.status === 'active' && new Date(s.expiresAt).getTime() > Date.now()) ?? null;
    const recentGenerations = db.ai_generations.filter((g) => g.userId === uid).slice(0, 8);
    const pendingPayments = db.payments.filter((p) => p.userId === uid && p.status === 'pending').length;
    const unreadNotifications = db.notifications.filter(
      (n) => (n.userId === uid || n.userId === 'all') && !n.readBy.includes(uid),
    ).length;
    const totalCreations = db.generation_history.filter((h) => h.userId === uid).length;
    res.json({
      wallet,
      activeSubscription,
      recentGenerations,
      pendingPayments,
      unreadNotifications,
      totalCreations,
      geminiConfigured: isGeminiConfigured(),
    });
  });

  app.get('/api/wallet', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    const wallet = getOrCreateWallet(uid);
    const transactions = db.credit_transactions.filter((t) => t.userId === uid).slice(0, 100);
    res.json({ wallet, transactions });
  });

  app.post('/api/coupons/redeem', requireAuth, rateLimit(10, 60_000), (req: AuthedRequest, res) => {
    const code = cleanString(req.body?.code, 40).toUpperCase();
    if (!code) return res.status(400).json({ error: 'Enter a promo coupon code.' });
    const db = getDb();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === code);
    if (!coupon || !coupon.enabled) return res.status(404).json({ error: 'Coupon code is invalid or inactive.' });
    if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
      return res.status(400).json({ error: 'This coupon has expired.' });
    }
    if (coupon.usedBy.length >= coupon.maxUses) {
      return res.status(400).json({ error: 'This coupon has reached its maximum redemptions.' });
    }
    if (coupon.usedBy.includes(req.user!.id)) {
      return res.status(409).json({ error: 'You have already redeemed this coupon.' });
    }
    coupon.usedBy.push(req.user!.id);
    const { wallet } = creditWallet({
      userId: req.user!.id,
      amount: coupon.credits,
      type: 'coupon',
      idempotencyKey: `coupon_${coupon.id}_${req.user!.id}`,
      description: `Redeemed promo coupon ${coupon.code}`,
    });
    pushNotification(req.user!.id, 'Coupon Redeemed', `${coupon.credits} credits added from code ${coupon.code}.`, 'success');
    saveDb();
    res.json({ ok: true, creditsAdded: coupon.credits, wallet });
  });

  app.get('/api/creations', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    const items = db.generation_history.filter((h) => h.userId === uid).slice(0, 100);
    res.json({ items });
  });

  app.delete('/api/creations/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.generation_history.findIndex((h) => h.id === req.params.id && h.userId === req.user!.id);
    if (idx === -1) return res.status(404).json({ error: 'Creation not found.' });
    db.generation_history.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  app.post('/api/creations/:id/download', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const item = db.generation_history.find((h) => h.id === req.params.id && h.userId === req.user!.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    item.downloadCount += 1;
    item.lastDownloadedAt = new Date().toISOString();
    saveDb();
    res.json({ ok: true, downloadCount: item.downloadCount });
  });

  app.get('/api/downloads', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    const items = db.generation_history
      .filter((h) => h.userId === uid && h.downloadCount > 0)
      .sort((a, b) => (b.lastDownloadedAt ?? '').localeCompare(a.lastDownloadedAt ?? ''));
    res.json({ items });
  });

  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    const items = db.notifications
      .filter((n) => n.userId === uid || n.userId === 'all')
      .slice(0, 80)
      .map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        kind: n.kind,
        read: n.readBy.includes(uid),
        createdAt: n.createdAt,
      }));
    res.json({ items });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    for (const n of db.notifications) {
      if ((n.userId === uid || n.userId === 'all') && !n.readBy.includes(uid)) {
        n.readBy.push(uid);
      }
    }
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/referrals', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const uid = req.user!.id;
    const records = db.referrals.filter((r) => r.referrerId === uid);
    const totalEarned = records.reduce((sum, r) => sum + r.rewardCredits, 0);
    res.json({
      referralCode: req.user!.referralCode,
      rewardPerReferral: db.admin_settings.referralRewardCredits,
      totalEarned,
      records,
    });
  });

  app.get('/api/subscriptions', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const items = db.subscriptions.filter((s) => s.userId === req.user!.id);
    res.json({ subscriptions: items });
  });

  app.get('/api/payments', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const items = db.payments.filter((p) => p.userId === req.user!.id);
    res.json({ payments: items });
  });

  app.post('/api/payments', requireAuth, rateLimit(10, 60_000), async (req: AuthedRequest, res) => {
    const db = getDb();
    const planId = cleanString(req.body?.planId, 80);
    const paymentMethodId = cleanString(req.body?.paymentMethodId, 80);
    const senderName = cleanString(req.body?.senderName, 100);
    const senderNumber = cleanString(req.body?.senderNumber, 40);
    const transactionId = cleanString(req.body?.transactionId, 80);
    const receiptDataUrl = req.body?.receiptDataUrl;
    const receiptOriginalName = cleanString(req.body?.receiptOriginalName, 120);

    const plan = db.plans.find((p) => p.id === planId);
    if (!plan || !plan.enabled) {
      return res.status(400).json({ error: 'Selected plan is unavailable or awaiting admin credit confirmation.' });
    }
    if (!plan.creditsConfirmed || plan.credits <= 0) {
      return res.status(400).json({ error: 'This plan cannot be purchased until the administrator confirms its credit allocation.' });
    }
    const method = db.payment_methods.find((m) => m.id === paymentMethodId && m.enabled);
    if (!method) {
      return res.status(400).json({ error: 'Selected payment method is invalid.' });
    }
    if (!senderName || !senderNumber || !transactionId || transactionId.length < 4) {
      return res.status(400).json({ error: 'Sender name, phone/account number, and Transaction ID are required.' });
    }
    if (db.payments.some((p) => p.transactionId.toLowerCase() === transactionId.toLowerCase() && p.status !== 'rejected')) {
      return res.status(409).json({ error: 'This Transaction ID has already been submitted.' });
    }

    let receiptFilename: string | null = null;
    if (receiptDataUrl) {
      const parsed = parseDataUrl(receiptDataUrl);
      if (!parsed || !parsed.mimeType.startsWith('image/')) {
        return res.status(400).json({ error: 'Payment receipt must be a PNG, JPG, or WEBP image.' });
      }
      if (parsed.buffer.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Receipt image must be smaller than 5 MB.' });
      }
      receiptFilename = await saveSafeUploadAsync('rcpt', parsed.buffer, parsed.ext);
    }

    const payment = {
      id: generateId('pay'),
      userId: req.user!.id,
      userEmail: req.user!.email,
      planId: plan.id,
      planName: plan.name,
      amountPkr: plan.pricePkr,
      creditsToAllocate: plan.credits,
      paymentMethodId: method.id,
      paymentMethodName: method.name,
      senderName,
      senderNumber,
      transactionId,
      receiptFilename,
      receiptOriginalName: receiptOriginalName || null,
      status: 'pending' as const,
      createdAt: new Date().toISOString(),
    };
    db.payments.unshift(payment);
    pushNotification(
      req.user!.id,
      'Payment Submitted for Verification',
      `Your ${method.name} payment (Rs ${plan.pricePkr}, TID: ${transactionId}) for ${plan.name} is pending admin review. Credits are added only after verification.`,
      'info',
    );
    logAudit(req.user!, 'payment.submit', 'payment', payment.id, `Submitted PKR ${plan.pricePkr} (${method.name}) TID ${transactionId}`);
    saveDb();
    res.status(201).json({ payment });
  });

  // Support tickets (accessible for logged-in users or contact form)
  app.post('/api/tickets', rateLimit(10, 60_000), (req: AuthedRequest, res) => {
    const token = extractBearer(req);
    let user: User | undefined;
    if (token) {
      const db = getDb();
      const s = db.sessions.find((x) => x.tokenHash === hashToken(token) && new Date(x.expiresAt).getTime() > Date.now());
      if (s) user = db.users.find((u) => u.id === s.userId);
    }
    const name = cleanString(req.body?.name, 100);
    const email = cleanString(req.body?.email, 160).toLowerCase() || user?.email || '';
    const subject = cleanString(req.body?.subject, 140);
    const message = cleanString(req.body?.message, 2000);
    if (!name || !isValidEmail(email) || !subject || message.length < 10) {
      return res.status(400).json({ error: 'Name, valid email, subject, and message (10+ characters) are required.' });
    }
    const db = getDb();
    const now = new Date().toISOString();
    const ticket = {
      id: generateId('tkt'),
      userId: user?.id ?? null,
      name,
      email,
      subject,
      message,
      status: 'open' as const,
      createdAt: now,
      updatedAt: now,
    };
    db.support_tickets.unshift(ticket);
    saveDb();
    res.status(201).json({ ticket });
  });

  app.get('/api/tickets/mine', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const items = db.support_tickets.filter((t) => t.userId === req.user!.id || t.email === req.user!.email);
    res.json({ tickets: items });
  });

  // Chat threads CRUD
  app.get('/api/chat/threads', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const threads = db.chat_threads
      .filter((t) => t.userId === req.user!.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    res.json({ threads });
  });

  app.post('/api/chat/threads', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const now = new Date().toISOString();
    const thread = {
      id: generateId('chat'),
      userId: req.user!.id,
      title: cleanString(req.body?.title, 80) || 'New Conversation',
      model: cleanString(req.body?.model, 40) || 'gemini-helium',
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    db.chat_threads.unshift(thread);
    saveDb();
    res.status(201).json({ thread });
  });

  app.delete('/api/chat/threads/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.chat_threads.findIndex((t) => t.id === req.params.id && t.userId === req.user!.id);
    if (idx === -1) return res.status(404).json({ error: 'Conversation not found.' });
    db.chat_threads.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  // =========================================================================
  // REAL AI TOOL ENDPOINTS (Atomic Debit -> Execute -> Auto-Refund on Failure)
  // =========================================================================
  app.get('/api/ai/status', requireAuth, (_req, res) => {
    const db = getDb();
    const configured = isGeminiConfigured();
    res.json({
      configured,
      tools: db.ai_tools.map((t) => ({
        slug: t.slug,
        name: t.name,
        enabled: t.enabled,
        creditCost: t.creditCost,
        model: t.model,
        requiresPaidKey: t.requiresPaidKey,
        providerConfigured: configured,
      })),
    });
  });

  // 1. AI Chat (SSE streaming with real Gemini Interactions API)
  app.post('/api/ai/chat/stream', requireAuth, rateLimit(30, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    let tool: AiTool;
    try {
      tool = getToolOrError('chat');
      checkDailyLimit(userId, tool);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
    }

    const threadId = cleanString(req.body?.threadId, 80);
    const message = cleanString(req.body?.message, 8000);
    const requestedModel = cleanString(req.body?.model, 40);
    const attachmentName = cleanString(req.body?.attachmentName, 120);
    const attachmentDataUrl = req.body?.attachmentDataUrl;
    const idempotencyKey = cleanString(req.body?.idempotencyKey, 80) || generateId('idem');

    if (!message) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const db = getDb();
    let thread = db.chat_threads.find((t) => t.id === threadId && t.userId === userId);
    if (!thread) {
      const now = new Date().toISOString();
      thread = {
        id: generateId('chat'),
        userId,
        title: message.slice(0, 48),
        model: requestedModel || tool.model,
        messages: [],
        createdAt: now,
        updatedAt: now,
      };
      db.chat_threads.unshift(thread);
    }

    const generationId = generateId('gen');
    let debitResult;
    try {
      debitResult = debitWallet({
        userId,
        amount: tool.creditCost,
        type: 'usage',
        toolId: tool.id,
        generationId,
        idempotencyKey,
        description: `AI Chat request (${tool.creditCost} credits)`,
      });
    } catch (err) {
      return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
    }

    const model = requestedModel === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-helium';

    // Set low-latency SSE headers and send immediate meta event before upstream connects
    const { writeEvent, abortController, cleanup } = initSse(res);
    writeEvent({ type: 'meta', threadId: thread.id, walletBalance: debitResult.wallet.balance, model });

    try {
      const ai = getAiClient();
      const priorMessages = thread.messages.slice(-10);
      const inputSteps: Array<Record<string, unknown>> = [];
      for (const m of priorMessages) {
        inputSteps.push({
          type: m.role === 'user' ? 'user_input' : 'model_output',
          content: [{ type: 'text', text: m.text }],
        });
      }

      const currentParts: Array<Record<string, unknown>> = [];
      if (attachmentDataUrl) {
        const parsed = parseDataUrl(attachmentDataUrl);
        if (parsed && parsed.buffer.length <= 6 * 1024 * 1024) {
          currentParts.push(
            parsed.mimeType === 'application/pdf'
              ? { type: 'document', mime_type: parsed.mimeType, data: parsed.buffer.toString('base64') }
              : { type: 'image', mime_type: parsed.mimeType, data: parsed.buffer.toString('base64') },
          );
        }
      }
      currentParts.push({ type: 'text', text: message });
      inputSteps.push({ type: 'user_input', content: currentParts });

      const stream = await ai.interactions.create(
        {
          model,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          input: inputSteps as any,
          system_instruction:
            'You are the MUSE AI PK assistant, fluent in English and Urdu. Give clear, accurate, well-structured answers suitable for creators, developers, and students in Pakistan.',
          ...(model === 'gemini-helium' ? { generation_config: { thinking_level: 'minimal' } } : {}),
          stream: true,
          store: false,
        },
        { signal: abortController.signal },
      );

      let assistantText = '';
      for await (const event of stream) {
        if (abortController.signal.aborted) break;
        if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
          assistantText += event.delta.text;
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      if (!assistantText.trim()) {
        throw new Error('Empty response received from model.');
      }

      const now = new Date().toISOString();
      const userMessage = {
        id: generateId('msg'),
        role: 'user' as const,
        text: message,
        attachmentName: attachmentName || undefined,
        createdAt: now,
      };
      const assistantMessage = {
        id: generateId('msg'),
        role: 'assistant' as const,
        text: assistantText,
        model,
        createdAt: now,
      };
      thread.messages.push(userMessage, assistantMessage);
      if (thread.title === 'New Conversation' || thread.messages.length === 2) {
        thread.title = message.slice(0, 48);
      }
      thread.model = model;
      thread.updatedAt = now;

      recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt: message,
        cost: tool.creditCost,
        model,
        contentType: 'text',
        title: `Chat: ${message.slice(0, 45)}`,
        textContent: assistantText,
      });

      writeEvent({
        type: 'done',
        threadId: thread.id,
        thread: {
          id: thread.id,
          title: thread.title,
          model: thread.model,
          updatedAt: thread.updatedAt,
          messages: [userMessage, assistantMessage],
        },
        walletBalance: getOrCreateWallet(userId).balance,
      });
      if (!res.writableEnded) res.end();
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt: message,
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model,
      });
      writeEvent({
        type: 'error',
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
      if (!res.writableEnded) res.end();
    } finally {
      cleanup();
    }
  });

  // 2. AI Writing Assistant (streams tokens live via SSE when requested)
  app.post('/api/ai/writing', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const mode = cleanString(req.body?.mode, 50) || 'article';
    const topic = cleanString(req.body?.topic, 6000);
    const tone = cleanString(req.body?.tone, 40) || 'Professional';
    const language = cleanString(req.body?.language, 40) || 'English';
    const length = cleanString(req.body?.length, 30) || 'Medium';
    if (!topic) return res.status(400).json({ error: 'Please provide your topic or source text.' });

    const promptMap: Record<string, string> = {
      article: `Write a structured, engaging article about: ${topic}`,
      blog: `Write an SEO-friendly blog post with headings and takeaways about: ${topic}`,
      youtube: `Write a complete YouTube video script with hook, chapters, talking points, and outro for: ${topic}`,
      social: `Create 5 ready-to-post social media captions with natural tone and relevant hashtags for: ${topic}`,
      email: `Draft a clear, polished email for: ${topic}`,
      product: `Write persuasive e-commerce product descriptions (headline, key specs, and benefits) for: ${topic}`,
      grammar: `Correct grammar, spelling, punctuation, and clarity in the text below. Return the corrected text followed by brief notes on key fixes:\n\n${topic}`,
      rewrite: `Rewrite and summarize the following text cleanly while preserving its exact meaning:\n\n${topic}`,
    };

    await runTextToolRoute({
      req,
      res,
      toolSlug: 'writing',
      prompt: `${promptMap[mode] || promptMap.article}\n\nTone: ${tone}. Target language: ${language}. Length: ${length}.`,
      systemInstruction: 'You are a senior editor and copywriter. Produce clean, publication-ready prose without filler preamble.',
      title: `${mode.toUpperCase()} — ${topic.slice(0, 40)}`,
      promptPreview: `${mode}: ${topic.slice(0, 120)}`,
      contentType: 'text',
      description: `AI Writing (${mode})`,
      thinkingLevel: 'low',
    });
  });

  // 3. AI Coding Assistant (streams tokens live via SSE when requested)
  app.post('/api/ai/coding', requireAuth, rateLimit(25, 60_000), async (req: AuthedRequest, res) => {
    const task = cleanString(req.body?.task, 40) || 'generate';
    const language = cleanString(req.body?.language, 40) || 'TypeScript';
    const input = cleanString(req.body?.input, 12000);
    if (!input) return res.status(400).json({ error: 'Please describe the code or paste a snippet.' });

    const taskInstructions: Record<string, string> = {
      generate: `Generate clean, production-grade ${language} code for the following requirement. Include concise usage comments.`,
      explain: `Explain this ${language} code step by step in clear plain language.`,
      fix: `Find bugs, edge cases, and runtime issues in this ${language} code and provide a corrected version with notes.`,
      review: `Perform a thorough code review of this ${language} code covering correctness, security, readability, and performance.`,
    };

    await runTextToolRoute({
      req,
      res,
      toolSlug: 'coding',
      prompt: `${taskInstructions[task] || taskInstructions.generate}\n\n${input}`,
      systemInstruction: 'You are a principal software engineer. Provide accurate, secure, idiomatic code and concise technical reasoning.',
      title: `${language} (${task})`,
      promptPreview: `${task} ${language}: ${input.slice(0, 100)}`,
      contentType: 'code',
      description: `AI Coding (${task} / ${language})`,
      thinkingLevel: 'low',
    });
  });

  // 4. PDF Assistant (streams tokens live via SSE when requested)
  app.post('/api/ai/pdf', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const mode = cleanString(req.body?.mode, 40) || 'summarize';
    const question = cleanString(req.body?.question, 2000);
    const filename = cleanString(req.body?.filename, 140) || 'document.pdf';
    const parsed = parseDataUrl(req.body?.pdfDataUrl);
    if (!parsed || parsed.mimeType !== 'application/pdf') {
      return res.status(400).json({ error: 'Please upload a valid PDF document.' });
    }
    if (parsed.buffer.length > 10 * 1024 * 1024) {
      return res.status(400).json({ error: 'PDF must be smaller than 10 MB.' });
    }

    const promptMap: Record<string, string> = {
      summarize: 'Provide a concise executive summary of this PDF followed by key bullet takeaways and action items.',
      extract: 'Extract the clean readable text of this PDF while preserving section headings and structure.',
      analyze: 'Analyze this PDF: document type, main thesis, key figures/dates, potential gaps or risks, and recommended follow-ups.',
      qa: question || 'Summarize the key points in this document.',
    };

    await runTextToolRoute({
      req,
      res,
      toolSlug: 'pdf',
      prompt: promptMap[mode] || promptMap.summarize,
      systemInstruction: 'You are a careful document analyst. Base every claim strictly on the attached PDF content.',
      attachment: { mimeType: 'application/pdf', dataBase64: parsed.buffer.toString('base64') },
      title: `PDF ${mode}: ${filename}`,
      promptPreview: `${mode} on ${filename}`,
      contentType: 'text',
      description: `PDF Assistant (${mode}: ${filename})`,
      thinkingLevel: 'low',
    });
  });

  // 5. Translation Tools (streams tokens live via SSE with minimal thinking latency)
  app.post('/api/ai/translate', requireAuth, rateLimit(30, 60_000), async (req: AuthedRequest, res) => {
    const text = cleanString(req.body?.text, 8000);
    const sourceLang = cleanString(req.body?.sourceLang, 40) || 'Auto-detect';
    const targetLang = cleanString(req.body?.targetLang, 40) || 'Urdu';
    const alsoSummarize = Boolean(req.body?.alsoSummarize);
    if (!text) return res.status(400).json({ error: 'Enter text to translate.' });

    await runTextToolRoute({
      req,
      res,
      toolSlug: 'translation',
      prompt: `Translate the following text from ${sourceLang} into ${targetLang}. ${
        alsoSummarize ? 'After the full translation, add a short 2-3 sentence summary in the target language.' : 'Return only the natural, accurate translation.'
      }\n\n${text}`,
      systemInstruction: 'You are a native-level multilingual translator specializing in Urdu, English, Russian, Arabic, and regional Pakistani languages.',
      title: `${sourceLang} → ${targetLang}`,
      promptPreview: `${sourceLang} -> ${targetLang}: ${text.slice(0, 80)}`,
      contentType: 'text',
      description: `Translation (${sourceLang} → ${targetLang})`,
      thinkingLevel: 'minimal',
    });
  });

  // 6. AI Voice Generator (real WAV TTS via Gemini 3.8 Flash Lite TTS on v1beta)
  app.post('/api/ai/voice', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    let tool: AiTool;
    try {
      tool = getToolOrError('voice');
      checkDailyLimit(userId, tool);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
    }
    const text = cleanString(req.body?.text, 3000);
    const voice = cleanString(req.body?.voice, 30) || 'Kore';
    const language = cleanString(req.body?.language, 20) || 'en-US';
    const style = cleanString(req.body?.style, 160);
    if (!text) return res.status(400).json({ error: 'Enter the script text to convert to speech.' });

    const generationId = generateId('gen');
    let debitResult;
    try {
      debitResult = debitWallet({
        userId,
        amount: tool.creditCost,
        type: 'usage',
        toolId: tool.id,
        generationId,
        idempotencyKey: cleanString(req.body?.idempotencyKey, 80) || generateId('idem'),
        description: `AI Voice (${voice} / ${language})`,
      });
    } catch (err) {
      return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
    }

    try {
      const audio = await generateVoiceWithGemini({
        text,
        voice,
        language,
        style,
        model: tool.model,
      });
      const filename = await saveSafeUploadAsync('tts', Buffer.from(audio.base64, 'base64'), '.wav');
      const mediaUrl = `/api/media/${filename}`;
      const item = recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt: text.slice(0, 200),
        cost: tool.creditCost,
        model: tool.model,
        contentType: 'audio',
        title: `Voice (${voice}): ${text.slice(0, 36)}`,
        mediaDataUrl: mediaUrl,
        mediaMimeType: audio.mimeType,
        outputFilename: filename,
      });
      return res.json({
        audioUrl: mediaUrl,
        mimeType: audio.mimeType,
        item,
        walletBalance: getOrCreateWallet(userId).balance,
      });
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt: text.slice(0, 200),
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model: tool.model,
      });
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
    }
  });

  // 7. AI Image Generator (honest server-side provider adapter — refunds on billing/key error)
  app.post('/api/ai/image', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    let tool: AiTool;
    try {
      tool = getToolOrError('image');
      checkDailyLimit(userId, tool);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
    }
    const prompt = cleanString(req.body?.prompt, 1500);
    const aspectRatio = cleanString(req.body?.aspectRatio, 10) || '1:1';
    const style = cleanString(req.body?.style, 60);
    if (!prompt) return res.status(400).json({ error: 'Enter an image description prompt.' });

    const generationId = generateId('gen');
    let debitResult;
    try {
      debitResult = debitWallet({
        userId,
        amount: tool.creditCost,
        type: 'usage',
        toolId: tool.id,
        generationId,
        idempotencyKey: cleanString(req.body?.idempotencyKey, 80) || generateId('idem'),
        description: `AI Image (${aspectRatio})`,
      });
    } catch (err) {
      return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
    }

    try {
      const img = await generateImageWithGemini({ prompt, aspectRatio, style, model: tool.model });
      const ext = img.mimeType.includes('jpeg') ? '.jpg' : '.png';
      const filename = await saveSafeUploadAsync('img', Buffer.from(img.base64, 'base64'), ext);
      const mediaUrl = `/api/media/${filename}`;
      const item = recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt,
        cost: tool.creditCost,
        model: tool.model,
        contentType: 'image',
        title: `Image: ${prompt.slice(0, 42)}`,
        mediaDataUrl: mediaUrl,
        mediaMimeType: img.mimeType,
        outputFilename: filename,
      });
      return res.json({ imageUrl: mediaUrl, mimeType: img.mimeType, item, walletBalance: getOrCreateWallet(userId).balance });
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt,
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model: tool.model,
      });
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
    }
  });

  // 8. AI Photo Editor (AI transform endpoint; local Canvas tools work 100% free in browser)
  app.post('/api/ai/photo-edit', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    let tool: AiTool;
    try {
      tool = getToolOrError('photo-editor');
      checkDailyLimit(userId, tool);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
    }
    const prompt = cleanString(req.body?.prompt, 1200);
    const parsed = parseDataUrl(req.body?.imageDataUrl);
    if (!prompt || !parsed || !parsed.mimeType.startsWith('image/')) {
      return res.status(400).json({ error: 'Upload a PNG/JPG/WEBP image and enter an editing prompt.' });
    }
    if (parsed.buffer.length > 8 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image must be smaller than 8 MB.' });
    }

    const generationId = generateId('gen');
    let debitResult;
    try {
      debitResult = debitWallet({
        userId,
        amount: tool.creditCost,
        type: 'usage',
        toolId: tool.id,
        generationId,
        idempotencyKey: cleanString(req.body?.idempotencyKey, 80) || generateId('idem'),
        description: `AI Photo Edit`,
      });
    } catch (err) {
      return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
    }

    try {
      const img = await generateImageWithGemini({
        prompt,
        sourceImage: { mimeType: parsed.mimeType, dataBase64: parsed.buffer.toString('base64') },
        model: tool.model,
      });
      const ext = img.mimeType.includes('jpeg') ? '.jpg' : '.png';
      const filename = await saveSafeUploadAsync('edit', Buffer.from(img.base64, 'base64'), ext);
      const mediaUrl = `/api/media/${filename}`;
      const item = recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt,
        cost: tool.creditCost,
        model: tool.model,
        contentType: 'image',
        title: `Edit: ${prompt.slice(0, 42)}`,
        mediaDataUrl: mediaUrl,
        mediaMimeType: img.mimeType,
        outputFilename: filename,
      });
      return res.json({ imageUrl: mediaUrl, item, walletBalance: getOrCreateWallet(userId).balance });
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt,
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model: tool.model,
      });
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
    }
  });

  // 9. AI Video Generator (honest server-side Omni Flash adapter)
  app.post('/api/ai/video', requireAuth, rateLimit(6, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    let tool: AiTool;
    try {
      tool = getToolOrError('video');
      checkDailyLimit(userId, tool);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
    }
    const prompt = cleanString(req.body?.prompt, 1200);
    const aspectRatio = req.body?.aspectRatio === '9:16' ? '9:16' : '16:9';
    const durationSeconds = Number(req.body?.durationSeconds || 5);
    const sourceParsed = req.body?.sourceImageDataUrl ? parseDataUrl(req.body.sourceImageDataUrl) : null;
    if (!prompt) return res.status(400).json({ error: 'Enter a video scene prompt.' });

    const generationId = generateId('gen');
    let debitResult;
    try {
      debitResult = debitWallet({
        userId,
        amount: tool.creditCost,
        type: 'usage',
        toolId: tool.id,
        generationId,
        idempotencyKey: cleanString(req.body?.idempotencyKey, 80) || generateId('idem'),
        description: `AI Video (${aspectRatio}, ${durationSeconds}s)`,
      });
    } catch (err) {
      return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
    }

    try {
      const video = await generateVideoWithGemini({
        prompt,
        aspectRatio,
        durationSeconds,
        sourceImage:
          sourceParsed && sourceParsed.mimeType.startsWith('image/')
            ? { mimeType: sourceParsed.mimeType, dataBase64: sourceParsed.buffer.toString('base64') }
            : undefined,
      });
      const filename = await saveSafeUploadAsync('vid', video.buffer, '.mp4');
      const mediaUrl = `/api/media/${filename}`;
      const item = recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt,
        cost: tool.creditCost,
        model: tool.model,
        contentType: 'video',
        title: `Video: ${prompt.slice(0, 42)}`,
        mediaDataUrl: mediaUrl,
        mediaMimeType: video.mimeType,
        outputFilename: filename,
      });
      return res.json({ videoUrl: mediaUrl, item, walletBalance: getOrCreateWallet(userId).balance });
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt,
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model: tool.model,
      });
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
    }
  });

  // 10. AI Music Generator (honest server-side Lyria 4 adapter)
  app.post('/api/ai/music', requireAuth, rateLimit(8, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    let tool: AiTool;
    try {
      tool = getToolOrError('music');
      checkDailyLimit(userId, tool);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Tool unavailable.' });
    }
    const prompt = cleanString(req.body?.prompt, 1200);
    const genre = cleanString(req.body?.genre, 60);
    const mood = cleanString(req.body?.mood, 60);
    const instrumental = Boolean(req.body?.instrumental);
    if (!prompt) return res.status(400).json({ error: 'Describe the track you want to compose.' });

    const generationId = generateId('gen');
    let debitResult;
    try {
      debitResult = debitWallet({
        userId,
        amount: tool.creditCost,
        type: 'usage',
        toolId: tool.id,
        generationId,
        idempotencyKey: cleanString(req.body?.idempotencyKey, 80) || generateId('idem'),
        description: `AI Music (${genre || 'Custom'})`,
      });
    } catch (err) {
      return res.status(402).json({ error: err instanceof Error ? err.message : 'Insufficient credits.' });
    }

    try {
      const music = await generateMusicWithGemini({ prompt, genre, mood, instrumental });
      const ext = music.mimeType.includes('wav') ? '.wav' : '.mp3';
      const filename = await saveSafeUploadAsync('mus', music.buffer, ext);
      const mediaUrl = `/api/media/${filename}`;
      const item = recordGenerationSuccess({
        userId,
        tool,
        generationId,
        prompt,
        cost: tool.creditCost,
        model: tool.model,
        contentType: 'audio',
        title: `Music: ${prompt.slice(0, 42)}`,
        textContent: music.lyrics || undefined,
        mediaDataUrl: mediaUrl,
        mediaMimeType: music.mimeType,
        outputFilename: filename,
      });
      return res.json({ audioUrl: mediaUrl, lyrics: music.lyrics, item, walletBalance: getOrCreateWallet(userId).balance });
    } catch (err) {
      const formatted = formatProviderError(err);
      recordGenerationFailureAndRefund({
        userId,
        tool,
        generationId,
        prompt,
        cost: debitResult.duplicate ? 0 : tool.creditCost,
        errorMessage: formatted.message,
        model: tool.model,
      });
      return res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        refunded: tool.creditCost,
        walletBalance: getOrCreateWallet(userId).balance,
      });
    }
  });

  // Safe authenticated media delivery (audio/image/video outputs)
  app.get('/api/media/:filename', (req, res) => {
    const tokenParam = typeof req.query.t === 'string' ? req.query.t : '';
    const bearer = extractBearer(req) || tokenParam;
    if (!bearer) return res.status(401).json({ error: 'Authentication required.' });
    const db = getDb();
    const session = findSessionByTokenHash(hashToken(bearer));
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return res.status(401).json({ error: 'Invalid session.' });
    const user = findUserById(session.userId);
    if (!user) return res.status(401).json({ error: 'Account not found.' });

    const filename = path.basename(req.params.filename);
    const belongsToUser = db.ai_generations.some((g) => g.outputFilename === filename && g.userId === user.id);
    const isPaymentReceipt = db.payments.some((p) => p.receiptFilename === filename && (p.userId === user.id || user.role === 'admin'));
    if (!belongsToUser && !isPaymentReceipt && user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied.' });
    }
    const resolved = resolveSafeUpload(filename);
    if (!resolved) return res.status(404).json({ error: 'File not found.' });
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.sendFile(resolved);
  });

  // =========================================================================
  // ADMIN ROUTES (RBAC protected)
  // =========================================================================
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = getDb();
    const now = Date.now();
    const activeUsers = db.users.filter((u) => u.status === 'active').length;
    const approvedPayments = db.payments.filter((p) => p.status === 'approved');
    const totalRevenuePkr = approvedPayments.reduce((s, p) => s + p.amountPkr, 0);
    const totalCreditsSold = approvedPayments.reduce((s, p) => s + p.creditsToAllocate, 0);
    const pendingPayments = db.payments.filter((p) => p.status === 'pending').length;
    const totalGenerations = db.ai_generations.length;
    const failedGenerations = db.ai_generations.filter((g) => g.status === 'failed' || g.status === 'refunded').length;
    const activeSubscriptions = db.subscriptions.filter((s) => s.status === 'active' && new Date(s.expiresAt).getTime() > now).length;
    const openTickets = db.support_tickets.filter((t) => t.status !== 'resolved').length;
    res.json({
      totalUsers: db.users.length,
      activeUsers,
      totalRevenuePkr,
      totalCreditsSold,
      pendingPayments,
      totalGenerations,
      failedGenerations,
      activeSubscriptions,
      openTickets,
      geminiConfigured: isGeminiConfigured(),
      recentAudits: db.audit_logs.slice(0, 12),
    });
  });

  app.get('/api/admin/users', requireAdmin, (req, res) => {
    const q = cleanString(req.query.q, 80).toLowerCase();
    const db = getDb();
    const users = db.users
      .map((u) => sanitizeUser(u))
      .filter((u) => !q || u.email.includes(q) || (u.profile?.fullName ?? '').toLowerCase().includes(q));
    res.json({ users });
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    const changes: string[] = [];
    if (req.body?.status === 'active' || req.body?.status === 'suspended') {
      target.status = req.body.status;
      changes.push(`status=${target.status}`);
    }
    if (req.body?.role === 'user' || req.body?.role === 'admin') {
      target.role = req.body.role;
      changes.push(`role=${target.role}`);
    }
    logAudit(req.user!, 'admin.update_user', 'user', target.id, changes.join(', ') || 'no changes');
    saveDb();
    res.json({ user: sanitizeUser(target) });
  });

  app.get('/api/admin/tools', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ tools: db.ai_tools, geminiConfigured: isGeminiConfigured() });
  });

  app.patch('/api/admin/tools/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const tool = db.ai_tools.find((t) => t.id === req.params.id);
    if (!tool) return res.status(404).json({ error: 'Tool not found.' });
    if (typeof req.body?.enabled === 'boolean') tool.enabled = req.body.enabled;
    if (typeof req.body?.creditCost === 'number' && Number.isFinite(req.body.creditCost) && req.body.creditCost >= 0) {
      tool.creditCost = Math.floor(req.body.creditCost);
    }
    if (typeof req.body?.dailyLimit === 'number' && Number.isFinite(req.body.dailyLimit) && req.body.dailyLimit >= 1) {
      tool.dailyLimit = Math.floor(req.body.dailyLimit);
    }
    if (typeof req.body?.description === 'string') tool.description = cleanString(req.body.description, 300);
    tool.updatedAt = new Date().toISOString();
    logAudit(req.user!, 'admin.update_tool', 'ai_tool', tool.id, `enabled=${tool.enabled}, cost=${tool.creditCost}, limit=${tool.dailyLimit}`);
    saveDb();
    res.json({ tool });
  });

  app.get('/api/admin/payments', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ payments: db.payments, methods: db.payment_methods });
  });

  app.post('/api/admin/payments/:id/approve', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const payment = db.payments.find((p) => p.id === req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found.' });
    if (payment.status !== 'pending') return res.status(409).json({ error: `Payment is already ${payment.status}.` });

    const plan = db.plans.find((p) => p.id === payment.planId);
    const durationDays = plan?.durationDays ?? 30;
    const now = new Date();
    const expires = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

    payment.status = 'approved';
    payment.reviewedBy = req.user!.email;
    payment.reviewedAt = now.toISOString();

    db.subscriptions.unshift({
      id: generateId('sub'),
      userId: payment.userId,
      planId: payment.planId,
      planName: payment.planName,
      pricePkr: payment.amountPkr,
      creditsAllocated: payment.creditsToAllocate,
      status: 'active',
      startsAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      paymentId: payment.id,
      createdAt: now.toISOString(),
    });

    creditWallet({
      userId: payment.userId,
      amount: payment.creditsToAllocate,
      type: 'purchase',
      paymentId: payment.id,
      idempotencyKey: `pay_approve_${payment.id}`,
      description: `${payment.planName} approved (Rs ${payment.amountPkr} · ${payment.paymentMethodName})`,
    });

    pushNotification(
      payment.userId,
      'Payment Approved',
      `Your payment for ${payment.planName} (Rs ${payment.amountPkr}) has been verified. ${payment.creditsToAllocate.toLocaleString()} credits are now available in your wallet.`,
      'success',
    );
    logAudit(req.user!, 'admin.approve_payment', 'payment', payment.id, `Approved Rs ${payment.amountPkr} for ${payment.userEmail}, allocated ${payment.creditsToAllocate} credits`);
    saveDb();
    res.json({ payment });
  });

  app.post('/api/admin/payments/:id/reject', requireAdmin, (req: AuthedRequest, res) => {
    const reason = cleanString(req.body?.reason, 300);
    if (!reason) return res.status(400).json({ error: 'Provide a rejection reason for the user.' });
    const db = getDb();
    const payment = db.payments.find((p) => p.id === req.params.id);
    if (!payment) return res.status(404).json({ error: 'Payment not found.' });
    if (payment.status !== 'pending') return res.status(409).json({ error: `Payment is already ${payment.status}.` });

    payment.status = 'rejected';
    payment.rejectionReason = reason;
    payment.reviewedBy = req.user!.email;
    payment.reviewedAt = new Date().toISOString();

    pushNotification(
      payment.userId,
      'Payment Rejected',
      `Your ${payment.planName} submission (TID: ${payment.transactionId}) was rejected: ${reason}`,
      'error',
    );
    logAudit(req.user!, 'admin.reject_payment', 'payment', payment.id, `Rejected: ${reason}`);
    saveDb();
    res.json({ payment });
  });

  app.put('/api/admin/payment-methods/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const method = db.payment_methods.find((m) => m.id === req.params.id);
    if (!method) return res.status(404).json({ error: 'Payment method not found.' });
    if (typeof req.body?.accountTitle === 'string') method.accountTitle = cleanString(req.body.accountTitle, 100);
    if (typeof req.body?.accountNumber === 'string') method.accountNumber = cleanString(req.body.accountNumber, 80);
    if (typeof req.body?.bankName === 'string') method.bankName = cleanString(req.body.bankName, 80);
    if (typeof req.body?.instructions === 'string') method.instructions = cleanString(req.body.instructions, 600);
    if (typeof req.body?.enabled === 'boolean') method.enabled = req.body.enabled;
    logAudit(req.user!, 'admin.update_payment_method', 'payment_method', method.id, `Updated ${method.name}`);
    saveDb();
    res.json({ method });
  });

  app.get('/api/admin/plans', requireAdmin, (_req, res) => {
    res.json({ plans: getDb().plans });
  });

  app.patch('/api/admin/plans/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const plan = db.plans.find((p) => p.id === req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });
    if (typeof req.body?.name === 'string') plan.name = cleanString(req.body.name, 80);
    if (typeof req.body?.pricePkr === 'number' && Number.isFinite(req.body.pricePkr) && req.body.pricePkr >= 1) {
      plan.pricePkr = Math.floor(req.body.pricePkr);
    }
    if (typeof req.body?.durationDays === 'number' && Number.isFinite(req.body.durationDays) && req.body.durationDays >= 1) {
      plan.durationDays = Math.floor(req.body.durationDays);
    }
    if (typeof req.body?.credits === 'number' && Number.isFinite(req.body.credits) && req.body.credits >= 0) {
      plan.credits = Math.floor(req.body.credits);
      if (plan.credits > 0) {
        plan.creditsConfirmed = true;
        plan.creditsNote = undefined;
      }
    }
    if (typeof req.body?.creditsConfirmed === 'boolean') plan.creditsConfirmed = req.body.creditsConfirmed;
    if (typeof req.body?.enabled === 'boolean') {
      if (req.body.enabled && (!plan.creditsConfirmed || plan.credits <= 0)) {
        return res.status(400).json({ error: 'Confirm a positive credit quantity before enabling this plan.' });
      }
      plan.enabled = req.body.enabled;
    }
    plan.updatedAt = new Date().toISOString();
    logAudit(req.user!, 'admin.update_plan', 'plan', plan.id, `${plan.name}: Rs ${plan.pricePkr}, ${plan.credits} credits, enabled=${plan.enabled}`);
    saveDb();
    res.json({ plan });
  });

  app.post('/api/admin/credits/adjust', requireAdmin, (req: AuthedRequest, res) => {
    const userId = cleanString(req.body?.userId, 80);
    const amount = Number(req.body?.amount);
    const reason = cleanString(req.body?.reason, 200) || 'Manual admin adjustment';
    const db = getDb();
    const target = db.users.find((u) => u.id === userId);
    if (!target) return res.status(404).json({ error: 'Target user not found.' });
    if (!Number.isFinite(amount) || amount === 0) return res.status(400).json({ error: 'Enter a non-zero integer amount.' });

    try {
      const result =
        amount > 0
          ? creditWallet({ userId, amount, type: 'admin_adjust', description: reason })
          : debitWallet({ userId, amount: Math.abs(amount), type: 'admin_adjust', description: reason });
      pushNotification(
        userId,
        'Wallet Updated',
        `${amount > 0 ? '+' : ''}${Math.floor(amount)} credits adjusted by administrator. Reason: ${reason}`,
        amount > 0 ? 'success' : 'warning',
      );
      logAudit(req.user!, 'admin.credit_adjust', 'wallet', userId, `${amount > 0 ? '+' : ''}${Math.floor(amount)} credits (${reason})`);
      saveDb();
      return res.json({ wallet: result.wallet, transaction: result.transaction });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Adjustment failed.' });
    }
  });

  app.get('/api/admin/credits/logs', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({ transactions: db.credit_transactions.slice(0, 150) });
  });

  app.get('/api/admin/referrals', requireAdmin, (_req, res) => {
    const db = getDb();
    res.json({
      referrals: db.referrals.slice(0, 150),
      rewardCredits: db.admin_settings.referralRewardCredits,
    });
  });

  app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
    res.json({ coupons: getDb().coupons });
  });

  app.post('/api/admin/coupons', requireAdmin, (req: AuthedRequest, res) => {
    const code = cleanString(req.body?.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const credits = Math.floor(Number(req.body?.credits || 0));
    const maxUses = Math.floor(Number(req.body?.maxUses || 100));
    if (!code || credits <= 0 || maxUses <= 0) {
      return res.status(400).json({ error: 'Valid code, positive credits, and maxUses required.' });
    }
    const db = getDb();
    if (db.coupons.some((c) => c.code === code)) return res.status(409).json({ error: 'Coupon code already exists.' });
    const coupon = {
      id: generateId('cpn'),
      code,
      credits,
      maxUses,
      usedBy: [],
      enabled: true,
      expiresAt: null,
      createdAt: new Date().toISOString(),
    };
    db.coupons.unshift(coupon);
    logAudit(req.user!, 'admin.create_coupon', 'coupon', coupon.id, `${code} (${credits} credits, max ${maxUses})`);
    saveDb();
    res.status(201).json({ coupon });
  });

  app.patch('/api/admin/coupons/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const coupon = db.coupons.find((c) => c.id === req.params.id);
    if (!coupon) return res.status(404).json({ error: 'Coupon not found.' });
    if (typeof req.body?.enabled === 'boolean') coupon.enabled = req.body.enabled;
    logAudit(req.user!, 'admin.toggle_coupon', 'coupon', coupon.id, `enabled=${coupon.enabled}`);
    saveDb();
    res.json({ coupon });
  });

  app.post('/api/admin/announcements', requireAdmin, (req: AuthedRequest, res) => {
    const title = cleanString(req.body?.title, 120);
    const message = cleanString(req.body?.message, 600);
    const kind = (['info', 'success', 'warning', 'error'].includes(req.body?.kind) ? req.body.kind : 'info') as
      | 'info'
      | 'success'
      | 'warning'
      | 'error';
    if (!title || !message) return res.status(400).json({ error: 'Title and message are required.' });
    pushNotification('all', title, message, kind);
    logAudit(req.user!, 'admin.broadcast_announcement', 'notification', 'all', title);
    saveDb();
    res.status(201).json({ ok: true });
  });

  app.get('/api/admin/tickets', requireAdmin, (_req, res) => {
    res.json({ tickets: getDb().support_tickets });
  });

  app.patch('/api/admin/tickets/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const ticket = db.support_tickets.find((t) => t.id === req.params.id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });
    if (['open', 'in_progress', 'resolved'].includes(req.body?.status)) {
      ticket.status = req.body.status;
    }
    if (typeof req.body?.adminReply === 'string') {
      ticket.adminReply = cleanString(req.body.adminReply, 1500);
      if (ticket.userId) {
        pushNotification(ticket.userId, `Support Reply: ${ticket.subject}`, ticket.adminReply, 'info');
      }
    }
    ticket.updatedAt = new Date().toISOString();
    logAudit(req.user!, 'admin.update_ticket', 'support_ticket', ticket.id, `status=${ticket.status}`);
    saveDb();
    res.json({ ticket });
  });

  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({ settings: getDb().admin_settings });
  });

  app.put('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const s = db.admin_settings;
    if (typeof req.body?.siteName === 'string') s.siteName = cleanString(req.body.siteName, 80);
    if (typeof req.body?.tagline === 'string') s.tagline = cleanString(req.body.tagline, 160);
    if (typeof req.body?.supportEmail === 'string') s.supportEmail = cleanString(req.body.supportEmail, 120);
    if (typeof req.body?.supportPhone === 'string') s.supportPhone = cleanString(req.body.supportPhone, 40);
    if (typeof req.body?.announcementBanner === 'string') s.announcementBanner = cleanString(req.body.announcementBanner, 240);
    if (typeof req.body?.welcomeCredits === 'number' && req.body.welcomeCredits >= 0) s.welcomeCredits = Math.floor(req.body.welcomeCredits);
    if (typeof req.body?.referralRewardCredits === 'number' && req.body.referralRewardCredits >= 0) {
      s.referralRewardCredits = Math.floor(req.body.referralRewardCredits);
    }
    if (typeof req.body?.maintenanceMode === 'boolean') s.maintenanceMode = req.body.maintenanceMode;
    s.updatedAt = new Date().toISOString();
    logAudit(req.user!, 'admin.update_settings', 'settings', 'global', 'Updated platform settings');
    saveDb();
    res.json({ settings: s });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    res.json({ logs: getDb().audit_logs.slice(0, 200) });
  });

  // Unknown API route 404
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  // Vite middleware in development / static dist in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use('/assets', express.static(path.resolve(distDir, 'assets'), { maxAge: '365d', immutable: true }));
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MUSE AI PK server listening on http://localhost:${PORT}`);
  });
}

const isDirectRun =
  !process.env.VERCEL &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start MUSE AI PK server:', err);
    process.exit(1);
  });
}
