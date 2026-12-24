import { PublicLayout } from '../layouts/PublicLayout'
import { usePageMeta } from '../hooks/usePageMeta'

export function PrivacyPolicyPage() {
  usePageMeta({
    title: 'Privacy Policy',
    description: 'How SlotSync collects, stores, and protects student mess entry data.',
  })

  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="card p-6 sm:p-10">
          <h1 className="text-2xl font-bold text-navy-900 sm:text-3xl">Privacy Policy</h1>
          <p className="mt-2 text-xs text-slate-500">Last updated: December 24, 2026</p>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
            <section>
              <h2 className="text-base font-semibold text-navy-900">1. Information We Collect</h2>
              <p className="mt-2">
                SlotSync collects only the information required to operate college mess entry
                verification: student full name, roll number, email address, academic year,
                optional profile photo, bcrypt-hashed password, random QR pass token, and entry
                scan logs (timestamp, scanner ID, scan status, and rejection reason).
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">2. QR Code Privacy</h2>
              <p className="mt-2">
                Individual QR passes encode only a cryptographically random opaque token. No student
                name, roll number, email address, or other personal information is stored inside
                the QR image itself.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">3. Camera Usage</h2>
              <p className="mt-2">
                Browser camera access is requested solely for authenticated Scanner accounts on
                the Scanner Dashboard to decode QR tokens in real time. SlotSync does not record,
                store, or perform facial recognition on camera frames.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">4. How Information Is Used</h2>
              <p className="mt-2">
                Data is used exclusively to assign daily mess entry slots, verify QR passes,
                prevent duplicate check-ins, and maintain institutional audit logs. Student
                records are restricted by role-based access control and are never sold or shared
                with third parties for marketing.
              </p>
            </section>

            <section>
              <h2 className="text-base font-semibold text-navy-900">5. Security & Retention</h2>
              <p className="mt-2">
                Passwords are stored strictly as salted bcrypt hashes. API traffic is protected by
                short-lived JWT authentication and HTTPS in production. For data correction or
                account deactivation requests, contact your college mess administrator.
              </p>
            </section>
          </div>
        </div>
      </article>
    </PublicLayout>
  )
}
