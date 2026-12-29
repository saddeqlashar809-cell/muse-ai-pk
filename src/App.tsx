import { lazy, Suspense, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { PublicLayout } from './components/PublicLayout';
import { WorkspaceShell } from './components/WorkspaceShell';
import { Toasts } from './components/Toasts';
import { RequireAdmin, RequireUser } from './components/ProtectedGate';
import { HomePage } from './pages/HomePage';

const AdminLoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.AdminLoginPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ToolsCatalogPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.ToolsCatalogPage })));
const ChatToolPage = lazy(() => import('./pages/ChatToolPage').then((m) => ({ default: m.ChatToolPage })));

const CodingToolPage = lazy(() => import('./pages/TextToolsPages').then((m) => ({ default: m.CodingToolPage })));
const PdfToolPage = lazy(() => import('./pages/TextToolsPages').then((m) => ({ default: m.PdfToolPage })));
const TranslationToolPage = lazy(() => import('./pages/TextToolsPages').then((m) => ({ default: m.TranslationToolPage })));
const WritingToolPage = lazy(() => import('./pages/TextToolsPages').then((m) => ({ default: m.WritingToolPage })));

const ImageToolPage = lazy(() => import('./pages/MediaToolsPages').then((m) => ({ default: m.ImageToolPage })));
const MusicToolPage = lazy(() => import('./pages/MediaToolsPages').then((m) => ({ default: m.MusicToolPage })));
const PhotoEditorPage = lazy(() => import('./pages/MediaToolsPages').then((m) => ({ default: m.PhotoEditorPage })));
const VideoToolPage = lazy(() => import('./pages/MediaToolsPages').then((m) => ({ default: m.VideoToolPage })));
const VoiceToolPage = lazy(() => import('./pages/MediaToolsPages').then((m) => ({ default: m.VoiceToolPage })));

const CreationsPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.CreationsPage })));
const DownloadsPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.DownloadsPage })));
const NotificationsPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.NotificationsPage })));
const PaymentHistoryPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.PaymentHistoryPage })));
const PlansPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.PlansPage })));
const ReferralsPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.ReferralsPage })));
const WalletPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.WalletPage })));

const ContactPage = lazy(() => import('./pages/SupportPages').then((m) => ({ default: m.ContactPage })));
const HelpCenterPage = lazy(() => import('./pages/SupportPages').then((m) => ({ default: m.HelpCenterPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/SupportPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const ProfilePage = lazy(() => import('./pages/SupportPages').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('./pages/SupportPages').then((m) => ({ default: m.SettingsPage })));
const TermsPage = lazy(() => import('./pages/SupportPages').then((m) => ({ default: m.TermsPage })));

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));

function RouteFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center">
      <div className="h-6 w-6 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
    </div>
  );
}

function RouterView() {
  const { path, user } = useApp();

  useEffect(() => {
    const seoPages: Record<string, { title: string; description: string }> = {
      '/tools/image': {
        title: 'Free AI Image Generator Online | MUSE AI PK',
        description: 'Create stunning AI images online with MUSE AI PK. Turn your creative ideas into images using our AI image generator.',
      },
      '/tools/video': {
        title: 'Free AI Video Generator Online | MUSE AI PK',
        description: 'Create amazing AI videos online with MUSE AI PK. Transform your creative ideas into videos using AI video generation tools.',
      },
      '/tools/chat': {
        title: 'Free AI Chat Online | MUSE AI PK',
        description: 'Chat with AI online using MUSE AI PK. Get answers, explore ideas and enjoy an intelligent AI chat experience.',
      },
    };

    const seo = seoPages[path];

    if (seo) {
      document.title = seo.title;

      let meta = document.querySelector('meta[name="description"]');

      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }

      meta.setAttribute('content', seo.description);
    }
  }, [path]);
  
  // Public marketing, auth, legal & support routes
  const publicRoutes: Record<string, () => React.ReactElement> = {
    '/': () => (
      <PublicLayout>
        <HomePage />
      </PublicLayout>
    ),
    '/login': () => (
      <PublicLayout>
        <LoginPage />
      </PublicLayout>
    ),
    '/register': () => (
      <PublicLayout>
        <RegisterPage />
      </PublicLayout>
    ),
    '/forgot-password': () => (
      <PublicLayout>
        <ForgotPasswordPage />
      </PublicLayout>
    ),
    '/admin/login': () => (
      <PublicLayout>
        <AdminLoginPage />
      </PublicLayout>
    ),
    '/privacy': () => (
      <PublicLayout>
        <PrivacyPolicyPage />
      </PublicLayout>
    ),
    '/terms': () => (
      <PublicLayout>
        <TermsPage />
      </PublicLayout>
    ),
    '/help': () =>
      user ? (
        <WorkspaceShell>
          <HelpCenterPage />
        </WorkspaceShell>
      ) : (
        <PublicLayout>
          <HelpCenterPage />
        </PublicLayout>
      ),
    '/contact': () =>
      user ? (
        <WorkspaceShell>
          <ContactPage />
        </WorkspaceShell>
      ) : (
        <PublicLayout>
          <ContactPage />
        </PublicLayout>
      ),
    '/plans': () =>
      user ? (
        <WorkspaceShell>
          <PlansPage />
        </WorkspaceShell>
      ) : (
        <PublicLayout>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
            <PlansPage />
          </div>
        </PublicLayout>
      ),
    '/tools': () =>
      user ? (
        <WorkspaceShell>
          <ToolsCatalogPage />
        </WorkspaceShell>
      ) : (
        <PublicLayout>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
            <ToolsCatalogPage />
          </div>
        </PublicLayout>
      ),
  };

  if (publicRoutes[path]) {
    return publicRoutes[path]();
  }

  // Admin route
  if (path === '/admin') {
    return (
      <WorkspaceShell>
        <RequireAdmin>
          <AdminDashboardPage />
        </RequireAdmin>
      </WorkspaceShell>
    );
  }

  // Authenticated workspace routes
  const workspacePages: Record<string, React.ReactElement> = {
    '/dashboard': <DashboardPage />,
    '/tools/chat': <ChatToolPage />,
    '/tools/image': <ImageToolPage />,
    '/tools/video': <VideoToolPage />,
    '/tools/voice': <VoiceToolPage />,
    '/tools/music': <MusicToolPage />,
    '/tools/photo-editor': <PhotoEditorPage />,
    '/tools/writing': <WritingToolPage />,
    '/tools/coding': <CodingToolPage />,
    '/tools/pdf': <PdfToolPage />,
    '/tools/translation': <TranslationToolPage />,
    '/creations': <CreationsPage />,
    '/downloads': <DownloadsPage />,
    '/wallet': <WalletPage />,
    '/payments': <PaymentHistoryPage />,
    '/referrals': <ReferralsPage />,
    '/notifications': <NotificationsPage />,
    '/profile': <ProfilePage />,
    '/settings': <SettingsPage />,
  };

  const page = workspacePages[path];
  if (page) {
    return (
      <WorkspaceShell>
        <RequireUser>{page}</RequireUser>
      </WorkspaceShell>
    );
  }

  // Fallback to Home
  return (
    <PublicLayout>
      <HomePage />
    </PublicLayout>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Suspense fallback={<RouteFallback />}>
        <RouterView />
      </Suspense>
      <Toasts />
    </AppProvider>
  );
}
