import { useEffect, useState } from 'react'
import { LogOut, Menu, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { BrandLogo } from '../components/BrandLogo'
import { getLoginPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'

export function DashboardLayout({
  title,
  subtitle,
  roleLabel,
  navItems = [],
  activeKey,
  onSelectNav,
  headerActions,
  children,
}) {
  const { user, student, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    if (!sidebarOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sidebarOpen])

  const displayName = student?.full_name || user?.username || 'User'

  const handleLogout = () => {
    const nextPath = getLoginPath(user?.role)
    logout()
    navigate(nextPath, { replace: true })
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 pb-[env(safe-area-inset-bottom)] text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-navy-800 px-5">
        <BrandLogo dark size="sm" />
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-2 text-slate-300 hover:bg-navy-800 hover:text-white focus:outline-none focus:ring-2 focus:ring-accent-500 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-4">
        <div className="rounded-lg bg-navy-800/80 px-3 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-accent-500">
            {roleLabel}
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-white">{displayName}</p>
          {student?.roll_number && (
            <p className="truncate text-xs text-slate-300">{student.roll_number}</p>
          )}
        </div>
      </div>

      <nav aria-label={`${roleLabel} navigation`} className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeKey === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectNav?.(item.key)
                setSidebarOpen(false)
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-accent-500 ${
                active
                  ? 'bg-accent-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-navy-800 hover:text-white'
              }`}
            >
              {Icon && <Icon className="h-4 w-4 shrink-0" />}
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="border-t border-navy-800 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-red-500/15 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen overflow-x-clip bg-slate-50">
      <a
        href="#dashboard-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-navy-900 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {SidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 flex w-64 max-w-[82vw] flex-col shadow-xl">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-navy-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-navy-500 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-navy-900 sm:text-lg">{title}</h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">{headerActions}</div>
        </header>

        <main
          id="dashboard-main"
          className="mx-auto w-full max-w-7xl flex-1 p-3 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  )
}
