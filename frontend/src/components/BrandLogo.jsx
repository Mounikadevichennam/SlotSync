import logoSvg from '../assets/logo.svg'

export function BrandLogo({ dark = false, size = 'md' }) {
  const imgSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl'

  return (
    <div className="inline-flex items-center gap-2.5">
      <img src={logoSvg} alt="SlotSync logo" className={`${imgSize} shrink-0 rounded-lg`} />
      <div className="leading-tight">
        <span
          className={`${textSize} font-bold tracking-tight ${
            dark ? 'text-white' : 'text-navy-900'
          }`}
        >
          Slot<span className={dark ? 'text-accent-500' : 'text-accent-600'}>Sync</span>
        </span>
      </div>
    </div>
  )
}
