interface SekhLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'w-6 h-6 rounded-[6px]', svg: 15, text: 'text-[17px]' },
  md: { box: 'w-7 h-7 rounded-[7px]', svg: 17, text: 'text-[19px]' },
  lg: { box: 'w-9 h-9 rounded-[9px]', svg: 22, text: 'text-[22px]' },
};

export function SekhLogo({ size = 'md', showWordmark = true, className = '' }: SekhLogoProps) {
  const { box, svg, text } = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center shrink-0 bg-primary text-primary-foreground ${box}`}
      >
        <svg width={svg} height={svg} viewBox="0 0 24 24" fill="none">
          <path
            d="M16.8 7.3C15.8 6.1 14.1 5.4 12.1 5.4C9.2 5.4 7.2 6.8 7.2 9C7.2 11.1 9 11.8 12.2 12.5C15.4 13.1 17.2 14.1 17.2 16.4C17.2 18.7 15 20.2 11.8 20.2C9.4 20.2 7.6 19.4 6.4 18"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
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
