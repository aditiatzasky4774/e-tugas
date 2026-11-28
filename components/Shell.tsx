"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

function Ikon({ nama, ukuran = 18 }: { nama: IconName; ukuran?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width={ukuran}
      height={ukuran}
      className="shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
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

const TEMA = [
  { id: "hijau", nama: "Hijau Duely", warna: "#3f6b57" },
  { id: "laut", nama: "Biru laut", warna: "#2f6690" },
  { id: "terakota", nama: "Terakota", warna: "#b4553a" },
  {
    id: "malam",
    nama: "Malam",
    warna: "linear-gradient(135deg, #141a17 55%, #5fa37f 55%)",
  },
] as const;

type TemaId = (typeof TEMA)[number]["id"];
const KUNCI_TEMA = "duely-tema";

function useTema() {
  const [tema, setTema] = useState<TemaId>("hijau");

  useEffect(() => {
    try {
      const simpan = localStorage.getItem(KUNCI_TEMA);
      if (TEMA.some((t) => t.id === simpan)) {
        setTema(simpan as TemaId);
        document.documentElement.dataset.tema = simpan as string;
      }
    } catch {
      // browser menolak penyimpanan: tetap pakai tema bawaan
    }
  }, []);

  function pilih(id: TemaId) {
    const akar = document.documentElement;
    akar.classList.add("ganti-tema");
    window.setTimeout(() => akar.classList.remove("ganti-tema"), 500);
    setTema(id);
    document.documentElement.dataset.tema = id;
    try {
      localStorage.setItem(KUNCI_TEMA, id);
    } catch {
      // abaikan: tema tetap berganti, hanya tidak tersimpan
    }
  }

  return { tema, pilih };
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
  const { tema, pilih } = useTema();
  const kelasAktif =
    "bg-[var(--side-active-bg)] font-semibold text-[var(--side-active-ink)]";
  const kelasBiasa = "text-[var(--side-ink-2)] hover:bg-[var(--side-hover)]";
  const adaMenuBawah = nav.length > 1;

  return (
    <div className="min-h-screen bg-bg text-ink lg:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 border-r border-[var(--side-line)] bg-[var(--side-bg)] p-4 text-[var(--side-ink)] lg:flex">
        <div className="px-2.5 pt-1">
          <Logo size={30} />
        </div>

        <nav aria-label="Menu utama" className="flex flex-col gap-0.5">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={n.href === aktif ? "page" : undefined}
              className={`flex h-10 items-center gap-2.5 rounded-lg px-2.5 text-sm ${
                n.href === aktif ? kelasAktif : kelasBiasa
              }`}
            >
              <Ikon nama={n.icon} />
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto">
          <div className="rounded-xl border border-[var(--side-line)] p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--side-ink-3)]">
              Tema
            </p>
            <div
              role="radiogroup"
              aria-label="Pilih tema warna"
              className="mt-2.5 flex gap-2.5"
            >
              {TEMA.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={tema === t.id}
                  aria-label={`Tema ${t.nama}`}
                  title={t.nama}
                  onClick={() => pilih(t.id)}
                  style={{ background: t.warna }}
                  className={`h-7 w-7 rounded-full border border-[var(--side-line)] transition-transform duration-150 hover:scale-110 active:scale-90 ${
                    tema === t.id
                      ? "ring-2 ring-[var(--side-ink-2)] ring-offset-2 ring-offset-[var(--side-bg)]"
                      : ""
                  }`}
                />
              ))}
            </div>
            <p className="mt-2 text-xs text-[var(--side-ink-3)]">
              {TEMA.find((t) => t.id === tema)?.nama}
            </p>
          </div>

          <div className="mt-3 border-t border-[var(--side-line)] pt-3">
            <div className="flex items-center gap-2.5 px-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--side-hover)] text-xs font-semibold">
                {inisial(nama)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium leading-tight">
                  {nama || "..."}
                </p>
                <p className="truncate text-xs text-[var(--side-ink-3)]">
                  {keterangan}
                </p>
              </div>
            </div>
            <button onClick={onLogout} className="btn mt-3 w-full">
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
          <Logo size={28} />
          <button onClick={onLogout} className="btn px-3">
            Keluar
          </button>
        </header>

        <main
          className={`p-5 sm:p-8 lg:p-10 ${adaMenuBawah ? "pb-24 lg:pb-10" : ""}`}
        >
          <div className="halaman-masuk mx-auto max-w-[1040px]">{children}</div>
        </main>

        {adaMenuBawah && (
          <nav
            aria-label="Menu utama"
            className="fixed inset-x-0 bottom-0 z-10 flex overflow-x-auto border-t border-line bg-surface lg:hidden"
          >
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={n.href === aktif ? "page" : undefined}
                className={`flex min-w-[72px] flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] ${
                  n.href === aktif
                    ? "font-semibold text-accent-ink"
                    : "text-ink-2"
                }`}
              >
                <Ikon nama={n.icon} ukuran={22} />
                {n.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
