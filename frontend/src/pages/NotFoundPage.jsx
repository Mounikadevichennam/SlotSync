import { ArrowLeft, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { PublicLayout } from '../layouts/PublicLayout'

export function NotFoundPage() {
  const { isAuthenticated, user } = useAuth()
  usePageMeta({
    title: 'Page Not Found',
    description: 'The page you requested could not be found on SlotSync.',
    noIndex: true,
  })

  return (
    <PublicLayout>
      <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
        <div className="card w-full p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-700">
            <SearchX className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-accent-600">
            Error 404
          </p>
          <h1 className="mt-1 text-2xl font-bold text-navy-900">Page Not Found</h1>
          <p className="mt-2 text-sm text-slate-600">
            The page you are looking for does not exist or may have been moved.
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Link to="/" className="btn-primary min-h-[44px]">
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            {isAuthenticated && user && (
              <Link to={getDashboardPath(user.role)} className="btn-secondary min-h-[44px]">
                My Dashboard
              </Link>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
