import { useState } from 'react';
import {
  Bookmark,
  FileSearch,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from './AuthContext.tsx';
import { RouteLink, useRouter } from './Router.tsx';

interface WorkspaceShellProps {
  title: string;
  breadcrumb: string;
  children: React.ReactNode;
}

export function WorkspaceShell({ title, breadcrumb, children }: WorkspaceShellProps) {
  const { profile, signOut } = useAuth();
  const { path, navigate } = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const userNav = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Analyze Job', to: '/submit', icon: FileSearch },
    { label: 'Job History', to: '/history', icon: History },
    { label: 'Saved Jobs', to: '/saved', icon: Bookmark },
    { label: 'Profile', to: '/profile', icon: User },
  ];

  const adminNav = [
    { label: 'Admin Dashboard', to: '/admin', icon: Shield },
    { label: 'Manage Users', to: '/admin/users', icon: Users },
    { label: 'Manage Jobs', to: '/admin/jobs', icon: FileSearch },
    { label: 'Detection Rules', to: '/admin/rules', icon: SlidersHorizontal },
  ];

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const renderLinks = (items: typeof userNav) => (
    <div className="space-y-1">
      {items.map((item) => {
        const active = path === item.to || (item.to === '/dashboard' && path.startsWith('/results/'));
        const Icon = item.icon;
        return (
          <RouteLink
            key={item.to}
            to={item.to}
            onClick={() => setMobileOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              active
                ? 'bg-[#8B5CF6]/18 text-white border border-[#8B5CF6]/35'
                : 'text-slate-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </RouteLink>
        );
      })}
    </div>
  );

  const sidebarContent = (
    <div className="flex flex-col h-full p-4">
      <div className="flex items-center justify-between px-2 py-2 mb-5">
        <RouteLink
          to="/"
          className="font-display text-base font-semibold text-[#F8FAFC] inline-flex items-center gap-2 whitespace-nowrap"
        >
          <ShieldCheck className="w-5 h-5 text-[#8B5CF6]" aria-hidden="true" />
          <span>Smart Job Detection</span>
        </RouteLink>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6">
        <div>
          <div className="px-3 mb-2 text-xs font-medium text-slate-500">Workspace</div>
          {renderLinks(userNav)}
        </div>

        {profile?.isAdmin && (
          <div className="pt-4 border-t border-white/8">
            <div className="px-3 mb-2 text-xs font-medium text-slate-500">Administration</div>
            {renderLinks(adminNav)}
          </div>
        )}
      </div>

      <div className="pt-4 border-t border-white/8 mt-4 space-y-3">
        <div className="px-2">
          <div className="text-sm font-medium text-[#F8FAFC] truncate">
            {profile?.fullName || 'Account'}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {profile?.email}
            {profile?.isAdmin ? ' · Admin' : ''}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex">
      <div className="aurora-canvas" aria-hidden="true">
        <div className="aurora-orb-one" />
        <div className="aurora-orb-two" />
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 border-r border-white/8 bg-[#0B1020]/75 backdrop-blur-xl">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0B1020]/95 border-r border-white/10 h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-20 h-16 border-b border-white/8 bg-[#0B1020]/70 backdrop-blur-xl px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/5"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-400 truncate">{breadcrumb}</div>
              <h1 className="text-base font-semibold text-[#F8FAFC] truncate">{title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <RouteLink
              to="/submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Analyze Job
            </RouteLink>
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
