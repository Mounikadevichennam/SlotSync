import { PublicLayout } from '../layouts/PublicLayout'
import { usePageMeta } from '../hooks/usePageMeta'

export function TermsPage() {
  usePageMeta({
    title: 'Terms & Conditions',
    description: 'Terms of use for students, scanners, and administrators using SlotSync.',
  })

  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="card p-6 sm:p-10">
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Terms &amp; Conditions</h1>
          <p className="mt-2 text-xs text-slate-500">Last updated: December 24, 2026</p>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-semibold text-navy-900">1. Eligibility & Accounts</h2>
              <p className="mt-2">
                Public registration is limited strictly to eligible college students using their
                valid roll number and email address. Scanner and Admin accounts are issued solely
                by authorized college administrators.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">2. Fixed Mess Entry Slots</h2>
              <p className="mt-2">
                Entry eligibility is validated against backend server time in the{' '}
                <strong>Asia/Kolkata</strong> timezone:
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>
                  <strong>Slot 1:</strong> 12:00 PM (inclusive) – 12:30 PM (exclusive)
                </li>
                <li>
                  <strong>Slot 2:</strong> 12:30 PM (inclusive) – 1:00 PM (exclusive)
                </li>
                <li>
                  <strong>Slot 3:</strong> 1:00 PM (inclusive) – 1:30 PM (exclusive)
                </li>
              </ul>
              <p className="mt-2">
                Students cannot alter their roll number or selected time slot after registration.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">3. QR Pass Conduct</h2>
              <p className="mt-2">
                Each QR pass is issued to a single student for personal use and allows at most one
                successful check-in per calendar day (IST). Sharing, duplicating, or attempting to
                bypass slot validation is prohibited and logged in the audit trail.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">4. Administration & Enforcement</h2>
              <p className="mt-2">
                Administrators may revoke QR passes, update academic year assignments, or
                deactivate accounts in the event of misuse, graduation, or policy violations.
              </p>
            </section>
          </div>
        </div>
      </article>
    </PublicLayout>
  )
}
