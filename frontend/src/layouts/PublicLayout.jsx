import { Link } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'

export function PublicLayout({ children }) {
  const { isAuthenticated, user } = useAuth()

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-slate-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link to="/" className="shrink-0 focus:outline-none focus:ring-2 focus:ring-navy-500 focus:ring-offset-2 rounded-lg">
            <BrandLogo size="sm" />
          </Link>

          <nav aria-label="Primary navigation" className="flex items-center gap-1.5 sm:gap-3">
            {isAuthenticated && user ? (
              <Link to={getDashboardPath(user.role)} className="btn-primary px-3 py-2 text-xs sm:px-4 sm:text-sm">
                Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary px-3 py-2 text-xs sm:px-4 sm:text-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary px-3 py-2 text-xs sm:px-4 sm:text-sm">
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-slate-600 sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div className="space-y-1">
            <p>&copy; {new Date().getFullYear()} SlotSync — Smart QR Entry System</p>
          </div>
          <nav aria-label="Legal links" className="flex items-center gap-4">
            <Link
              to="/privacy"
              className="font-medium text-navy-700 underline-offset-2 hover:text-navy-900 hover:underline"
            >
              Privacy Policy
            </Link>
            <Link
              to="/terms"
              className="font-medium text-navy-700 underline-offset-2 hover:text-navy-900 hover:underline"
            >
              Terms &amp; Conditions
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
