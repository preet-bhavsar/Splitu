import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Scale,
  Settings,
  User,
  Users,
  X,
} from 'lucide-react';
import { Avatar, BrandLogo, Button } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/groups', label: 'Groups', icon: Users },
  { to: '/balances', label: 'Balances', icon: Scale },
  { to: '/settle', label: 'Settle Up', icon: ArrowLeftRight },
  { to: '/history', label: 'History', icon: History },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
];

const SECONDARY_ITEMS = [
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user: authUser, logout } = useAuth();
  const currentUserId = useAppStore((s) => s.currentUserId);
  const profile = useAppStore((s) => s.users.find((u) => u.id === currentUserId));
  const unreadCount = useAppStore((s) => s.notifications.filter((n) => !n.readAt).length);

  const displayName = profile?.name || authUser?.displayName || authUser?.email?.split('@')[0] || 'Account';
  const displayEmail = profile?.email || authUser?.email || '';

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderLinks = (onNavigate?: () => void) => (
    <>
      <div className="space-y-1">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )
            }
          >
            <span className="flex items-center gap-3">
              <Icon size={18} />
              {label}
            </span>
            {to === '/notifications' && unreadCount > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
                {unreadCount}
              </span>
            ) : null}
          </NavLink>
        ))}
      </div>

      <div className="my-4 border-t border-slate-200/80" />

      <div className="space-y-1">
        {SECONDARY_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
              )
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </div>
    </>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white px-4 py-5 lg:flex">
        <Link to="/dashboard" className="mb-6 px-2">
          <BrandLogo showTagline />
        </Link>

        <Button
          onClick={() => navigate('/expenses/new')}
          className="mb-5 w-full justify-center"
          size="md"
        >
          <Plus size={18} />
          Add Expense
        </Button>

        <nav className="flex-1 overflow-y-auto scrollbar-thin">{renderLinks()}</nav>

        <div className="mt-4 border-t border-slate-200/80 pt-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link to="/profile" className="flex min-w-0 items-center gap-2.5">
              <Avatar
                name={displayName}
                color={profile?.avatarColor}
                photoURL={profile?.photoURL ?? authUser?.photoURL}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{displayName}</p>
                <p className="truncate text-xs text-slate-500">{displayEmail}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Log out"
              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <Link to="/dashboard">
            <BrandLogo size="sm" />
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/notifications"
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 ? (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-600" />
            ) : null}
          </Link>
          <Button size="sm" onClick={() => navigate('/expenses/new')}>
            <Plus size={15} />
            Add
          </Button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white p-4 shadow-elevated">
            <div className="mb-5 flex items-center justify-between px-1">
              <BrandLogo size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(() => setMobileMenuOpen(false))}</div>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
            >
              <LogOut size={16} />
              Log out
            </button>
          </div>
        </div>
      ) : null}

      {/* Main Content */}
      <main className="min-h-screen pb-24 lg:pb-10 lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200/80 bg-white/95 py-2 backdrop-blur lg:hidden">
        {[
          { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
          { to: '/groups', label: 'Groups', icon: Users },
          { to: '/balances', label: 'Balances', icon: Scale },
          { to: '/settle', label: 'Settle', icon: ArrowLeftRight },
          { to: '/analytics', label: 'Stats', icon: BarChart3 },
        ].map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-semibold',
                isActive ? 'text-emerald-600' : 'text-slate-500',
              )
            }
          >
            <Icon size={19} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
