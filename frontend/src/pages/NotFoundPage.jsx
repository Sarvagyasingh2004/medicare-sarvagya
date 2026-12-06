import { useEffect } from 'react';
import { Link } from 'react-router';
import { Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME } from '../config/roles';

export default function NotFoundPage() {
  useEffect(() => { document.title = 'Page not found · MediCare'; }, []);
  const { user } = useAuth();
  const home = user ? ROLE_HOME[user.role] : '/login';
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <div className="mb-5 rounded-full bg-brand-50 p-4">
        <Compass className="size-9 text-brand-700" aria-hidden />
      </div>
      <p className="text-sm font-semibold text-brand-700">404</p>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">We couldn't find that page</h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The link may be broken or the page may have moved.
      </p>
      <Link
        to={home}
        className="mt-6 inline-flex h-10 items-center rounded-lg bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
      >
        {user ? 'Back to my dashboard' : 'Go to login'}
      </Link>
    </div>
  );
}
