"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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

const PINTASAN = [
  {
    href: "/admin/kelas",
    judul: "Kelas",
    isi: "Tambah atau hapus kelas dan tahun ajaran.",
    bg: "bg-[#ffd23f]",
  },
  {
    href: "/admin/mapel",
    judul: "Mata pelajaran",
    isi: "Kelola daftar mata pelajaran.",
    bg: "bg-[#b8f2c8]",
  },
  {
    href: "/admin/pengguna",
    judul: "Pengguna",
    isi: "Buat akun guru dan siswa, atur kelasnya.",
    bg: "bg-[#efe3ff]",
  },
  {
    href: "/admin/pengajar",
    judul: "Atur pengajar",
    isi: "Tentukan guru mengajar apa di kelas mana.",
    bg: "bg-[#e8ecff]",
  },
];

export default function AdminPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [data, setData] = useState<Ringkasan | null>(null);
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

  return (
    <Shell
      nama={nama}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin"
      onLogout={handleLogout}
    >
      <h1 className="text-[30px] font-bold leading-tight tracking-tight">
        {namaDepan ? `Halo, ${namaDepan}` : "Beranda"}
      </h1>
      <p className="mt-1 text-[15px] text-slate-600">
        Ringkasan data sekolah dan hal yang perlu kamu urus.
      </p>

      {pesan && (
        <p className="mt-4 rounded-lg border-2 border-[#c2371f] bg-[#fbe4de] px-3 py-2 text-sm font-medium text-[#c2371f]">
          {pesan}
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[
          { k: "Guru", v: data?.guru, bg: "bg-[#ffd23f]" },
          { k: "Siswa", v: data?.siswa, bg: "bg-[#b8f2c8]" },
          { k: "Kelas", v: data?.kelas, bg: "bg-[#efe3ff]" },
          { k: "Mata pelajaran", v: data?.mapel, bg: "bg-[#e8ecff]" },
        ].map((x) => (
          <div
            key={x.k}
            className={`rounded-2xl border-[3px] border-[#0f172a] p-4 shadow-[4px_4px_0_#0f172a] sm:p-5 ${x.bg}`}
          >
            <p className="text-xs font-bold text-[#0f172a]/70 sm:text-[13px]">
              {x.k}
            </p>
            <p className="mt-2 font-mono text-[32px] font-bold leading-none tabular-nums">
              {x.v === undefined ? "--" : x.v}
            </p>
          </div>
        ))}
      </div>

      <section className="mt-8">
        <h2 className="text-lg font-bold">Perlu perhatian</h2>
        <ul className="mt-3 space-y-3">
          {!data && <li className="text-sm text-slate-500">Memuat...</li>}
          {data && perhatian.length === 0 && (
            <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-5 text-center">
              <p className="font-bold">Semua sudah rapi</p>
              <p className="mt-1 text-sm text-slate-600">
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
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[3px] border-[#0f172a] bg-[#fff4d6] p-4 shadow-[4px_4px_0_#0f172a]"
              >
                <div className="min-w-0">
                  <p className="font-bold">{item.teks}</p>
                  <p className="mt-0.5 text-sm text-slate-700">{item.detail}</p>
                </div>
                <Link
                  href={item.href}
                  className="shrink-0 rounded-xl border-2 border-[#0f172a] bg-white px-4 py-2 text-[13px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                >
                  {item.tombol}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-bold">Menu cepat</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4">
          {PINTASAN.map((p) => (
            <Link
              key={p.href}
              href={p.href}
              className="group rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] transition hover:-translate-y-px sm:p-5"
            >
              <span
                className={`inline-block rounded-md border-2 border-[#0f172a] px-2.5 py-0.5 text-[13px] font-bold ${p.bg}`}
              >
                {p.judul}
              </span>
              <p className="mt-2 text-sm text-slate-700">{p.isi}</p>
              <p className="mt-3 text-[13px] font-bold text-[#2f3fc4]">
                Buka &rarr;
              </p>
            </Link>
          ))}
        </div>
      </section>
    </Shell>
  );
}
