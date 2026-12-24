import { ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { PublicLayout } from '../layouts/PublicLayout'

export function UnauthorizedPage() {
  usePageMeta({
    title: 'Access Denied',
    description: 'You do not have permission to access this SlotSync page.',
    noIndex: true,
  })
  const { isAuthenticated, user } = useAuth()

  return (
    <PublicLayout>
      <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="card p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-navy-900">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            You do not have permission to view this page with your current account role.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to={isAuthenticated && user ? getDashboardPath(user.role) : '/login'}
              className="btn-primary"
            >
              {isAuthenticated ? 'Back to My Dashboard' : 'Sign In'}
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
