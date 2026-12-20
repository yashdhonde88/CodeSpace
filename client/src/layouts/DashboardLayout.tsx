import type * as React from 'react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Clock,
  FolderCode,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { useAuthStore } from '@/store/useAuthStore';
import { toast } from '@/store/useToastStore';
import { cn } from '@/utils/cn';

interface DashboardLayoutProps {
  activeSection?: 'dashboard' | 'owned' | 'shared' | 'recent' | 'templates' | 'settings';
  onCreateProject?: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'owned', label: 'My Projects', icon: FolderCode, path: '/dashboard?tab=owned' },
  { id: 'shared', label: 'Shared With Me', icon: Users, path: '/dashboard?tab=shared' },
  { id: 'recent', label: 'Recent', icon: Clock, path: '/dashboard?tab=recent' },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate, path: '/dashboard?tab=templates' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
] as const;

export function DashboardLayout({
  activeSection,
  onCreateProject,
  children,
}: DashboardLayoutProps) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentSection =
    activeSection ||
    (location.pathname === '/settings' ? 'settings' : 'dashboard');

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out');
    navigate('/login');
  };

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 border-r border-border bg-surface flex flex-col transition-transform duration-200 lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-5">
          <Logo to="/dashboard" />
          <button
            type="button"
            className="lg:hidden rounded-md p-1 text-muted-foreground hover:text-foreground"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4">
          {onCreateProject ? (
            <Button className="w-full justify-center" onClick={onCreateProject}>
              <Plus className="h-4 w-4" />
              Create New Project
            </Button>
          ) : (
            <Link to="/dashboard?create=1">
              <Button className="w-full justify-center">
                <Plus className="h-4 w-4" />
                Create New Project
              </Button>
            </Link>
          )}
        </div>

        <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Dashboard navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = currentSection === item.id;
            return (
              <Link
                key={item.id}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-primary/15 text-foreground border border-primary/30'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground'
                )}
              >
                <Icon className={cn('h-4 w-4', isActive ? 'text-primary' : '')} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-lg bg-card px-3 py-2.5 border border-border/70">
            {user?.avatar && user.avatar.startsWith('http') ? (
              <img
                src={user.avatar}
                alt={user.name}
                className="h-8 w-8 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/20 border border-primary/40 text-xs font-semibold text-indigo-300">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {user?.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              aria-label="Log out"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-surface hover:text-red-400 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden rounded-lg p-2 text-muted-foreground hover:bg-card hover:text-foreground"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-muted-foreground hidden sm:inline">
              CodeSpace Cloud Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link to="/settings">
              <Button variant="ghost" size="sm">
                <Settings className="h-4 w-4" />
                <span className="hidden sm:inline">Preferences</span>
              </Button>
            </Link>
            {onCreateProject && (
              <Button size="sm" onClick={onCreateProject} className="sm:hidden">
                <Plus className="h-4 w-4" />
                New
              </Button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
