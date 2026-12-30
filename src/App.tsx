import { AuthProvider, useAuth } from './components/AuthContext.tsx';
import { RouterProvider, RouteLink, useRouter } from './components/Router.tsx';
import { PublicShell } from './components/PublicShell.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AuthPage } from './pages/AuthPages.tsx';
import { UserDashboardPage } from './pages/UserDashboardPage.tsx';
import { SubmitJobPage } from './pages/SubmitJobPage.tsx';
import { ResultPage } from './pages/ResultPage.tsx';
import { HistoryPage } from './pages/HistoryPage.tsx';
import { SavedJobsPage } from './pages/SavedJobsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { AdminUsersPage } from './pages/AdminUsersPage.tsx';
import { AdminJobsPage } from './pages/AdminJobsPage.tsx';
import { AdminRulesPage } from './pages/AdminRulesPage.tsx';

function LoadingScreen() {
  return (
    <PublicShell>
      <div className="max-w-md mx-auto px-5 py-28 text-center">
        <div className="glass-surface rounded-2xl p-8 text-sm text-slate-300">
          Verifying session…
        </div>
      </div>
    </PublicShell>
  );
}

function AccessDenied({ message }: { message: string }) {
  return (
    <PublicShell>
      <div className="max-w-md mx-auto px-5 py-24 text-center">
        <div className="glass-surface rounded-2xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#F8FAFC]">Access Restricted</h1>
          <p className="text-sm text-slate-300">{message}</p>
          <RouteLink
            to="/dashboard"
            className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#8B5CF6] text-white text-sm font-semibold"
          >
            Return to Dashboard
          </RouteLink>
        </div>
      </div>
    </PublicShell>
  );
}

function RequireAuth({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { profile, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!profile) return <AuthPage mode="login" />;
  if (adminOnly && !profile.isAdmin) {
    return (
      <AccessDenied message="Administrator privileges are required to view this management console." />
    );
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { path } = useRouter();

  if (path === '/' || path === '') return <LandingPage />;
  if (path === '/about') return <AboutPage />;
  if (path === '/login') return <AuthPage mode="login" />;
  if (path === '/register') return <AuthPage mode="register" />;

  if (path === '/dashboard') {
    return (
      <RequireAuth>
        <UserDashboardPage />
      </RequireAuth>
    );
  }
  if (path === '/submit') {
    return (
      <RequireAuth>
        <SubmitJobPage />
      </RequireAuth>
    );
  }
  if (path.startsWith('/results/')) {
    const id = path.slice('/results/'.length).split('/')[0];
    return (
      <RequireAuth>
        <ResultPage jobId={id} />
      </RequireAuth>
    );
  }
  if (path === '/history') {
    return (
      <RequireAuth>
        <HistoryPage />
      </RequireAuth>
    );
  }
  if (path === '/saved') {
    return (
      <RequireAuth>
        <SavedJobsPage />
      </RequireAuth>
    );
  }
  if (path === '/profile') {
    return (
      <RequireAuth>
        <ProfilePage />
      </RequireAuth>
    );
  }

  if (path === '/admin') {
    return (
      <RequireAuth adminOnly>
        <AdminDashboardPage />
      </RequireAuth>
    );
  }
  if (path === '/admin/users') {
    return (
      <RequireAuth adminOnly>
        <AdminUsersPage />
      </RequireAuth>
    );
  }
  if (path === '/admin/jobs') {
    return (
      <RequireAuth adminOnly>
        <AdminJobsPage />
      </RequireAuth>
    );
  }
  if (path === '/admin/rules') {
    return (
      <RequireAuth adminOnly>
        <AdminRulesPage />
      </RequireAuth>
    );
  }

  return <LandingPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider>
        <AppRoutes />
      </RouterProvider>
    </AuthProvider>
  );
}
