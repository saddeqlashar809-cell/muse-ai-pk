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

export interface WalletSummary {
  balance: number;
  reserved: number;
  totalPurchased: number;
  totalSpent: number;
  totalRefunded: number;
}

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  planName: string;
  pricePkr: number;
  creditsAllocated: number;
  status: 'active' | 'expired' | 'pending' | 'cancelled';
  startsAt: string;
  expiresAt: string;
  paymentId: string;
  createdAt: string;
}

export interface CurrentUser {
  id: string;
  email: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  emailVerified: boolean;
  referralCode: string;
  referredBy: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  profile: UserProfile | null;
  wallet: WalletSummary;
  activeSubscription: Subscription | null;
}

export interface Plan {
  id: string;
  name: string;
  slug: string;
  pricePkr: number;
  durationDays: number;
  credits: number;
  creditsConfirmed: boolean;
  creditsNote?: string;
  features: string[];
  recommended?: boolean;
  enabled: boolean;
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
  providerConfigured?: boolean;
  route: string;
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
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface CreditTransaction {
  id: string;
  userId: string;
  type: string;
  amount: number;
  balanceAfter: number;
  toolId?: string;
  description: string;
  createdAt: string;
}

export interface CreationItem {
  id: string;
  userId: string;
  generationId: string;
  toolId: string;
  toolName: string;
  title: string;
  contentType: 'text' | 'image' | 'audio' | 'video' | 'code';
  textContent?: string;
  mediaDataUrl?: string;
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

export interface PublicSettings {
  siteName: string;
  tagline: string;
  supportEmail: string;
  supportPhone: string;
  welcomeCredits: number;
  referralRewardCredits: number;
  maintenanceMode: boolean;
  announcementBanner: string;
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'error';
  text: string;
}
