import { useEffect, useState } from 'react'
import { Loader2, Upload, UserCircle2 } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Alert } from '../components/Alert'
import { getDashboardPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { PublicLayout } from '../layouts/PublicLayout'
import { extractApiError, normalizeRollNumber, TIME_SLOTS } from '../services/api'

const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_PHOTO_SIZE = 5 * 1024 * 1024

export function RegisterPage() {
  usePageMeta({
    title: 'Student Registration',
    description: 'Register for SlotSync to select your time slot and receive your unique QR pass.',
  })
  const { isAuthenticated, user, registerStudent } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: '',
    roll_number: '',
    email: '',
    time_slot: 'slot_1',
    password: '',
    confirm_password: '',
  })
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(null)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    return () => {
      if (photoPreview) URL.revokeObjectURL(photoPreview)
    }
  }, [photoPreview])

  if (isAuthenticated && user) {
    return <Navigate to={getDashboardPath(user.role)} replace />
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      setError('Unsupported image format. Please choose a JPEG, PNG, or WEBP image.')
      return
    }
    if (file.size > MAX_PHOTO_SIZE) {
      setError('Profile photo must not exceed 5 MB.')
      return
    }

    setError('')
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (form.full_name.trim().length < 2) {
      setError('Full name must be at least 2 characters long.')
      return
    }
    const normalizedRoll = normalizeRollNumber(form.roll_number)
    if (normalizedRoll.length < 2) {
      setError('Roll number must be at least 2 characters long.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const result = await registerStudent(
        {
          full_name: form.full_name.trim(),
          roll_number: normalizedRoll,
          email: form.email.trim(),
          time_slot: form.time_slot,
          password: form.password,
        },
        photoFile
      )
      navigate('/student/dashboard', {
        replace: true,
        state: {
          welcomeMessage: 'Registration complete! Your time slot and QR pass have been issued.',
          photoWarning: result.photoWarning || null,
        },
      })
    } catch (err) {
      setError(extractApiError(err, 'Registration failed. Please check your details.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl px-4 py-10 sm:py-12">
        <div className="card p-6 sm:p-8">
          <div className="border-b border-slate-100 pb-5">
            <h1 className="text-2xl font-bold text-navy-900">Student Registration</h1>
            <p className="mt-1 text-sm text-slate-600">
              Create your SlotSync account, choose your time slot, and get your unique QR pass.
            </p>
          </div>

          {error && <Alert type="error" className="mt-5" message={error} onClose={() => setError('')} />}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {/* Photo Upload */}
            <div className="flex flex-col items-start gap-4 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 sm:flex-row sm:items-center">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Selected profile preview"
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-navy-200"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-navy-100 text-navy-500">
                  <UserCircle2 className="h-9 w-9" />
                </div>
              )}
              <div className="flex-1">
                <p className="text-sm font-medium text-navy-900">Profile Photo</p>
                <p className="text-xs text-slate-500">JPEG, PNG, or WEBP (max 5 MB)</p>
                <label className="btn-secondary mt-2 cursor-pointer px-3 py-1.5 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  {photoFile ? 'Change Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="full_name" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="full_name"
                  name="full_name"
                  type="text"
                  value={form.full_name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label htmlFor="roll_number" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Roll Number <span className="text-red-500">*</span>
                </label>
                <input
                  id="roll_number"
                  name="roll_number"
                  type="text"
                  value={form.roll_number}
                  onChange={handleChange}
                  placeholder="e.g. 25B21A45C2"
                  className="input-field uppercase"
                  required
                />
                <p className="mt-1 text-xs text-slate-500">
                  Each roll number can be registered only once.
                </p>
              </div>

              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  placeholder="student@college.edu"
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label htmlFor="time_slot" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Time Slot <span className="text-red-500">*</span>
                </label>
                <select
                  id="time_slot"
                  name="time_slot"
                  value={form.time_slot}
                  onChange={handleChange}
                  className="input-field"
                  required
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot.value} value={slot.value}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Password <span className="text-red-500">*</span>
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Minimum 8 characters"
                  className="input-field"
                  minLength={8}
                  required
                />
              </div>

              <div>
                <label htmlFor="confirm_password" className="mb-1.5 block text-sm font-medium text-navy-800">
                  Confirm Password <span className="text-red-500">*</span>
                </label>
                <input
                  id="confirm_password"
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  value={form.confirm_password}
                  onChange={handleChange}
                  placeholder="Re-enter password"
                  className="input-field"
                  minLength={8}
                  required
                />
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating your account...
                </>
              ) : (
                'Register & Generate QR Pass'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-accent-600 hover:text-accent-700">
              Sign in here
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  )
}
