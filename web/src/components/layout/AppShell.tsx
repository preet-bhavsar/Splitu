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

  const displayName =
    profile?.name || authUser?.displayName || authUser?.email?.split('@')[0] || 'Account';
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
                'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-150',
                isActive
                  ? 'bg-[#FF7A00]/15 text-[#FF9933] ring-1 ring-inset ring-[#FF7A00]/25'
                  : 'text-[#A1A1AA] hover:bg-[#222225] hover:text-white',
              )
            }
          >
            <span className="flex items-center gap-3">
              <Icon size={18} />
              {label}
            </span>
            {to === '/notifications' && unreadCount > 0 ? (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F04438] px-1.5 text-[11px] font-bold text-white">
                {unreadCount}
              </span>
            ) : null}
          </NavLink>
        ))}
      </div>

      <div className="my-4 border-t border-[#303034]" />

      <div className="space-y-1">
        {SECONDARY_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-150',
                isActive
                  ? 'bg-[#FF7A00]/15 text-[#FF9933] ring-1 ring-inset ring-[#FF7A00]/25'
                  : 'text-[#A1A1AA] hover:bg-[#222225] hover:text-white',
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
    <div className="min-h-screen overflow-x-hidden bg-[#0B0B0D] text-white">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[#303034] bg-[#111113] px-4 py-5 lg:flex">
        <Link to="/dashboard" className="mb-6 px-2">
          <BrandLogo showTagline />
        </Link>

        <Button
          onClick={() => navigate('/expenses/new')}
          className="mb-5 w-full justify-center"
          size="md"
        >
          <Plus size={18} strokeWidth={2.5} />
          Add Expense
        </Button>

        <nav className="flex-1 overflow-y-auto scrollbar-thin">{renderLinks()}</nav>

        <div className="mt-4 border-t border-[#303034] pt-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link to="/profile" className="flex min-w-0 items-center gap-2.5 group">
              <Avatar
                name={displayName}
                color={profile?.avatarColor}
                photoURL={profile?.photoURL ?? authUser?.photoURL}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white transition-colors group-hover:text-[#FF7A00]">
                  {displayName}
                </p>
                <p className="truncate text-xs text-[#A1A1AA]">{displayEmail}</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Log out"
              aria-label="Log out"
              className="rounded-lg p-2 text-[#A1A1AA] transition-colors hover:bg-[#F04438]/15 hover:text-[#F04438]"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#303034] bg-[#0B0B0D]/90 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-2 text-[#A1A1AA] hover:bg-[#222225] hover:text-white"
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
            className="relative rounded-lg p-2 text-[#A1A1AA] hover:bg-[#222225] hover:text-white"
            aria-label="Notifications"
          >
            <Bell size={20} />
            {unreadCount > 0 ? (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F04438]" />
            ) : null}
          </Link>
          <Button size="sm" onClick={() => navigate('/expenses/new')}>
            <Plus size={15} strokeWidth={2.5} />
            Add
          </Button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-[2px]" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-[#303034] bg-[#111113] p-4 shadow-elevated">
            <div className="mb-5 flex items-center justify-between px-1">
              <BrandLogo size="sm" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#222225] hover:text-white"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(() => setMobileMenuOpen(false))}</div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#303034] bg-[#171719] px-3 py-2.5 text-sm font-semibold text-[#F04438] hover:bg-[#F04438]/15"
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
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-[#303034] bg-[#0B0B0D]/95 py-2 backdrop-blur lg:hidden">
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
                'flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-semibold transition-colors',
                isActive ? 'text-[#FF7A00]' : 'text-[#A1A1AA] hover:text-white',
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
