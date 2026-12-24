export function StatCard({ label, value, helper, icon: Icon, tone = 'navy' }) {
  const iconTone =
    tone === 'green'
      ? 'bg-accent-50 text-accent-600'
      : tone === 'red'
      ? 'bg-red-50 text-red-600'
      : tone === 'amber'
      ? 'bg-amber-50 text-amber-600'
      : 'bg-navy-50 text-navy-700'

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-navy-900">
            {value ?? '—'}
          </p>
          {helper && <p className="mt-1 text-xs text-slate-500">{helper}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  )
}
