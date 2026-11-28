export function KartuSkeleton({ jumlah = 3 }: { jumlah?: number }) {
  return (
    <>
      <li className="sr-only">Memuat...</li>
      {Array.from({ length: jumlah }).map((_, i) => (
        <li key={i} aria-hidden="true" className="card p-4 sm:p-5">
          <div className="skel h-3 w-24" />
          <div className="skel mt-3 h-4 w-2/3" />
          <div className="skel mt-3 h-3 w-full max-w-sm" />
          <div className="skel mt-4 h-3 w-40" />
        </li>
      ))}
    </>
  );
}
