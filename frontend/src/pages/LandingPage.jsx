import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  QrCode,
  ScanLine,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { PublicLayout } from '../layouts/PublicLayout'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'

const STEPS = [
  {
    number: '1',
    title: 'Register',
    description: 'Sign up with your details and upload your photo.',
    icon: UserPlus,
  },
  {
    number: '2',
    title: 'Get Your QR Pass',
    description: 'Receive your unique QR code instantly on your dashboard.',
    icon: QrCode,
  },
  {
    number: '3',
    title: 'Quick Entry',
    description: 'Show your QR at the entry point to verify and enter.',
    icon: ScanLine,
  },
]

const ROLES = [
  {
    title: 'Student',
    icon: GraduationCap,
    description:
      'Register with your roll number, get your unique QR pass, and check your entry status anytime.',
    highlights: ['Instant unique QR pass', 'Easy profile management', 'View your entry history'],
  },
  {
    title: 'Scanner',
    icon: ScanLine,
    description:
      'Scan QR passes at the entry point to quickly verify access and keep the line moving.',
    highlights: ['Fast QR verification', 'Recent scan history', 'Clear valid & invalid alerts'],
  },
  {
    title: 'Admin',
    icon: ShieldCheck,
    description:
      'Manage student and scanner accounts, monitor entry counts, and review scan logs.',
    highlights: ['Manage user accounts', 'Real-time entry overview', 'Complete scan logs'],
  },
]

export function LandingPage() {
  usePageMeta({
    title: 'Smart QR Entry & Pass System',
    description:
      'Register once, get your personal QR pass, and enjoy quick, hassle-free entry with SlotSync.',
  })
  const { isAuthenticated, user } = useAuth()
  const ctaTarget = isAuthenticated ? getDashboardPath(user.role) : '/login'

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(16,185,129,0.16),_transparent_45%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-accent-500/30 bg-accent-500/10 px-3.5 py-1 text-xs font-semibold text-accent-200">
                <QrCode className="h-3.5 w-3.5" />
                Smart QR Entry &amp; Pass System
              </div>

              <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
                Slot<span className="text-accent-500">Sync</span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Register once, get your personal QR pass, and enjoy quick, hassle-free entry.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to={ctaTarget} className="btn-accent px-6 py-3 text-base">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {!isAuthenticated && (
                  <Link
                    to="/register"
                    className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-600 bg-navy-800/60 px-6 py-3 text-base font-semibold text-white transition hover:bg-navy-800"
                  >
                    Student Registration
                  </Link>
                )}
              </div>
            </div>

            {/* How It Works Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-navy-700 bg-navy-800/80 p-6 shadow-xl">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                  <CheckCircle2 className="h-4 w-4 text-accent-500" />
                  How It Works
                </div>

                <div className="mt-5 space-y-3">
                  {STEPS.map((step) => {
                    const Icon = step.icon
                    return (
                      <div
                        key={step.number}
                        className="flex items-start gap-3.5 rounded-xl border border-navy-700 bg-navy-900/80 p-4"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-500/15 text-sm font-bold text-accent-200 ring-1 ring-inset ring-accent-500/30">
                          {step.number}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4 shrink-0 text-accent-500" />
                            <h2 className="text-sm font-semibold text-white">{step.title}</h2>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-300">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Roles Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
            How SlotSync Works for Everyone
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Simple, focused access for students, scanners, and admins.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {ROLES.map((role) => {
            const Icon = role.icon
            return (
              <div key={role.title} className="card flex flex-col p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-navy-900">{role.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{role.description}</p>
                <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                  {role.highlights.map((point) => (
                    <li key={point} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-600" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>
    </PublicLayout>
  )
}
