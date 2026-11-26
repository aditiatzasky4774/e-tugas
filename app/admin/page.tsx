"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  FileText,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Ringkasan = {
  guru: number;
  siswa: number;
  kelas: number;
  mapel: number;
  siswaTanpaKelas: number;
  guruTanpaJadwal: number;
};

type Pertemuan = {
  id: number;
  judul: string;
  mulai: string;
  mapel: string;
  kelas: string;
};

type TugasBaru = {
  id: number;
  judul: string;
  deadline: string;
  mapel: string;
  kelas: string;
};

// Mengubah waktu mulai jadi label singkat: Sedang berlangsung, Hari ini, Besok, N hari lagi
function labelWaktu(iso: string) {
  const t = new Date(iso);
  const sekarang = new Date();
  if (sekarang.getTime() >= t.getTime()) return "Sedang berlangsung";
  const awalHari = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const selisih = Math.round((awalHari(t) - awalHari(sekarang)) / 86400000);
  if (selisih === 0) return "Hari ini";
  if (selisih === 1) return "Besok";
  return `${selisih} hari lagi`;
}

export default function AdminPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [data, setData] = useState<Ringkasan | null>(null);
  const [perKelas, setPerKelas] = useState<
    { id: number; nama: string; siswa: number }[] | null
  >(null);
  const [pertemuan, setPertemuan] = useState<Pertemuan[] | null>(null);
  const [rapatGagal, setRapatGagal] = useState(false);
  const [tugasBaru, setTugasBaru] = useState<TugasBaru[] | null>(null);
  const [tugasGagal, setTugasGagal] = useState(false);
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    async function mulai() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("nama, role")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role !== "admin") {
        router.replace("/login");
        return;
      }
      setNama(profile.nama);

      const hitung = async (tabel: string, peran?: string) => {
        let q = supabase
          .from(tabel)
          .select("id", { count: "exact", head: true });
        if (peran) q = q.eq("role", peran);
        const { count } = await q;
        return count ?? 0;
      };

      try {
        const [guru, siswa, kelas, mapel] = await Promise.all([
          hitung("profiles", "guru"),
          hitung("profiles", "siswa"),
          hitung("classes"),
          hitung("subjects"),
        ]);

        const { count: tanpaKelas } = await supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "siswa")
          .is("class_id", null);

        const { data: daftarGuru } = await supabase
          .from("profiles")
          .select("id")
          .eq("role", "guru");
        const { data: jadwal } = await supabase
          .from("teaching")
          .select("teacher_id");

        const sudahMengajar = new Set((jadwal ?? []).map((j) => j.teacher_id));
        const guruTanpaJadwal = (daftarGuru ?? []).filter(
          (g) => !sudahMengajar.has(g.id),
        ).length;

        const { data: daftarKelas } = await supabase
          .from("classes")
          .select("id, nama_kelas")
          .order("nama_kelas");
        const { data: siswaBerkelas } = await supabase
          .from("profiles")
          .select("class_id")
          .eq("role", "siswa")
          .not("class_id", "is", null);

        const hitungan: Record<number, number> = {};
        for (const s of siswaBerkelas ?? []) {
          const id = s.class_id as number;
          hitungan[id] = (hitungan[id] ?? 0) + 1;
        }
        setPerKelas(
          (daftarKelas ?? []).map((k) => ({
            id: k.id,
            nama: k.nama_kelas,
            siswa: hitungan[k.id] ?? 0,
          })),
        );

        const { data: rapat, error: errRapat } = await supabase
          .from("meetings")
          .select("id, teaching_id, judul, mulai")
          .gte("mulai", new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString())
          .order("mulai", { ascending: true })
          .limit(3);

        if (errRapat) {
          setRapatGagal(true);
          setPertemuan([]);
        } else {
          const ids = (rapat ?? []).map((r) => r.teaching_id);
          const { data: jadwalRapat } = await supabase
            .from("teaching")
            .select("id, class_id, subject_id")
            .in("id", ids);
          const { data: daftarMapel } = await supabase
            .from("subjects")
            .select("id, nama_mapel");

          setPertemuan(
            (rapat ?? []).map((r) => {
              const j = (jadwalRapat ?? []).find((x) => x.id === r.teaching_id);
              return {
                id: r.id,
                judul: r.judul,
                mulai: r.mulai,
                mapel:
                  daftarMapel?.find((m) => m.id === j?.subject_id)
                    ?.nama_mapel ?? "?",
                kelas:
                  daftarKelas?.find((k) => k.id === j?.class_id)?.nama_kelas ??
                  "?",
              };
            }),
          );
        }

        const { data: tugasRaw, error: errTugas } = await supabase
          .from("assignments")
          .select("id, teaching_id, judul, deadline")
          .order("id", { ascending: false })
          .limit(3);

        if (errTugas) {
          setTugasGagal(true);
          setTugasBaru([]);
        } else {
          const idTeaching = (tugasRaw ?? []).map((t) => t.teaching_id);
          const { data: jadwalTugas } = await supabase
            .from("teaching")
            .select("id, class_id, subject_id")
            .in("id", idTeaching);
          const { data: mapelTugas } = await supabase
            .from("subjects")
            .select("id, nama_mapel");

          setTugasBaru(
            (tugasRaw ?? []).map((t) => {
              const j = (jadwalTugas ?? []).find((x) => x.id === t.teaching_id);
              return {
                id: t.id,
                judul: t.judul,
                deadline: t.deadline,
                mapel:
                  mapelTugas?.find((m) => m.id === j?.subject_id)?.nama_mapel ??
                  "?",
                kelas:
                  daftarKelas?.find((k) => k.id === j?.class_id)?.nama_kelas ??
                  "?",
              };
            }),
          );
        }

        setData({
          guru,
          siswa,
          kelas,
          mapel,
          siswaTanpaKelas: tanpaKelas ?? 0,
          guruTanpaJadwal,
        });
      } catch {
        setPesan("Gagal memuat ringkasan.");
      }
    }

    mulai();
  }, [router]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const perhatian = data
    ? [
        data.siswaTanpaKelas > 0 && {
          teks: `${data.siswaTanpaKelas} siswa belum punya kelas`,
          detail: "Mereka belum bisa melihat tugas apa pun.",
          href: "/admin/pengguna",
          tombol: "Atur kelas",
        },
        data.guruTanpaJadwal > 0 && {
          teks: `${data.guruTanpaJadwal} guru belum punya jadwal mengajar`,
          detail: "Mereka belum bisa membuat tugas.",
          href: "/admin/pengajar",
          tombol: "Atur pengajar",
        },
        data.kelas === 0 && {
          teks: "Belum ada kelas",
          detail: "Buat kelas dulu sebelum menambah siswa.",
          href: "/admin/kelas",
          tombol: "Buat kelas",
        },
      ].filter(Boolean)
    : [];

  const namaDepan = nama.trim().split(/\s+/)[0] || "";
  const terbanyak = Math.max(1, ...(perKelas ?? []).map((k) => k.siswa));

  return (
    <Shell
      nama={nama}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin"
      onLogout={handleLogout}
    >
      <h1 className="text-2xl font-semibold tracking-tight">
        {namaDepan ? `Halo, ${namaDepan}` : "Beranda"}
      </h1>
      <p className="mt-1 text-sm text-ink-2">
        Ringkasan data sekolah dan hal yang perlu kamu urus.
      </p>

      {pesan && (
        <p className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {pesan}
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: "Guru", v: data?.guru, Ikon: Users },
          { k: "Siswa", v: data?.siswa, Ikon: GraduationCap },
          { k: "Kelas", v: data?.kelas, Ikon: Building2 },
          { k: "Mata pelajaran", v: data?.mapel, Ikon: BookOpen },
        ].map((x) => (
          <div key={x.k} className="card flex items-center gap-3 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-ink">
              <x.Ikon size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs text-ink-2 sm:text-sm">{x.k}</p>
              <p className="num mt-0.5 text-2xl font-semibold leading-none">
                {x.v === undefined ? "--" : x.v}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <section>
          <h2 className="text-base font-semibold">Siswa per kelas</h2>
          <div className="card mt-3 p-4 sm:p-5">
            {!perKelas && <p className="text-sm text-ink-3">Memuat...</p>}
            {perKelas && perKelas.length === 0 && (
              <p className="text-sm text-ink-2">Belum ada kelas.</p>
            )}
            {perKelas && perKelas.length > 0 && (
              <>
                <div className="flex h-40 items-end gap-3 border-b border-line">
                  {perKelas.map((k) => (
                    <div
                      key={k.id}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                    >
                      <span className="num mb-1 text-xs font-medium">
                        {k.siswa}
                      </span>
                      <div
                        className="w-full max-w-11 rounded-t bg-accent"
                        style={{
                          height: `${(k.siswa / terbanyak) * 80}%`,
                          minHeight: 2,
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex gap-3">
                  {perKelas.map((k) => (
                    <span
                      key={k.id}
                      title={k.nama}
                      className="min-w-0 flex-1 truncate text-center text-[11px] text-ink-2"
                    >
                      {k.nama}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold">Perlu perhatian</h2>
          <ul className="mt-3 space-y-3">
            {!data && <li className="text-sm text-ink-3">Memuat...</li>}
            {data && perhatian.length === 0 && (
              <li className="card p-5 text-center">
                <p className="text-sm font-medium">Semua sudah rapi</p>
                <p className="mt-1 text-sm text-ink-2">
                  Tidak ada siswa tanpa kelas dan semua guru sudah punya jadwal.
                </p>
              </li>
            )}
            {perhatian.map((p) => {
              const item = p as {
                teks: string;
                detail: string;
                href: string;
                tombol: string;
              };
              return (
                <li
                  key={item.teks}
                  className="card flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-warn"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{item.teks}</p>
                      <p className="mt-0.5 text-sm text-ink-2">{item.detail}</p>
                    </div>
                  </div>
                  <Link
                    href={item.href}
                    className="btn min-h-9 shrink-0 px-3 text-[13px]"
                  >
                    {item.tombol}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
        <section>
          <h2 className="text-base font-semibold">Pertemuan terdekat</h2>
          <div className="card mt-3 divide-y divide-line">
            {!pertemuan && <p className="p-4 text-sm text-ink-3">Memuat...</p>}
            {pertemuan && rapatGagal && (
              <p className="p-4 text-sm text-danger">Gagal memuat pertemuan.</p>
            )}
            {pertemuan && !rapatGagal && pertemuan.length === 0 && (
              <p className="p-4 text-sm text-ink-2">
                Belum ada pertemuan terjadwal.
              </p>
            )}
            {pertemuan?.map((p) => {
              const label = labelWaktu(p.mulai);
              return (
                <div key={p.id} className="flex items-center gap-3 p-4">
                  <div className="w-11 shrink-0 text-center">
                    <p className="num text-lg font-semibold leading-none">
                      {new Date(p.mulai).getDate()}
                    </p>
                    <p className="mt-1 text-[11px] uppercase text-ink-3">
                      {new Date(p.mulai).toLocaleDateString("id-ID", {
                        month: "short",
                      })}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.judul}</p>
                    <p className="truncate text-xs text-ink-2">
                      {p.mapel}, {p.kelas} ·{" "}
                      {new Date(p.mulai).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <span
                    className={`pill shrink-0 ${
                      label === "Sedang berlangsung"
                        ? "pill-ok"
                        : label === "Hari ini"
                          ? "pill-warn"
                          : "pill-muted"
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="text-base font-semibold">Tugas terbaru</h2>
          <div className="card mt-3 divide-y divide-line">
            {!tugasBaru && <p className="p-4 text-sm text-ink-3">Memuat...</p>}
            {tugasBaru && tugasGagal && (
              <p className="p-4 text-sm text-danger">Gagal memuat tugas.</p>
            )}
            {tugasBaru && !tugasGagal && tugasBaru.length === 0 && (
              <p className="p-4 text-sm text-ink-2">Belum ada tugas.</p>
            )}
            {tugasBaru?.map((t) => {
              const lewat = new Date(t.deadline).getTime() < Date.now();
              return (
                <div key={t.id} className="flex items-center gap-3 p-4">
                  <FileText
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-accent-ink"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.judul}</p>
                    <p className="truncate text-xs text-ink-2">
                      {t.mapel}, {t.kelas}
                    </p>
                  </div>
                  <span
                    className={`pill shrink-0 ${lewat ? "pill-muted" : "pill-accent"}`}
                  >
                    {lewat ? "Ditutup" : "Deadline"}{" "}
                    {new Date(t.deadline).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Shell>
  );
}
