"use client";

import Link from "next/link";
import { Logo } from "@/components/Logo";

type IconName =
  | "beranda"
  | "tugas"
  | "kelas"
  | "mapel"
  | "pengguna"
  | "pengajar";

export type NavItem = { label: string; href: string; icon: IconName };

const IKON: Record<IconName, React.ReactNode> = {
  beranda: <path d="M4 11l8-7 8 7v9H4z" />,
  tugas: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
    </>
  ),
  kelas: <path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6" />,
  mapel: <path d="M5 4h13a1 1 0 0 1 1 1v14H6a2 2 0 0 0-2 2V5a1 1 0 0 1 1-1z" />,
  pengguna: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  pengajar: (
    <>
      <path d="M3 8l9-4 9 4-9 4z" />
      <path d="M7 10v5c0 1.5 2.2 3 5 3s5-1.5 5-3v-5" />
    </>
  ),
};

function Ikon({ nama }: { nama: IconName }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {IKON[nama]}
    </svg>
  );
}

function inisial(nama: string) {
  const huruf = nama
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k.charAt(0).toUpperCase())
    .join("");
  return huruf || "?";
}

export function Shell({
  nama,
  keterangan,
  nav,
  aktif,
  onLogout,
  children,
}: {
  nama: string;
  keterangan: string;
  nav: NavItem[];
  aktif: string;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const kelasItem = (href: string) =>
    href === aktif
      ? "border-[#0f172a] bg-[#ffd23f] shadow-[2px_2px_0_#0f172a]"
      : "border-transparent hover:bg-[#eef0ff]";

  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#0f172a] lg:flex">
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r-[3px] border-[#0f172a] bg-white p-5 lg:flex">
        <Logo size={34} />

        <nav className="mt-8 flex flex-col gap-1.5">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-sm font-bold ${kelasItem(n.href)}`}
            >
              <Ikon nama={n.icon} />
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto border-t-2 border-[#0f172a] pt-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#0f172a] bg-[#b8f2c8] text-xs font-bold">
              {inisial(nama)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight">
                {nama || "..."}
              </p>
              <p className="truncate text-xs text-slate-600">{keterangan}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="mt-3 w-full rounded-xl border-2 border-[#0f172a] bg-white py-2 text-[13px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
          >
            Keluar
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-b-[3px] border-[#0f172a] bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center justify-between">
            <Logo size={30} />
            <button
              onClick={onLogout}
              className="rounded-lg border-2 border-[#0f172a] bg-white px-3 py-1.5 text-xs font-bold shadow-[2px_2px_0_#0f172a]"
            >
              Keluar
            </button>
          </div>
          <nav className="mt-3 flex gap-1.5 overflow-x-auto">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`flex shrink-0 items-center gap-2 rounded-lg border-2 px-2.5 py-1.5 text-xs font-bold ${kelasItem(n.href)}`}
              >
                <Ikon nama={n.icon} />
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="p-5 sm:p-8 lg:p-10">
          <div className="mx-auto max-w-[900px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
