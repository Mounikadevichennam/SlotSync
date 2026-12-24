import { Clock, RefreshCw } from 'lucide-react'
import { formatIstTimestamp } from '../services/api'

export function SlotStatusBanner({ slotStatus, onRefresh, isRefreshing = false }) {
  if (!slotStatus) return null

  const active = slotStatus.current_active_slot

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${
        active
          ? 'border-accent-200 bg-accent-50/70'
          : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            active ? 'bg-accent-600 text-white' : 'bg-navy-100 text-navy-700'
          }`}
        >
          <Clock className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900">
            {active
              ? `Active Now: ${active.label} (${active.display_window})`
              : 'No mess slot is currently active'}
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Server time ({slotStatus.timezone}): {formatIstTimestamp(slotStatus.server_time_ist)}
          </p>
        </div>
      </div>

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          Refresh Time
        </button>
      )}
    </div>
  )
}
