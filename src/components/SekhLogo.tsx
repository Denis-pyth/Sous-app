interface SekhLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { img: 'w-[22px] h-[22px]', px: 22, text: 'text-[15px]' },
  md: { img: 'w-6 h-6', px: 24, text: 'text-[16px]' },
  lg: { img: 'w-7 h-7', px: 28, text: 'text-[18px]' },
};

export function SekhLogo({ size = 'md', showWordmark = true, className = '' }: SekhLogoProps) {
  const { img, px, text } = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/sekh-app-icon-dark.svg"
        alt={showWordmark ? '' : 'SEKH'}
        aria-hidden={showWordmark ? 'true' : undefined}
        width={px}
        height={px}
        decoding="async"
        className={`shrink-0 object-contain rounded-[6px] ${img}`}
      />
      {showWordmark && (
        <span
          className={`font-semibold tracking-[0.02em] text-ink leading-none ${text}`}
        >
          SEKH
        </span>
      )}
    </span>
  );
}
