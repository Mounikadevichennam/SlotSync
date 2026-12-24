import { useState } from 'react'
import { GraduationCap, Loader2, ScanLine, ShieldCheck } from 'lucide-react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { Alert } from '../components/Alert'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { PublicLayout } from '../layouts/PublicLayout'
import { extractApiError } from '../services/api'

const ROLE_TABS = [
  { key: 'student', label: 'Student', icon: GraduationCap },
  { key: 'scanner', label: 'Scanner', icon: ScanLine },
  { key: 'admin', label: 'Admin', icon: ShieldCheck },
]

export function LoginPage() {
  usePageMeta({
    title: 'Sign In',
    description: 'Sign in to SlotSync as a Student, Scanner, or Admin.',
  })
  const { isAuthenticated, user, loginStudent, loginStaff, logout, sessionExpired, clearSessionExpired } =
    useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [selectedRole, setSelectedRole] = useState('student')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardPath(user.role)} replace />
  }

  const showExpiredBanner = sessionExpired || searchParams.get('expired') === 'true'

  const handleRoleChange = (role) => {
    setSelectedRole(role)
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
        selectedRole === 'student'
          ? 'Please enter your roll number and password.'
          : 'Please enter your username and password.'
      )
      return
    }

    setIsSubmitting(true)
    try {
      if (selectedRole === 'student') {
        const data = await loginStudent(trimmedId, password)
        navigate(getDashboardPath(data.user.role), { replace: true })
      } else {
        const data = await loginStaff(trimmedId, password)
        if (data.user.role !== selectedRole) {
          logout()
          setError(
            `This account has the '${data.user.role}' role. Please select the ${
              data.user.role.charAt(0).toUpperCase() + data.user.role.slice(1)
            } tab to sign in.`
          )
          return
        }
        navigate(getDashboardPath(data.user.role), { replace: true })
      }
    } catch (err) {
      setError(extractApiError(err, 'Invalid credentials. Please try again.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-md flex-col justify-center px-4 py-12">
        <div className="card p-6 sm:p-8">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-navy-900">Sign in to SlotSync</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Select your role and enter your credentials
            </p>
          </div>

          {showExpiredBanner && (
            <Alert
              type="warning"
              className="mt-5"
              message="Your session has expired or you are unauthorized. Please sign in again."
              onClose={clearSessionExpired}
            />
          )}

          {/* Role Selection */}
          <div className="mt-6 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon
              const active = selectedRole === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleRoleChange(tab.key)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-xs font-semibold transition-all sm:flex-row sm:gap-1.5 ${
                    active
                      ? 'bg-navy-800 text-white shadow-sm'
                      : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {tab.label}
                </button>
              )
            })}
          </div>

          {error && <Alert type="error" className="mt-4" message={error} onClose={() => setError('')} />}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="mb-1.5 block text-sm font-medium text-navy-800"
              >
                {selectedRole === 'student' ? 'Roll Number' : 'Username'}
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={selectedRole === 'student' ? 'e.g. CS26-001' : 'Enter your username'}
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
                `Sign In as ${selectedRole.charAt(0).toUpperCase() + selectedRole.slice(1)}`
              )}
            </button>
          </form>

          {selectedRole === 'student' ? (
            <p className="mt-6 text-center text-sm text-slate-600">
              New student?{' '}
              <Link to="/register" className="font-semibold text-accent-600 hover:text-accent-700">
                Create an account
              </Link>
            </p>
          ) : (
            <p className="mt-6 text-center text-xs text-slate-500">
              Scanner and Admin accounts are provisioned by administrators only.
            </p>
          )}
        </div>
      </div>
    </PublicLayout>
  )
}
