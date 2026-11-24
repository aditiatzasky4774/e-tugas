export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role="img"
      aria-label="Logo Duely"
    >
      <rect x="5" y="5" width="32" height="32" rx="9" fill="#0f172a" />
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="9"
        fill="#2f3fbf"
        stroke="#0f172a"
        strokeWidth="2.5"
      />
      <path
        d="M11 9h5a9 9 0 0 1 0 18h-5z"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 18v-4M16.5 18l3 2"
        fill="none"
        stroke="#ffd23f"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className="text-xl font-bold tracking-tight">Duely</span>
    </span>
  );
}