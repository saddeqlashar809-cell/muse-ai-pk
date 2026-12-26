export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  referralCode: string;
  referredBy: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UserProfile {
  userId: string;
  fullName: string;
  phone: string;
  city: string;
  bio: string;
  languagePreference: 'en' | 'ur';
  themePreference: 'dark' | 'light';
  updatedAt: string;
}

export interface Session {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface PasswordResetToken {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  used: boolean;
}

export interface EmailVerifyToken {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  used: boolean;
}

export interface Wallet {
  userId: string;
  balance: number;
  reserved: number;
  totalPurchased: number;
  totalSpent: number;
  totalRefunded: number;
  updatedAt: string;
}

export type CreditTxType = 'purchase' | 'usage' | 'refund' | 'referral_reward' | 'coupon' | 'admin_adjust' | 'welcome_bonus';

export interface CreditTransaction {
  id: string;
  userId: string;
  type: CreditTxType;
  amount: number; // positive for credit, negative for debit
  balanceAfter: number;
  toolId?: string;
  generationId?: string;
  paymentId?: string;
  idempotencyKey?: string;
  description: string;
  createdAt: string;
}

export interface Plan {
  id: string;
  name: string;
  slug: string;
  pricePkr: number;
  durationDays: number;
  credits: number;
  creditsConfirmed: boolean; // False for Premium Plan until admin confirms the ambiguous quantity
  creditsNote?: string;
  features: string[];
  recommended?: boolean;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SubscriptionStatus = 'active' | 'expired' | 'pending' | 'cancelled';

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  pricePkr: number;
  creditsAllocated: number;
  status: SubscriptionStatus;
  startsAt: string;
  expiresAt: string;
  paymentId: string;
  createdAt: string;
}

export interface PaymentMethod {
  id: string;
  name: string;
  type: 'jazzcash' | 'easypaisa' | 'bank_transfer' | 'gateway';
  accountTitle: string;
  accountNumber: string;
  bankName?: string;
  instructions: string;
  enabled: boolean;
}

export type PaymentStatus = 'pending' | 'approved' | 'rejected';

export interface Payment {
  id: string;
  userId: string;
  userEmail: string;
  planId: string;
  planName: string;
  amountPkr: number;
  creditsToAllocate: number;
  paymentMethodId: string;
  paymentMethodName: string;
  senderName: string;
  senderNumber: string;
  transactionId: string;
  receiptFilename: string | null;
  receiptOriginalName: string | null;
  status: PaymentStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface AiTool {
  id: string;
  slug: string;
  name: string;
  category: 'Conversation' | 'Visual' | 'Audio' | 'Writing & Code' | 'Documents';
  description: string;
  provider: 'gemini' | 'gemini_paid' | 'hybrid_canvas';
  model: string;
  creditCost: number;
  dailyLimit: number;
  enabled: boolean;
  requiresPaidKey: boolean;
  route: string;
  updatedAt: string;
}

export interface AiGeneration {
  id: string;
  userId: string;
  toolId: string;
  toolName: string;
  model: string;
  prompt: string;
  params: Record<string, string | number | boolean>;
  status: 'completed' | 'failed' | 'refunded';
  creditsCharged: number;
  creditsRefunded: number;
  errorMessage?: string;
  outputPreview?: string;
  outputMimeType?: string;
  outputFilename?: string;
  createdAt: string;
}

export interface GenerationHistoryItem {
  id: string;
  userId: string;
  generationId: string;
  toolId: string;
  toolName: string;
  title: string;
  contentType: 'text' | 'image' | 'audio' | 'video' | 'code';
  textContent?: string;
  mediaDataUrl?: string; // small outputs only or download route reference
  mediaMimeType?: string;
  downloadCount: number;
  lastDownloadedAt?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface ChatThread {
  id: string;
  userId: string;
  title: string;
  model: string;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  referrerEmail: string;
  referredUserId: string;
  referredEmail: string;
  rewardCredits: number;
  status: 'credited' | 'blocked';
  reason?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string | 'all';
  title: string;
  message: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  readBy: string[];
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  credits: number;
  maxUses: number;
  usedBy: string[];
  enabled: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface AdminSettings {
  siteName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  welcomeCredits: number;
  referralRewardCredits: number;
  maintenanceMode: boolean;
  announcementBanner: string;
  adminSetupComplete: boolean;
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface DatabaseSchema {
  users: User[];
  user_profiles: UserProfile[];
  sessions: Session[];
  password_resets: PasswordResetToken[];
  email_verifications: EmailVerifyToken[];
  wallets: Wallet[];
  credit_transactions: CreditTransaction[];
  plans: Plan[];
  subscriptions: Subscription[];
  payment_methods: PaymentMethod[];
  payments: Payment[];
  ai_tools: AiTool[];
  ai_generations: AiGeneration[];
  generation_history: GenerationHistoryItem[];
  chat_threads: ChatThread[];
  referrals: ReferralRecord[];
  notifications: NotificationItem[];
  support_tickets: SupportTicket[];
  coupons: Coupon[];
  admin_settings: AdminSettings;
  audit_logs: AuditLog[];
  claimed_signup_bonuses?: string[];
}
