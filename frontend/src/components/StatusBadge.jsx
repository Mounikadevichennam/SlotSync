export function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase()

  if (normalized === 'success' || normalized === 'active' || normalized === 'true') {
    const label = normalized === 'success' ? 'Success' : 'Active'
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-50 px-2.5 py-0.5 text-xs font-semibold text-accent-700 ring-1 ring-inset ring-accent-200">
        <span className="h-1.5 w-1.5 rounded-full bg-accent-500" />
        {label}
      </span>
    )
  }

  if (normalized === 'rejected' || normalized === 'inactive' || normalized === 'false') {
    const label = normalized === 'rejected' ? 'Rejected' : 'Inactive'
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        {label}
      </span>
    )
  }

  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
      {status || '—'}
    </span>
  )
}
