export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="3 3 42 42"
      role="img"
      aria-label="Logo Duely"
    >
      <path
        d="M10 4h20l10 10v28a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"
        fill="#E3A81F"
        stroke="#B8860B"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M30 4v8a2 2 0 0 0 2 2h8z" fill="#B8860B" />
      <path
        fillRule="evenodd"
        fill="#1F2421"
        d="M16.5 22h6a8 8 0 0 1 0 16h-6zM21 27v6h2a3 3 0 0 0 0-6z"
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
