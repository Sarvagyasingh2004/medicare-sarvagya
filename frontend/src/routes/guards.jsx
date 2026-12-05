// Route guards: decide who may open which page.
//
// IMPORTANT: these only improve the experience (no flashing pages you can't
// use). Real security is on the backend - every API call checks the JWT and
// the role, so hiding a page here is never the only protection.
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME } from '../config/roles';
import { PageLoader, Button } from '../components/ui';

/** Logged-in users only. Optional `roles` restricts to some roles. */
export function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Checking your session..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Forbidden home={ROLE_HOME[user.role]} />;
  return <Outlet />;
}

/** Login / register: if already logged in, go to your dashboard. */
export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  return <Outlet />;
}

/** "/" -> the right dashboard for your role (or login). */
export function RoleRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  return <Navigate to={user ? ROLE_HOME[user.role] : '/login'} replace />;
}

function Forbidden({ home }) {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 rounded-full bg-amber-50 p-4">
        <ShieldAlert className="size-8 text-amber-600" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold text-slate-900">You don't have access to this page</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        This section belongs to a different role. Head back to your own dashboard.
      </p>
      <Button className="mt-6" onClick={() => navigate(home)}>Go to my dashboard</Button>
    </div>
  );
}
