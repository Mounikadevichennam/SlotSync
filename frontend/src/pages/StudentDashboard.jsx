import { useCallback, useEffect, useState } from 'react'
import {
  Clock,
  Download,
  History,
  LayoutDashboard,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  Upload,
  User,
  UserCircle2,
} from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { Alert } from '../components/Alert'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { SlotStatusBanner } from '../components/SlotStatusBanner'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { DashboardLayout } from '../layouts/DashboardLayout'
import {
  extractApiError,
  formatAcademicYear,
  formatIstTimestamp,
  resolveAssetUrl,
} from '../services/api'
import { entryService } from '../services/entryService'
import { qrService } from '../services/qrService'
import { slotService } from '../services/slotService'
import { studentService } from '../services/studentService'

const NAV_ITEMS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'qr', label: 'My QR Pass', icon: QrCode },
  { key: 'history', label: 'Entry History', icon: History },
  { key: 'profile', label: 'Edit Profile', icon: User },
]

export function StudentDashboard() {
  usePageMeta({
    title: 'Student Dashboard',
    description: 'View your assigned SlotSync mess slot, QR pass, and entry history.',
    noIndex: true,
  })
  const { setStudent } = useAuth()
  const location = useLocation()

  const [activeTab, setActiveTab] = useState('overview')
  const [profile, setProfile] = useState(null)
  const [qrPass, setQrPass] = useState(null)
  const [qrImageUrl, setQrImageUrl] = useState(null)
  const [qrBlob, setQrBlob] = useState(null)
  const [slotStatus, setSlotStatus] = useState(null)
  const [logs, setLogs] = useState([])

  const [loading, setLoading] = useState(true)
  const [refreshingSlots, setRefreshingSlots] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(location.state?.welcomeMessage || '')
  const [warning, setWarning] = useState(location.state?.photoWarning || '')

  const [editForm, setEditForm] = useState({ full_name: '', email: '' })
  const [savingProfile, setSavingProfile] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [studentData, slotData, logData] = await Promise.all([
        studentService.getMyProfile(),
        slotService.getStatus(),
        entryService.getMyLogs({ limit: 50 }),
      ])
      setProfile(studentData)
      setStudent(studentData)
      setEditForm({ full_name: studentData.full_name, email: studentData.email })
      setSlotStatus(slotData)
      setLogs(logData)

      try {
        const [passData, blob] = await Promise.all([
          qrService.getMyPass(),
          qrService.getMyPassImageBlob(),
        ])
        setQrPass(passData)
        setQrBlob(blob)
        setQrImageUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return URL.createObjectURL(blob)
        })
      } catch (qrErr) {
        if (qrErr.response?.status === 404) {
          setQrPass(null)
          setQrBlob(null)
          setQrImageUrl(null)
        } else {
          setError(extractApiError(qrErr, 'Unable to load your QR pass right now.'))
        }
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load student dashboard data.'))
    } finally {
      setLoading(false)
    }
  }, [setStudent])

  useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  useEffect(() => {
    return () => {
      if (qrImageUrl) URL.revokeObjectURL(qrImageUrl)
    }
  }, [qrImageUrl])

  const handleRefreshSlots = async () => {
    setRefreshingSlots(true)
    try {
      const data = await slotService.getStatus()
      setSlotStatus(data)
    } catch (err) {
      setError(extractApiError(err, 'Unable to refresh server time.'))
    } finally {
      setRefreshingSlots(false)
    }
  }

  const handleProfileSave = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')
    setSavingProfile(true)
    try {
      // Only permitted fields are sent; roll_number, academic_year, assigned_slot are never included.
      const updated = await studentService.updateMyProfile({
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim(),
      })
      setProfile(updated)
      setStudent(updated)
      setEditForm({ full_name: updated.full_name, email: updated.email })
      setSuccess('Your profile details have been updated.')
    } catch (err) {
      setError(extractApiError(err, 'Could not update profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError('')
    setSuccess('')
    setUploadingPhoto(true)
    try {
      const updated = await studentService.uploadMyPhoto(file)
      setProfile(updated)
      setStudent(updated)
      setSuccess('Profile photo updated successfully.')
    } catch (err) {
      setError(extractApiError(err, 'Could not upload photo. Allowed formats: JPEG, PNG, WEBP (max 5 MB).'))
    } finally {
      setUploadingPhoto(false)
      e.target.value = ''
    }
  }

  const handleDownloadQr = () => {
    if (!qrBlob || !profile) return
    const url = URL.createObjectURL(qrBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = `SlotSync-${profile.roll_number}-QR.png`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const photoSrc = resolveAssetUrl(profile?.photo_url)
  const successCount = logs.filter((l) => l.scan_status === 'success').length
  const latestLog = logs[0] || null
  const isMySlotActive =
    Boolean(slotStatus?.current_active_slot) &&
    slotStatus.current_active_slot.academic_year === profile?.academic_year

  return (
    <DashboardLayout
      title="Student Dashboard"
      subtitle="View your assigned mess slot, QR pass, and entry history"
      roleLabel="Student Portal"
      navItems={NAV_ITEMS}
      activeKey={activeTab}
      onSelectNav={setActiveTab}
      headerActions={
        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="btn-secondary px-3 py-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
      <div className="space-y-6">
        {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}
        {warning && <Alert type="warning" message={warning} onClose={() => setWarning('')} />}
        {error && <Alert type="error" message={error} onClose={() => setError('')} />}

        {loading ? (
          <LoadingSpinner label="Loading your SlotSync profile..." />
        ) : !profile ? (
          <div className="card p-8 text-center text-sm text-slate-600">
            No student profile was found for this account. Please contact an administrator.
          </div>
        ) : (
          <>
            <SlotStatusBanner
              slotStatus={slotStatus}
              onRefresh={handleRefreshSlots}
              isRefreshing={refreshingSlots}
            />

            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <StatCard
                    label="Assigned Mess Slot"
                    value={profile.assigned_slot.display_window}
                    helper={isMySlotActive ? 'Your slot is open right now' : formatAcademicYear(profile.academic_year)}
                    icon={Clock}
                    tone={isMySlotActive ? 'green' : 'navy'}
                  />
                  <StatCard
                    label="Successful Entries"
                    value={successCount}
                    helper={`${logs.length} total scan attempt(s)`}
                    icon={QrCode}
                    tone="green"
                  />
                  <StatCard
                    label="Latest Scan Status"
                    value={latestLog ? latestLog.scan_status.toUpperCase() : 'No scans'}
                    helper={latestLog ? formatIstTimestamp(latestLog.scanned_at) : 'Present your QR at the gate'}
                    icon={History}
                    tone={latestLog?.scan_status === 'rejected' ? 'red' : 'navy'}
                  />
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Profile summary card */}
                  <div className="card p-6 lg:col-span-7">
                    <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                      {photoSrc ? (
                        <img
                          src={photoSrc}
                          alt={profile.full_name}
                          loading="lazy"
                          className="h-24 w-24 shrink-0 rounded-2xl object-cover ring-2 ring-navy-100"
                        />
                      ) : (
                        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-navy-100 text-navy-500">
                          <UserCircle2 className="h-14 w-14" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-xl font-bold text-navy-900">{profile.full_name}</h2>
                          <StatusBadge status={profile.is_active ? 'active' : 'inactive'} />
                        </div>
                        <p className="mt-1 text-sm font-medium text-navy-700">
                          Roll No: {profile.roll_number}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                          <Mail className="h-4 w-4 text-slate-400" />
                          <span className="truncate">{profile.email}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-50 p-3.5">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Academic Year
                        </p>
                        <p className="mt-1 text-sm font-semibold text-navy-900">
                          {formatAcademicYear(profile.academic_year)}
                        </p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-3.5">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Assigned Mess Slot
                        </p>
                        <p className="mt-1 text-sm font-semibold text-navy-900">
                          {profile.assigned_slot.display_window}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quick QR card */}
                  <div className="card flex flex-col items-center justify-center p-6 text-center lg:col-span-5">
                    <h3 className="text-sm font-semibold text-navy-900">Your Entry QR Pass</h3>
                    {qrImageUrl ? (
                      <>
                        <div className="mt-4 w-full max-w-[210px] rounded-xl border border-slate-200 bg-white p-3 shadow-inner">
                          <img
                            src={qrImageUrl}
                            alt={`QR pass for ${profile.roll_number}`}
                            className="aspect-square w-full"
                          />
                        </div>
                        <p className="mt-3 text-xs text-slate-500">
                          Issued by SlotSync backend •{' '}
                          <span className="font-semibold text-accent-700">
                            {qrPass?.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </p>
                        <button
                          type="button"
                          onClick={handleDownloadQr}
                          className="btn-secondary mt-3 px-3 py-1.5 text-xs"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download PNG
                        </button>
                      </>
                    ) : (
                      <p className="mt-4 text-sm text-slate-500">
                        No active QR pass is currently available. Contact an administrator.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'qr' && (
              <div className="card mx-auto max-w-lg p-6 text-center sm:p-8">
                <h2 className="text-lg font-bold text-navy-900">Individual Mess QR Pass</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Show this QR code to the mess scanner during your assigned slot.
                </p>

                {qrImageUrl && qrPass ? (
                  <>
                    <div className="mx-auto mt-6 w-full max-w-[260px] rounded-2xl border-2 border-navy-100 bg-white p-3 shadow-sm sm:p-4">
                      <img
                        src={qrImageUrl}
                        alt={`QR pass for ${profile.roll_number}`}
                        className="aspect-square w-full"
                      />
                    </div>
                    <div className="mt-5 space-y-1 text-sm">
                      <p className="font-semibold text-navy-900">
                        {profile.full_name} ({profile.roll_number})
                      </p>
                      <p className="text-slate-600">{profile.assigned_slot.display_window}</p>
                      <div className="pt-2">
                        <StatusBadge status={qrPass.is_active ? 'active' : 'inactive'} />
                      </div>
                      <p className="pt-2 text-xs text-slate-400">
                        Issued: {formatIstTimestamp(qrPass.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadQr}
                      className="btn-primary mt-6"
                    >
                      <Download className="h-4 w-4" />
                      Download QR Pass PNG
                    </button>
                  </>
                ) : (
                  <Alert
                    type="warning"
                    className="mt-6 text-left"
                    message="You do not currently have an active QR pass. Please contact an administrator to generate one."
                  />
                )}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="card overflow-hidden">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h2 className="text-base font-semibold text-navy-900">My Entry History</h2>
                  <p className="text-xs text-slate-500">
                    All scan attempts linked to your student profile (IST)
                  </p>
                </div>

                {logs.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No entry scans recorded yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-6 py-3">Timestamp (IST)</th>
                          <th className="px-6 py-3">Status</th>
                          <th className="px-6 py-3">Details / Rejection Reason</th>
                          <th className="px-6 py-3">Scanner ID</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {logs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-6 py-3.5 text-navy-900">
                              {formatIstTimestamp(log.scanned_at)}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5">
                              <StatusBadge status={log.scan_status} />
                            </td>
                            <td className="px-6 py-3.5 text-slate-600">
                              {log.rejection_reason || 'Entry verified successfully'}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-slate-500">
                              #{log.scanner_id}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="card p-6 lg:col-span-4">
                  <h2 className="text-base font-semibold text-navy-900">Profile Photo</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Upload a clear photo (JPEG, PNG, WEBP; max 5 MB)
                  </p>
                  <div className="mt-5 flex flex-col items-center text-center">
                    {photoSrc ? (
                      <img
                        src={photoSrc}
                        alt={profile.full_name}
                        className="h-28 w-28 rounded-full object-cover ring-2 ring-navy-200"
                      />
                    ) : (
                      <div className="flex h-28 w-28 items-center justify-center rounded-full bg-navy-100 text-navy-500">
                        <UserCircle2 className="h-16 w-16" />
                      </div>
                    )}
                    <label className="btn-secondary mt-4 cursor-pointer text-xs">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingPhoto ? 'Uploading...' : 'Upload New Photo'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoUpload}
                        disabled={uploadingPhoto}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div className="card p-6 lg:col-span-8">
                  <h2 className="text-base font-semibold text-navy-900">Edit Profile Details</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    You may update your name and email. Roll number, academic year, and assigned
                    slot are locked.
                  </p>

                  <form onSubmit={handleProfileSave} className="mt-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="edit_full_name"
                          className="mb-1.5 block text-sm font-medium text-navy-800"
                        >
                          Full Name
                        </label>
                        <input
                          id="edit_full_name"
                          type="text"
                          value={editForm.full_name}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, full_name: e.target.value }))
                          }
                          className="input-field"
                          minLength={2}
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="edit_email"
                          className="mb-1.5 block text-sm font-medium text-navy-800"
                        >
                          Email Address
                        </label>
                        <input
                          id="edit_email"
                          type="email"
                          value={editForm.email}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, email: e.target.value }))
                          }
                          className="input-field"
                          required
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-600">
                          <Lock className="h-3.5 w-3.5" />
                          Roll Number (Read-only)
                        </label>
                        <input
                          type="text"
                          value={profile.roll_number}
                          disabled
                          className="input-field"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-600">
                          <Lock className="h-3.5 w-3.5" />
                          Academic Year (Read-only)
                        </label>
                        <input
                          type="text"
                          value={formatAcademicYear(profile.academic_year)}
                          disabled
                          className="input-field"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-600">
                          <Lock className="h-3.5 w-3.5" />
                          Assigned Mess Slot (Read-only)
                        </label>
                        <input
                          type="text"
                          value={profile.assigned_slot.display_window}
                          disabled
                          className="input-field"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button type="submit" disabled={savingProfile} className="btn-primary">
                        {savingProfile ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
