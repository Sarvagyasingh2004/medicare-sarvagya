// The frame around every logged-in page:
//   desktop (lg+): sidebar on the left
//   phone/tablet : top bar + bottom navigation (like a mobile app)
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { LogOut, Menu, X, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { NAV_ITEMS, ROLE_LABEL } from '../../config/roles';
import { Avatar, Badge, PageLoader } from '../ui';
import Logo from './Logo';

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const items = NAV_ITEMS[user.role] ?? [];
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location.pathname]); // close the menu after navigating

  const handleLogout = async () => {
    await logout();
    toast.success('Logged out');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="px-5 py-5">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icon className="size-[18px]" aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-slate-100 p-3">
          <NavLink
            to="/profile"
            title="My profile & password"
            className={({ isActive }) => `flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50 ${isActive ? 'bg-brand-50' : ''}`}
          >
            <Avatar name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <UserCog className="size-4 text-slate-500" aria-hidden />
          </NavLink>
          <button
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="size-[18px]" aria-hidden /> Log out
          </button>
        </div>
      </aside>

      {/* ---------- Top bar (mobile) ---------- */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur lg:hidden">
        <Logo />
        <div className="flex items-center gap-2">
          <Badge tone="teal">{ROLE_LABEL[user.role]}</Badge>
          <button onClick={() => setMenuOpen((o) => !o)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="Menu" aria-expanded={menuOpen}>
            {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </header>

      {/* ---------- Mobile "More" menu: every page + logout ---------- */}
      {menuOpen && (
        <div className="no-print fixed inset-x-0 top-14 z-20 border-b border-slate-200 bg-white px-3 pb-3 shadow-lg lg:hidden">
          <NavLink to="/profile" className="flex items-center gap-3 border-b border-slate-100 px-2 py-3">
            <Avatar name={user.name} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
            <span className="flex items-center gap-1 text-xs font-medium text-brand-700"><UserCog className="size-4" aria-hidden /> Profile</span>
          </NavLink>
          <nav className="mt-2 grid grid-cols-2 gap-1" aria-label="All pages">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600'}`}
              >
                <Icon className="size-4" aria-hidden /> {label}
              </NavLink>
            ))}
          </nav>
          <button onClick={handleLogout} className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50">
            <LogOut className="size-4" /> Log out
          </button>
        </div>
      )}

      {/* ---------- Page content ---------- */}
      <main className="min-w-0 lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          {/* While a lazy page's code downloads, keep the layout and show a spinner */}
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* ---------- Bottom navigation (mobile) ---------- */}
      <nav
        className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white lg:hidden"
        aria-label="Main mobile"
      >
        <div className="mx-auto flex max-w-md justify-around">
          {items.filter((i) => i.mobile).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                  isActive ? 'text-brand-700' : 'text-slate-500'
                }`
              }
            >
              <Icon className="size-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
