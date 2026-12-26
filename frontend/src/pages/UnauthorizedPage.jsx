import { LogOut, ShieldAlert } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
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
  const { isAuthenticated, user, logout } = useAuth()
  const navigate = useNavigate()

  const handleSignOutAndSwitch = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <PublicLayout>
      <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="card w-full p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-navy-900">Access Denied</h1>
          <p className="mt-2 text-sm text-slate-600">
            You do not have permission to view this page with your current account role.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              to={isAuthenticated && user ? getDashboardPath(user.role) : '/login'}
              className="btn-primary w-full"
            >
              {isAuthenticated && user ? 'Back to My Dashboard' : 'Sign In'}
            </Link>
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleSignOutAndSwitch}
                className="btn-secondary w-full"
              >
                <LogOut className="h-4 w-4" />
                Sign Out &amp; Switch Account
              </button>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  )
}
