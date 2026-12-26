import { useEffect, useState } from 'react'
import { GraduationCap, Loader2, LogOut, ScanLine, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Alert } from '../components/Alert'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { PublicLayout } from '../layouts/PublicLayout'
import { extractApiError } from '../services/api'

const ROLE_CONFIG = {
  student: {
    title: 'Student Sign In',
    subtitle: 'Sign in with your ID and password',
    metaTitle: 'Student Sign In',
    metaDescription: 'Sign in to your SlotSync student account to view your time slot and QR pass.',
    identifierLabel: 'ID',
    identifierPlaceholder: 'e.g. 25B21A45C2',
    buttonLabel: 'Sign In',
    icon: GraduationCap,
    footerNote: null,
    noIndex: false,
  },
  scanner: {
    title: 'Scanner Sign In',
    subtitle: 'Sign in with your gate scanner credentials',
    metaTitle: 'Scanner Sign In',
    metaDescription: 'SlotSync gate scanner sign-in portal.',
    identifierLabel: 'Username',
    identifierPlaceholder: 'Enter your username',
    buttonLabel: 'Sign In to Scanner',
    icon: ScanLine,
    footerNote: 'Scanner accounts are provisioned by administrators only.',
    noIndex: true,
  },
  admin: {
    title: 'Admin Sign In',
    subtitle: 'Sign in with your administrator credentials',
    metaTitle: 'Admin Sign In',
    metaDescription: 'SlotSync administrator sign-in portal.',
    identifierLabel: 'Username',
    identifierPlaceholder: 'Enter your username',
    buttonLabel: 'Sign In to Admin',
    icon: ShieldCheck,
    footerNote: 'Admin accounts are restricted to authorized personnel only.',
    noIndex: true,
  },
}

export function LoginPage({ role = 'student' }) {
  const cfg = ROLE_CONFIG[role] || ROLE_CONFIG.student
  const RoleIcon = cfg.icon

  usePageMeta({
    title: cfg.metaTitle,
    description: cfg.metaDescription,
    noIndex: cfg.noIndex,
  })

  const {
    isAuthenticated,
    isLoading,
    user,
    student,
    loginStudent,
    loginStaff,
    logout,
    sessionExpired,
    clearSessionExpired,
  } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    setIdentifier('')
    setPassword('')
    setError('')
  }, [role])

  // If already signed in as this exact role, go straight to that role's dashboard.
  if (!isLoading && isAuthenticated && user && user.role === role) {
    return <Navigate to={getDashboardPath(user.role)} replace />
  }

  const showExpiredBanner = sessionExpired || searchParams.get('expired') === 'true'
  const signedInAsOtherRole = !isLoading && isAuthenticated && user && user.role !== role
  const currentRoleLabel = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
    : ''
  const currentDisplayName = student?.full_name || user?.username || ''

  const handleSignOutAndSwitch = () => {
    logout()
    setIdentifier('')
    setPassword('')
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    clearSessionExpired()

    const trimmedId = identifier.trim()
    if (!trimmedId || !password) {
      setError(
        role === 'student'
          ? 'Please enter your ID and password.'
          : 'Please enter your username and password.'
      )
      return
    }

    setIsSubmitting(true)
    try {
      if (role === 'student') {
        const data = await loginStudent(trimmedId, password)
        navigate(getDashboardPath(data.user.role), { replace: true })
      } else {
        const data = await loginStaff(trimmedId, password, role)
        navigate(getDashboardPath(data.user.role), { replace: true })
      }
    } catch (err) {
      if (err?.isRoleMismatch) {
        setError(err.message)
      } else {
        setError(extractApiError(err, 'Invalid credentials. Please try again.'))
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md flex-col justify-center px-4 py-12">
        <div className="card p-6 sm:p-8">
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
              <RoleIcon className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-navy-900">{cfg.title}</h1>
            <p className="mt-1.5 text-sm text-slate-600">{cfg.subtitle}</p>
          </div>

          {signedInAsOtherRole ? (
            <div className="mt-6 space-y-4">
              <Alert
                type="info"
                message={`Signed in as ${currentRoleLabel}${
                  currentDisplayName ? ` (${currentDisplayName})` : ''
                } — sign out to switch accounts.`}
              />
              <div className="flex flex-col gap-2.5">
                <Link to={getDashboardPath(user.role)} className="btn-primary w-full">
                  Go to My Dashboard
                </Link>
                <button
                  type="button"
                  onClick={handleSignOutAndSwitch}
                  className="btn-secondary w-full"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out &amp; Switch Account
                </button>
              </div>
            </div>
          ) : (
            <>
              {showExpiredBanner && (
                <Alert
                  type="warning"
                  className="mt-5"
                  message="Your session has expired or you are unauthorized. Please sign in again."
                  onClose={clearSessionExpired}
                />
              )}

              {error && (
                <Alert type="error" className="mt-4" message={error} onClose={() => setError('')} />
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="login-identifier"
                    className="mb-1.5 block text-sm font-medium text-navy-800"
                  >
                    {cfg.identifierLabel}
                  </label>
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={cfg.identifierPlaceholder}
                    className="input-field"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-sm font-medium text-navy-800"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field"
                    required
                  />
                </div>

                <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-2.5">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    cfg.buttonLabel
                  )}
                </button>
              </form>

              {role === 'student' ? (
                <p className="mt-6 text-center text-sm text-slate-600">
                  New student?{' '}
                  <Link
                    to="/register"
                    className="font-semibold text-accent-600 hover:text-accent-700"
                  >
                    Create an account
                  </Link>
                </p>
              ) : (
                <p className="mt-6 text-center text-xs text-slate-500">{cfg.footerNote}</p>
              )}
            </>
          )}
        </div>
      </div>
    </PublicLayout>
  )
}
