import { Loader2 } from 'lucide-react'

export function LoadingSpinner({ label = 'Loading...', fullScreen = false, size = 'md' }) {
  const iconClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6'

  if (fullScreen) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-navy-700" />
        <p className="text-sm font-medium text-slate-600">{label}</p>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-center gap-2.5 py-8 text-slate-600">
      <Loader2 className={`${iconClass} animate-spin text-navy-700`} />
      {label && <span className="text-sm font-medium">{label}</span>}
    </div>
  )
}
