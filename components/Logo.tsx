export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      role="img"
      aria-label="Logo Duely"
    >
      <rect width="36" height="36" rx="10" className="fill-accent" />
      <path
        d="M11 9h5a9 9 0 0 1 0 18h-5z"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 18v-4M16.5 18l3 2"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.75"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={size} />
      <span className="text-[17px] font-semibold tracking-tight">Duely</span>
    </span>
  );
}