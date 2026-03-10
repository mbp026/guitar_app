interface Props {
  size?: 'icon' | 'full'
  className?: string
}

function WaveformMark({ ariaHidden }: { ariaHidden?: boolean }) {
  return (
    <svg
      viewBox="0 0 11 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={ariaHidden}
      className="text-brand"
    >
      <rect x="0" y="8" width="3" height="8" rx="1.5" fill="currentColor" opacity="0.7" />
      <rect x="4" y="0" width="3" height="16" rx="1.5" fill="currentColor" />
      <rect x="8" y="10" width="3" height="6" rx="1.5" fill="currentColor" opacity="0.5" />
    </svg>
  )
}

export default function TabinatorLogo({ size = 'full', className = '' }: Props) {
  if (size === 'icon') {
    return (
      <div className={`flex items-center justify-center ${className}`} role="img" aria-label="Tabinator">
        <WaveformMark />
      </div>
    )
  }

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className="w-5 h-8 flex-shrink-0">
        <WaveformMark ariaHidden />
      </div>
      <span
        className="font-display font-bold text-xl tracking-tight leading-none select-none"
        aria-label="Tabinator"
        style={{ letterSpacing: '-0.02em' }}
      >
        <span className="text-text-primary">Tab</span><span className="text-brand">inator</span>
      </span>
    </div>
  )
}
