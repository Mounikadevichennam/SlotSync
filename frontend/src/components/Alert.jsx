import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

const STYLES = {
  error: {
    wrap: 'border-red-200 bg-red-50 text-red-800',
    icon: AlertCircle,
    iconColor: 'text-red-500',
  },
  success: {
    wrap: 'border-accent-200 bg-accent-50 text-accent-700',
    icon: CheckCircle2,
    iconColor: 'text-accent-600',
  },
  warning: {
    wrap: 'border-amber-200 bg-amber-50 text-amber-800',
    icon: AlertCircle,
    iconColor: 'text-amber-500',
  },
  info: {
    wrap: 'border-navy-100 bg-navy-50 text-navy-800',
    icon: Info,
    iconColor: 'text-navy-600',
  },
}

export function Alert({ type = 'info', message, onClose, className = '' }) {
  if (!message) return null
  const cfg = STYLES[type] || STYLES.info
  const Icon = cfg.icon

  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${cfg.wrap} ${className}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconColor}`} />
      <p className="flex-1 leading-relaxed">{message}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="rounded p-0.5 opacity-70 transition hover:opacity-100"
          aria-label="Dismiss message"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}
