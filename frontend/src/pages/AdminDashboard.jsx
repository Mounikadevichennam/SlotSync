import { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  Edit3,
  Eye,
  History,
  LayoutDashboard,
  Plus,
  RefreshCw,
  ScanLine,
  Search,
  UserCheck,
  UserCircle2,
  Users,
  XCircle,
} from 'lucide-react'
import { Alert } from '../components/Alert'
import { LoadingSpinner } from '../components/LoadingSpinner'
import { Modal } from '../components/Modal'
import { SlotStatusBanner } from '../components/SlotStatusBanner'
import { StatCard } from '../components/StatCard'
import { StatusBadge } from '../components/StatusBadge'
import { DashboardLayout } from '../layouts/DashboardLayout'
import { usePageMeta } from '../hooks/usePageMeta'
import { adminService } from '../services/adminService'
import {
  extractApiError,
  formatAcademicYear,
  formatIstTimestamp,
  resolveAssetUrl,
} from '../services/api'
import { studentService } from '../services/studentService'

const NAV_ITEMS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'students', label: 'Students', icon: Users },
  { key: 'scanners', label: 'Scanners', icon: ScanLine },
  { key: 'history', label: 'Scan History', icon: History },
]

export function AdminDashboard() {
  usePageMeta({
    title: 'Admin Dashboard',
    description: 'Manage SlotSync students, scanners, stats, and entry logs.',
    noIndex: true,
  })
  const [activeTab, setActiveTab] = useState('overview')

  const [stats, setStats] = useState(null)
  const [students, setStudents] = useState([])
  const [scanners, setScanners] = useState([])
  const [entries, setEntries] = useState([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Student filters
  const [studentSearch, setStudentSearch] = useState('')
  const [studentYear, setStudentYear] = useState('')
  const [studentStatus, setStudentStatus] = useState('')

  // Entry filters
  const [entryStatus, setEntryStatus] = useState('')
  const [entryYear, setEntryYear] = useState('')
  const [entryRoll, setEntryRoll] = useState('')
  const [entryDateFrom, setEntryDateFrom] = useState('')
  const [entryDateTo, setEntryDateTo] = useState('')

  // Modals
  const [viewStudent, setViewStudent] = useState(null)
  const [editStudent, setEditStudent] = useState(null)
  const [editForm, setEditForm] = useState({ full_name: '', email: '', academic_year: 'first_year' })
  const [editModalError, setEditModalError] = useState('')
  const [savingStudent, setSavingStudent] = useState(false)

  const [addScannerOpen, setAddScannerOpen] = useState(false)
  const [scannerForm, setScannerForm] = useState({ username: '', password: '' })
  const [scannerModalError, setScannerModalError] = useState('')
  const [creatingScanner, setCreatingScanner] = useState(false)

  const loadStats = useCallback(async () => {
    const data = await adminService.getStats()
    setStats(data)
  }, [])

  const loadStudents = useCallback(async () => {
    const data = await studentService.listStudents({
      search: studentSearch.trim() || undefined,
      academic_year: studentYear || undefined,
      is_active: studentStatus === '' ? undefined : studentStatus === 'true',
      limit: 100,
    })
    setStudents(data)
  }, [studentSearch, studentYear, studentStatus])

  const loadScanners = useCallback(async () => {
    const data = await adminService.listUsers({ role: 'scanner', limit: 100 })
    setScanners(data)
  }, [])

  const loadEntries = useCallback(async () => {
    const data = await adminService.getEntries({
      scan_status: entryStatus || undefined,
      academic_year: entryYear || undefined,
      roll_number: entryRoll.trim() || undefined,
      date_from: entryDateFrom || undefined,
      date_to: entryDateTo || undefined,
      limit: 100,
    })
    setEntries(data)
  }, [entryStatus, entryYear, entryRoll, entryDateFrom, entryDateTo])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadStats(), loadStudents(), loadScanners(), loadEntries()])
    } catch (err) {
      setError(extractApiError(err, 'Failed to load admin dashboard data.'))
    } finally {
      setLoading(false)
    }
  }, [loadStats, loadStudents, loadScanners, loadEntries])

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSearchStudents = async (e) => {
    e?.preventDefault()
    setError('')
    try {
      await loadStudents()
    } catch (err) {
      setError(extractApiError(err, 'Failed to filter students.'))
    }
  }

  const handleFilterEntries = async (e) => {
    e?.preventDefault()
    setError('')
    try {
      await loadEntries()
    } catch (err) {
      setError(extractApiError(err, 'Failed to filter scan history.'))
    }
  }

  const openEditStudent = (student) => {
    setEditStudent(student)
    setEditForm({
      full_name: student.full_name,
      email: student.email,
      academic_year: student.academic_year,
    })
    setEditModalError('')
  }

  const handleSaveStudent = async (e) => {
    e.preventDefault()
    if (!editStudent) return
    setSavingStudent(true)
    setEditModalError('')
    setSuccess('')
    try {
      await studentService.updateStudent(editStudent.id, {
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim(),
        academic_year: editForm.academic_year,
      })
      setEditStudent(null)
      setSuccess('Student details updated successfully.')
      await Promise.all([loadStudents(), loadStats()])
    } catch (err) {
      setEditModalError(extractApiError(err, 'Failed to update student.'))
    } finally {
      setSavingStudent(false)
    }
  }

  const handleToggleStudentStatus = async (student) => {
    setError('')
    setSuccess('')
    try {
      await studentService.setStudentStatus(student.id, !student.is_active)
      setSuccess(
        `Student ${student.full_name} has been ${student.is_active ? 'deactivated' : 'activated'}.`
      )
      await Promise.all([loadStudents(), loadStats()])
    } catch (err) {
      setError(extractApiError(err, 'Failed to change student account status.'))
    }
  }

  const handleCreateScanner = async (e) => {
    e.preventDefault()
    setCreatingScanner(true)
    setScannerModalError('')
    setSuccess('')
    try {
      const created = await adminService.createScanner(
        scannerForm.username.trim(),
        scannerForm.password
      )
      setAddScannerOpen(false)
      setScannerForm({ username: '', password: '' })
      setSuccess(`Scanner account '${created.username}' created successfully.`)
      await Promise.all([loadScanners(), loadStats()])
    } catch (err) {
      setScannerModalError(extractApiError(err, 'Failed to create scanner account.'))
    } finally {
      setCreatingScanner(false)
    }
  }

  const handleToggleScannerStatus = async (scanner) => {
    setError('')
    setSuccess('')
    try {
      await adminService.setUserStatus(scanner.id, !scanner.is_active)
      setSuccess(
        `Scanner '${scanner.username}' has been ${scanner.is_active ? 'deactivated' : 'activated'}.`
      )
      await Promise.all([loadScanners(), loadStats()])
    } catch (err) {
      setError(extractApiError(err, 'Failed to change scanner account status.'))
    }
  }

  return (
    <DashboardLayout
      title="Admin Dashboard"
      subtitle="Manage students, scanner accounts, and mess entry audit logs"
      roleLabel="Administrator"
      navItems={NAV_ITEMS}
      activeKey={activeTab}
      onSelectNav={setActiveTab}
      headerActions={
        <button
          type="button"
          onClick={loadAll}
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
        {error && <Alert type="error" message={error} onClose={() => setError('')} />}

        {stats && (
          <SlotStatusBanner
            slotStatus={{
              timezone: stats.timezone,
              server_time_ist: stats.server_time_ist,
              current_active_slot: stats.current_active_slot,
            }}
            onRefresh={loadStats}
          />
        )}

        {loading ? (
          <LoadingSpinner label="Loading admin dashboard..." />
        ) : (
          <>
            {activeTab === 'overview' && stats && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <StatCard
                    label="Total Students"
                    value={stats.total_students}
                    helper={`1st Yr: ${stats.first_year_students} • 2nd Yr: ${stats.second_year_students}`}
                    icon={Users}
                    tone="navy"
                  />
                  <StatCard
                    label="Active Students"
                    value={stats.active_students}
                    helper={`${stats.total_scanners} scanner account(s)`}
                    icon={UserCheck}
                    tone="green"
                  />
                  <StatCard
                    label="Successful Entries"
                    value={stats.successful_scans}
                    helper={`Today (IST): ${stats.today_successful_scans}`}
                    icon={CheckCircle2}
                    tone="green"
                  />
                  <StatCard
                    label="Rejected Entries"
                    value={stats.rejected_scans}
                    helper={`Today (IST): ${stats.today_rejected_scans}`}
                    icon={XCircle}
                    tone="red"
                  />
                </div>

                {/* Quick actions + Recent entries */}
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="card p-6 lg:col-span-4">
                    <h2 className="text-base font-semibold text-navy-900">Quick Actions</h2>
                    <div className="mt-4 space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setAddScannerOpen(true)}
                        className="btn-primary w-full justify-start"
                      >
                        <Plus className="h-4 w-4" />
                        Add Scanner Account
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('students')}
                        className="btn-secondary w-full justify-start"
                      >
                        <Users className="h-4 w-4" />
                        Manage Students
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="btn-secondary w-full justify-start"
                      >
                        <History className="h-4 w-4" />
                        Audit Scan History
                      </button>
                    </div>
                  </div>

                  <div className="card overflow-hidden lg:col-span-8">
                    <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                      <h2 className="text-base font-semibold text-navy-900">Recent Entries</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="text-xs font-semibold text-accent-600 hover:text-accent-700"
                      >
                        View All
                      </button>
                    </div>
                    {entries.length === 0 ? (
                      <p className="p-8 text-center text-sm text-slate-500">
                        No entry scans have been recorded yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {entries.slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="flex flex-col gap-1 px-6 py-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-navy-900">
                                {log.student_name || 'Unrecognized QR'}
                                {log.roll_number && (
                                  <span className="ml-2 text-xs font-normal text-slate-500">
                                    {log.roll_number}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500">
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
              </div>
            )}

            {activeTab === 'students' && (
              <div className="card overflow-hidden">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h2 className="text-base font-semibold text-navy-900">Student Management</h2>
                  <form
                    onSubmit={handleSearchStudents}
                    className="mt-4 grid gap-3 sm:grid-cols-12"
                  >
                    <div className="relative sm:col-span-5">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="Search by name, roll number, or email"
                        className="input-field pl-9"
                      />
                    </div>
                    <select
                      value={studentYear}
                      onChange={(e) => setStudentYear(e.target.value)}
                      className="input-field sm:col-span-3"
                    >
                      <option value="">All Years</option>
                      <option value="first_year">First Year</option>
                      <option value="second_year">Second Year</option>
                    </select>
                    <select
                      value={studentStatus}
                      onChange={(e) => setStudentStatus(e.target.value)}
                      className="input-field sm:col-span-2"
                    >
                      <option value="">All Status</option>
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                    <button type="submit" className="btn-primary sm:col-span-2">
                      Filter
                    </button>
                  </form>
                </div>

                {students.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No students match your search criteria.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-6 py-3">Student</th>
                          <th className="px-6 py-3">Roll No</th>
                          <th className="px-6 py-3">Year / Slot</th>
                          <th className="px-6 py-3">Status</th>
                          <th className="px-6 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {students.map((stu) => {
                          const avatar = resolveAssetUrl(stu.photo_url)
                          return (
                            <tr key={stu.id} className="hover:bg-slate-50/70">
                              <td className="px-6 py-3.5">
                                <div className="flex items-center gap-3">
                                  {avatar ? (
                                    <img
                                      src={avatar}
                                      alt={stu.full_name}
                                      loading="lazy"
                                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-100 text-navy-600">
                                      <UserCircle2 className="h-5 w-5" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-navy-900">
                                      {stu.full_name}
                                    </p>
                                    <p className="truncate text-xs text-slate-500">{stu.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-6 py-3.5 font-medium text-navy-800">
                                {stu.roll_number}
                              </td>
                              <td className="whitespace-nowrap px-6 py-3.5">
                                <p className="text-navy-900">
                                  {formatAcademicYear(stu.academic_year)}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {stu.assigned_slot.display_window}
                                </p>
                              </td>
                              <td className="whitespace-nowrap px-6 py-3.5">
                                <StatusBadge status={stu.is_active ? 'active' : 'inactive'} />
                              </td>
                              <td className="whitespace-nowrap px-6 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setViewStudent(stu)}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                                    title="View details"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditStudent(stu)}
                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-800"
                                    title="Edit student"
                                  >
                                    <Edit3 className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleStudentStatus(stu)}
                                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                      stu.is_active
                                        ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                        : 'bg-accent-50 text-accent-700 hover:bg-accent-100'
                                    }`}
                                  >
                                    {stu.is_active ? 'Deactivate' : 'Activate'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'scanners' && (
              <div className="card overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-navy-900">Scanner Accounts</h2>
                    <p className="text-xs text-slate-500">
                      Only administrators can create or manage gate scanner accounts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddScannerOpen(true)}
                    className="btn-primary text-xs"
                  >
                    <Plus className="h-4 w-4" />
                    Add Scanner Account
                  </button>
                </div>

                {scanners.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No scanner accounts have been created yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-6 py-3">ID</th>
                          <th className="px-6 py-3">Username</th>
                          <th className="px-6 py-3">Status</th>
                          <th className="px-6 py-3">Created At (IST)</th>
                          <th className="px-6 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {scanners.map((sc) => (
                          <tr key={sc.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-6 py-3.5 text-slate-500">
                              #{sc.id}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 font-semibold text-navy-900">
                              {sc.username}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5">
                              <StatusBadge status={sc.is_active ? 'active' : 'inactive'} />
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">
                              {formatIstTimestamp(sc.created_at)}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleToggleScannerStatus(sc)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                                  sc.is_active
                                    ? 'bg-red-50 text-red-700 hover:bg-red-100'
                                    : 'bg-accent-50 text-accent-700 hover:bg-accent-100'
                                }`}
                              >
                                {sc.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'history' && (
              <div className="card overflow-hidden">
                <div className="border-b border-slate-200 px-6 py-4">
                  <h2 className="text-base font-semibold text-navy-900">Entry Scan History</h2>
                  <form
                    onSubmit={handleFilterEntries}
                    className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
                  >
                    <select
                      value={entryStatus}
                      onChange={(e) => setEntryStatus(e.target.value)}
                      className="input-field"
                    >
                      <option value="">All Statuses</option>
                      <option value="success">Success</option>
                      <option value="rejected">Rejected</option>
                    </select>
                    <select
                      value={entryYear}
                      onChange={(e) => setEntryYear(e.target.value)}
                      className="input-field"
                    >
                      <option value="">All Years</option>
                      <option value="first_year">First Year</option>
                      <option value="second_year">Second Year</option>
                    </select>
                    <input
                      type="text"
                      value={entryRoll}
                      onChange={(e) => setEntryRoll(e.target.value)}
                      placeholder="Roll number"
                      className="input-field uppercase"
                    />
                    <input
                      type="date"
                      value={entryDateFrom}
                      onChange={(e) => setEntryDateFrom(e.target.value)}
                      className="input-field"
                      aria-label="Date from"
                    />
                    <input
                      type="date"
                      value={entryDateTo}
                      onChange={(e) => setEntryDateTo(e.target.value)}
                      className="input-field"
                      aria-label="Date to"
                    />
                    <button type="submit" className="btn-primary">
                      Apply Filters
                    </button>
                  </form>
                </div>

                {entries.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    No scan logs match the selected filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-sm">
                      <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-6 py-3">Timestamp (IST)</th>
                          <th className="px-6 py-3">Student</th>
                          <th className="px-6 py-3">Year</th>
                          <th className="px-6 py-3">Scanner</th>
                          <th className="px-6 py-3">Status</th>
                          <th className="px-6 py-3">Rejection Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {entries.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-6 py-3.5 text-navy-900">
                              {formatIstTimestamp(log.scanned_at)}
                            </td>
                            <td className="px-6 py-3.5">
                              <p className="font-medium text-navy-900">
                                {log.student_name || 'Unknown'}
                              </p>
                              <p className="text-xs text-slate-500">{log.roll_number || '—'}</p>
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">
                              {formatAcademicYear(log.academic_year)}
                            </td>
                            <td className="whitespace-nowrap px-6 py-3.5 text-slate-500">
                              #{log.scanner_id}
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
          </>
        )}
      </div>

      {/* View Student Modal */}
      <Modal
        open={Boolean(viewStudent)}
        title="Student Details"
        subtitle={viewStudent?.roll_number}
        onClose={() => setViewStudent(null)}
      >
        {viewStudent && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              {resolveAssetUrl(viewStudent.photo_url) ? (
                <img
                  src={resolveAssetUrl(viewStudent.photo_url)}
                  alt={viewStudent.full_name}
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-navy-100"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-100 text-navy-500">
                  <UserCircle2 className="h-10 w-10" />
                </div>
              )}
              <div>
                <h4 className="text-lg font-bold text-navy-900">{viewStudent.full_name}</h4>
                <p className="text-sm text-slate-600">{viewStudent.email}</p>
              </div>
            </div>
            <dl className="divide-y divide-slate-100 text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Roll Number</dt>
                <dd className="font-semibold text-navy-900">{viewStudent.roll_number}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Academic Year</dt>
                <dd className="font-medium text-navy-900">
                  {formatAcademicYear(viewStudent.academic_year)}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Assigned Slot</dt>
                <dd className="font-medium text-navy-900">
                  {viewStudent.assigned_slot.display_window}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Status</dt>
                <dd>
                  <StatusBadge status={viewStudent.is_active ? 'active' : 'inactive'} />
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-slate-500">Registered (IST)</dt>
                <dd className="text-slate-700">{formatIstTimestamp(viewStudent.created_at)}</dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* Edit Student Modal */}
      <Modal
        open={Boolean(editStudent)}
        title="Edit Student Details"
        subtitle={editStudent ? `Roll Number: ${editStudent.roll_number}` : ''}
        onClose={() => {
          setEditStudent(null)
          setEditModalError('')
        }}
      >
        {editStudent && (
          <form onSubmit={handleSaveStudent} className="space-y-4">
            {editModalError && (
              <Alert
                type="error"
                message={editModalError}
                onClose={() => setEditModalError('')}
              />
            )}
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-800">Full Name</label>
              <input
                type="text"
                value={editForm.full_name}
                onChange={(e) => setEditForm((prev) => ({ ...prev, full_name: e.target.value }))}
                className="input-field"
                minLength={2}
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-800">Email</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-navy-800">
                Academic Year
              </label>
              <select
                value={editForm.academic_year}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, academic_year: e.target.value }))
                }
                className="input-field"
              >
                <option value="first_year">First Year (12:00 PM – 12:45 PM IST)</option>
                <option value="second_year">Second Year (12:45 PM – 1:30 PM IST)</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditStudent(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={savingStudent} className="btn-primary">
                {savingStudent ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Add Scanner Modal */}
      <Modal
        open={addScannerOpen}
        title="Add Scanner Account"
        subtitle="Create a gate scanner user for mess entry verification"
        onClose={() => {
          setAddScannerOpen(false)
          setScannerModalError('')
        }}
      >
        <form onSubmit={handleCreateScanner} className="space-y-4">
          {scannerModalError && (
            <Alert
              type="error"
              message={scannerModalError}
              onClose={() => setScannerModalError('')}
            />
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800">Username</label>
            <input
              type="text"
              value={scannerForm.username}
              onChange={(e) => setScannerForm((prev) => ({ ...prev, username: e.target.value }))}
              placeholder="e.g. gate_north_1"
              className="input-field"
              minLength={3}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-navy-800">Password</label>
            <input
              type="password"
              value={scannerForm.password}
              onChange={(e) => setScannerForm((prev) => ({ ...prev, password: e.target.value }))}
              placeholder="Minimum 8 characters"
              className="input-field"
              minLength={8}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddScannerOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={creatingScanner} className="btn-primary">
              {creatingScanner ? 'Creating...' : 'Create Scanner'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  )
}
