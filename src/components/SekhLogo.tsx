interface SekhLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { img: 'w-6 h-6', px: 24, text: 'text-[17px]' },
  md: { img: 'w-7 h-7', px: 28, text: 'text-[19px]' },
  lg: { img: 'w-9 h-9', px: 36, text: 'text-[22px]' },
};

export function SekhLogo({ size = 'md', showWordmark = true, className = '' }: SekhLogoProps) {
  const { img, px, text } = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <img
        src="/sekh-logo.png"
        alt={showWordmark ? '' : 'SEKH'}
        aria-hidden={showWordmark ? 'true' : undefined}
        width={px}
        height={px}
        decoding="async"
        className={`shrink-0 object-contain ${img}`}
      />
      {showWordmark && (
        <span
          className={`font-heading font-bold tracking-[-0.03em] text-foreground leading-none ${text}`}
        >
          SEKH
        </span>
      )}
    </span>
  );
}
