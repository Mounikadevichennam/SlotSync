import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  History,
  RefreshCw,
  ScanLine,
  User,
  UserCircle2,
  XCircle,
} from 'lucide-react'
import { Alert } from '../components/Alert'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { QrCameraScanner } from '../components/QrCameraScanner'
import { SlotStatusBanner } from '../components/SlotStatusBanner'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { useAuth } from '../hooks/useAuth'
import { usePageMeta } from '../hooks/usePageMeta'
import { DashboardLayout } from '../layouts/DashboardLayout'
import {
  extractApiError,
  formatIstTimestamp,
  formatTimeSlot,
  resolveAssetUrl,
} from '../services/api'
import { entryService } from '../services/entryService'
import { slotService } from '../services/slotService'

const NAV_ITEMS = [
  { key: 'gate', label: 'Scanner Gate', icon: ScanLine },
  { key: 'history', label: 'Scan History', icon: History },
  { key: 'profile', label: 'Profile', icon: User },
]

const RESULT_RESUME_DELAY_MS = 3500

export function ScannerDashboard() {
  usePageMeta({
    title: 'Scanner Dashboard',
    description: 'SlotSync gate QR scanner and scan history dashboard.',
    noIndex: true,
  })
  const { user, isAuthenticated } = useAuth()
  const isAuthorizedScanner = Boolean(isAuthenticated && user?.role === 'scanner')

  const [activeTab, setActiveTab] = useState('gate')
  const [allLogs, setAllLogs] = useState([])
  const [statusFilter, setStatusFilter] = useState('')
  const [slotStatus, setSlotStatus] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshingSlots, setRefreshingSlots] = useState(false)
  const [error, setError] = useState('')

  // Live QR verification state
  const [isVerifying, setIsVerifying] = useState(false)
  const [scanResult, setScanResult] = useState(null)
  const [scanError, setScanError] = useState('')
  const [isPausedForResult, setIsPausedForResult] = useState(false)
  const resumeTimerRef = useRef(null)

  const clearResumeTimer = useCallback(() => {
    if (resumeTimerRef.current) {
      clearTimeout(resumeTimerRef.current)
      resumeTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearResumeTimer()
  }, [clearResumeTimer])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [slotData, logData] = await Promise.all([
        slotService.getStatus(),
        entryService.getLogs({
          scanner_id: user?.id,
          limit: 100,
        }),
      ])
      setSlotStatus(slotData)
      setAllLogs(logData)
    } catch (err) {
      setError(extractApiError(err, 'Failed to load scanner dashboard data.'))
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleResumeScanning = useCallback(() => {
    clearResumeTimer()
    setIsPausedForResult(false)
    setScanError('')
  }, [clearResumeTimer])

  const handleQrDecode = useCallback(
    async (qrToken) => {
      if (!isAuthorizedScanner) {
        setScanError('Only authenticated Scanner accounts can submit QR scans.')
        return
      }

      clearResumeTimer()
      setIsVerifying(true)
      setScanError('')
      setIsPausedForResult(true)

      try {
        const result = await entryService.scanToken(qrToken)
        setScanResult(result)

        // Immediately prepend the real backend log into recent history & stats.
        if (result?.log) {
          setAllLogs((prev) => {
            const withoutDup = prev.filter((item) => item.id !== result.log.id)
            return [result.log, ...withoutDup].slice(0, 100)
          })
        }
      } catch (err) {
        setScanResult(null)
        setScanError(extractApiError(err, 'Failed to verify QR pass. Please scan again.'))
      } finally {
        setIsVerifying(false)
        // Automatically resume camera scanning after displaying the result.
        resumeTimerRef.current = setTimeout(() => {
          setIsPausedForResult(false)
        }, RESULT_RESUME_DELAY_MS)
      }
    },
    [isAuthorizedScanner, clearResumeTimer]
  )

  const handleRefreshSlots = async () => {
    setRefreshingSlots(true)
    try {
      setSlotStatus(await slotService.getStatus())
    } catch (err) {
      setError(extractApiError(err, 'Unable to refresh server time.'))
    } finally {
      setRefreshingSlots(false)
    }
  }

  const successfulCount = allLogs.filter((l) => l.scan_status === 'success').length
  const rejectedCount = allLogs.filter((l) => l.scan_status === 'rejected').length
  const logs = statusFilter
    ? allLogs.filter((l) => l.scan_status === statusFilter)
    : allLogs

  const resultPhotoSrc = resolveAssetUrl(scanResult?.student?.photo_url)

  return (
    <DashboardLayout
      title="Scanner Dashboard"
      subtitle="Live QR verification gate and scan audit history"
      roleLabel="Gate Scanner"
      navItems={NAV_ITEMS}
      activeKey={activeTab}
      onSelectNav={(tab) => {
        setActiveTab(tab)
        if (tab !== 'gate') {
          clearResumeTimer()
          setIsPausedForResult(false)
        }
      }}
      headerActions={
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="btn-secondary px-3 py-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      }
    >
      <div className="space-y-6">
        {error && <Alert type="error" message={error} onClose={() => setError('')} />}

        <SlotStatusBanner
          slotStatus={slotStatus}
          onRefresh={handleRefreshSlots}
          isRefreshing={refreshingSlots}
        />

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Total Scans Recorded"
            value={loading ? '—' : allLogs.length}
            helper="Up to 100 most recent logs for this scanner"
            icon={ScanLine}
            tone="navy"
          />
          <StatCard
            label="Successful Scans"
            value={loading ? '—' : successfulCount}
            helper="Verified inside assigned IST slot"
            icon={CheckCircle2}
            tone="green"
          />
          <StatCard
            label="Rejected Scans"
            value={loading ? '—' : rejectedCount}
            helper="Invalid, revoked, duplicate, or out-of-slot"
            icon={XCircle}
            tone="red"
          />
        </div>

        {activeTab === 'gate' && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Live Camera Scanner & Verification Result */}
            <div className="space-y-4 lg:col-span-5">
              <div className="card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-navy-900">QR Camera Scanner</h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-0.5 text-[11px] font-semibold text-accent-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent-500" />
                    Live
                  </span>
                </div>

                <QrCameraScanner
                  enabled={isAuthorizedScanner}
                  isVerifying={isVerifying}
                  isPausedForResult={isPausedForResult}
                  onDecode={handleQrDecode}
                  onResumeRequest={handleResumeScanning}
                />
              </div>

              {/* Verification Result Panel */}
              {scanError && (
                <div className="rounded-xl border-2 border-red-300 bg-red-50 p-5 text-red-900 shadow-sm">
                  <div className="flex items-start gap-3">
                    <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
                    <div className="flex-1">
                      <p className="text-sm font-bold uppercase tracking-wide text-red-700">
                        Scan Error
                      </p>
                      <p className="mt-1 text-sm text-red-800">{scanError}</p>
                    </div>
                  </div>
                </div>
              )}

              {scanResult && scanResult.status === 'success' && (
                <div
                  role="status"
                  className="rounded-xl border-2 border-accent-500 bg-accent-50 p-5 shadow-sm"
                >
                  <div className="flex items-start gap-3.5">
                    <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-accent-600" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-accent-700">
                        Entry Approved
                      </p>
                      <div className="mt-2.5 flex items-center gap-3">
                        {resultPhotoSrc ? (
                          <img
                            src={resultPhotoSrc}
                            alt={scanResult.student_name || 'Student'}
                            className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-accent-200"
                          />
                        ) : (
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent-100 text-accent-700">
                            <UserCircle2 className="h-7 w-7" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-bold text-navy-900">
                            {scanResult.student_name}
                          </h3>
                          <p className="text-sm font-semibold text-accent-700">
                            Roll No: {scanResult.roll_number}
                          </p>
                        </div>
                      </div>
                      <p className="mt-2.5 text-xs text-navy-700">
                        Time Slot: {formatTimeSlot(scanResult.time_slot)}
                      </p>
                      {scanResult.log?.scanned_at && (
                        <p className="mt-1 text-[11px] text-slate-600">
                          Scanned at {formatIstTimestamp(scanResult.log.scanned_at)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {scanResult && scanResult.status === 'rejected' && (() => {
                const reason = scanResult.log?.rejection_reason || scanResult.message || ''
                const isWrongSlot = reason.toLowerCase().includes('wrong time slot')
                return (
                  <div
                    role="alert"
                    className="rounded-xl border-2 border-red-400 bg-red-50 p-5 shadow-sm"
                  >
                    <div className="flex items-start gap-3.5">
                      <XCircle className="mt-0.5 h-7 w-7 shrink-0 text-red-600" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold uppercase tracking-wider text-red-700">
                          {isWrongSlot ? 'INVALID — Wrong Time Slot' : 'INVALID — Entry Rejected'}
                        </p>
                        <p className="mt-1.5 text-sm font-semibold text-red-900">{reason}</p>
                        {isWrongSlot && scanResult.assigned_slot && (
                          <div className="mt-2.5 rounded-lg border border-red-200 bg-white/80 px-3 py-2 text-xs text-red-900">
                            <p>
                              <span className="font-semibold">Booked Slot:</span>{' '}
                              {scanResult.assigned_slot.display_window}
                            </p>
                            {scanResult.log?.scanned_at && (
                              <p className="mt-0.5">
                                <span className="font-semibold">Current Time (IST):</span>{' '}
                                {formatIstTimestamp(scanResult.log.scanned_at)}
                              </p>
                            )}
                          </div>
                        )}
                        {(scanResult.student_name || scanResult.roll_number) && (
                          <p className="mt-2 text-xs text-red-800">
                            {scanResult.student_name || 'Unknown student'}
                            {scanResult.roll_number ? ` (${scanResult.roll_number})` : ''}
                          </p>
                        )}
                        {scanResult.log?.scanned_at && !isWrongSlot && (
                          <p className="mt-1 text-[11px] text-red-700/80">
                            Logged at {formatIstTimestamp(scanResult.log.scanned_at)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Recent Scan History */}
            <div className="card overflow-hidden lg:col-span-7">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div>
                  <h2 className="text-base font-semibold text-navy-900">Recent Scan Activity</h2>
                  <p className="text-xs text-slate-500">Latest verification attempts by you</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="text-xs font-semibold text-accent-600 hover:text-accent-700"
                >
                  View All
                </button>
              </div>

              {loading ? (
                <LoadingSpinner label="Loading recent scans..." />
              ) : allLogs.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  No scans recorded under this scanner account yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {allLogs.slice(0, 10).map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col gap-2 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-navy-900">
                          {log.student_name || 'Unrecognized QR Pass'}
                          {log.roll_number && (
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              {log.roll_number}
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatIstTimestamp(log.scanned_at)}
                          {log.rejection_reason ? ` • ${log.rejection_reason}` : ''}
                        </p>
                      </div>
                      <StatusBadge status={log.scan_status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'history' && (
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-navy-900">Scan History</h2>
                <p className="text-xs text-slate-500">
                  All scan logs recorded by scanner account #{user?.id}
                </p>
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="input-field w-full sm:w-44"
              >
                <option value="">All Statuses</option>
                <option value="success">Success Only</option>
                <option value="rejected">Rejected Only</option>
              </select>
            </div>

            {loading ? (
              <LoadingSpinner label="Loading scan history..." />
            ) : logs.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No matching scan records found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Timestamp (IST)</th>
                      <th className="px-6 py-3">Student</th>
                      <th className="px-6 py-3">Time Slot</th>
                      <th className="px-6 py-3">Status</th>
                      <th className="px-6 py-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-6 py-3.5 text-navy-900">
                          {formatIstTimestamp(log.scanned_at)}
                        </td>
                        <td className="px-6 py-3.5">
                          <p className="font-medium text-navy-900">{log.student_name || 'Unknown'}</p>
                          <p className="text-xs text-slate-500">{log.roll_number || '—'}</p>
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">
                          {formatTimeSlot(log.time_slot)}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5">
                          <StatusBadge status={log.scan_status} />
                        </td>
                        <td className="px-6 py-3.5 text-slate-600">
                          {log.rejection_reason || '—'}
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
          <div className="card max-w-lg p-6">
            <h2 className="text-base font-semibold text-navy-900">Scanner Profile</h2>
            <dl className="mt-4 divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Username</dt>
                <dd className="font-semibold text-navy-900">{user?.username}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Account ID</dt>
                <dd className="font-medium text-navy-900">#{user?.id}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Role</dt>
                <dd className="font-medium capitalize text-navy-900">{user?.role}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Account Status</dt>
                <dd>
                  <StatusBadge status={user?.is_active ? 'active' : 'inactive'} />
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-slate-500">Created At (IST)</dt>
                <dd className="text-slate-700">{formatIstTimestamp(user?.created_at)}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
