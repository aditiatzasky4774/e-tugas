"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Mapel = {
  id: number;
  nama_mapel: string;
};

type Pemakaian = { kelas: number; guru: number };

const INPUT =
  "w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

export default function KelolaMapelPage() {
  const router = useRouter();
  const [namaAdmin, setNamaAdmin] = useState("");
  const [daftar, setDaftar] = useState<Mapel[]>([]);
  const [pakai, setPakai] = useState<Record<number, Pemakaian>>({});
  const [namaMapel, setNamaMapel] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("subjects")
      .select("id, nama_mapel")
      .order("nama_mapel");

    if (error) {
      setPesan("Gagal memuat data mata pelajaran.");
      setMemuat(false);
      return;
    }
    setDaftar(data ?? []);

    const { data: jadwal } = await supabase
      .from("teaching")
      .select("subject_id, class_id, teacher_id");

    const kelasPerMapel: Record<number, Set<number>> = {};
    const guruPerMapel: Record<number, Set<string>> = {};
    for (const j of jadwal ?? []) {
      (kelasPerMapel[j.subject_id] ??= new Set()).add(j.class_id);
      (guruPerMapel[j.subject_id] ??= new Set()).add(j.teacher_id);
    }

    const hasil: Record<number, Pemakaian> = {};
    for (const id of Object.keys(kelasPerMapel)) {
      const n = Number(id);
      hasil[n] = {
        kelas: kelasPerMapel[n].size,
        guru: guruPerMapel[n].size,
      };
    }
    setPakai(hasil);
    setMemuat(false);
  }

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

      setNamaAdmin(profile.nama);
      muatData();
    }

    mulai();
  }, [router]);

  async function handleTambah(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");

    const baru = namaMapel.trim();
    const sudahAda = daftar.some(
      (m) => m.nama_mapel.toLowerCase() === baru.toLowerCase(),
    );
    if (sudahAda) {
      setPesan(`Gagal: mata pelajaran "${baru}" sudah ada.`);
      return;
    }

    setMenyimpan(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("subjects")
      .insert({ nama_mapel: baru });
    setMenyimpan(false);

    if (error) {
      setPesan("Gagal menambah mata pelajaran.");
      return;
    }

    setPesan(`Mata pelajaran ${baru} berhasil ditambahkan.`);
    setNamaMapel("");
    muatData();
  }

  async function handleHapus(m: Mapel) {
    const p = pakai[m.id];
    const peringatan = p
      ? `Hapus ${m.nama_mapel}? Dipakai di ${p.kelas} kelas oleh ${p.guru} guru. Jadwal mengajar dan semua tugas mapel ini ikut terhapus.`
      : `Hapus ${m.nama_mapel}?`;
    if (!confirm(peringatan)) return;

    const supabase = createClient();
    const { error } = await supabase.from("subjects").delete().eq("id", m.id);

    if (error) {
      setPesan("Gagal menghapus mata pelajaran.");
      return;
    }

    setPesan(`${m.nama_mapel} dihapus.`);
    muatData();
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <Shell
      nama={namaAdmin}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/mapel"
      onLogout={handleLogout}
    >
      <h1 className="text-[30px] font-bold leading-tight tracking-tight">
        Mata pelajaran
      </h1>
      <p className="mt-1 text-[15px] text-slate-600">
        Daftar mapel yang bisa dipilih di menu Atur pengajar. Periksa ejaannya
        sebelum disimpan.
      </p>

      <form
        onSubmit={handleTambah}
        className="mt-6 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
      >
        <h2 className="text-base font-bold">Tambah mata pelajaran</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="space-y-1.5">
            <label htmlFor="nm" className="text-sm font-bold">
              Nama mata pelajaran
            </label>
            <input
              id="nm"
              placeholder="Contoh: Pemrograman Web"
              value={namaMapel}
              onChange={(e) => setNamaMapel(e.target.value)}
              required
              className={INPUT}
            />
          </div>
          <button
            type="submit"
            disabled={menyimpan}
            className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fc4] px-5 py-2 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
          >
            {menyimpan ? "Menyimpan..." : "Tambah"}
          </button>
        </div>
      </form>

      {pesan && (
        <p
          className={`mt-4 rounded-lg border-2 px-3 py-2 text-sm font-medium ${
            pesan.startsWith("Gagal")
              ? "border-[#c2371f] bg-[#fbe4de] text-[#c2371f]"
              : "border-[#1f7a4d] bg-[#d9f5e5] text-[#1f7a4d]"
          }`}
        >
          {pesan}
        </p>
      )}

      <h2 className="mt-8 flex items-center gap-2 text-lg font-bold">
        Daftar mata pelajaran
        <span className="rounded-md border-2 border-[#0f172a] bg-[#b8f2c8] px-2 text-sm">
          {memuat ? 0 : daftar.length}
        </span>
      </h2>

      <ul className="mt-3 space-y-3">
        {memuat && <li className="text-sm text-slate-500">Memuat...</li>}
        {!memuat && daftar.length === 0 && (
          <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center">
            <p className="font-bold">Belum ada mata pelajaran</p>
            <p className="mt-1 text-sm text-slate-600">
              Isi form di atas untuk menambah mapel pertama.
            </p>
          </li>
        )}
        {daftar.map((m) => {
          const p = pakai[m.id];
          return (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a]"
            >
              <p className="min-w-0 text-base font-bold leading-snug">
                {m.nama_mapel}
              </p>

              <div className="flex items-center gap-3">
                <span
                  className={`rounded-lg border-2 border-[#0f172a] px-2.5 py-1 text-xs font-bold ${
                    p
                      ? "bg-[#eef0ff] text-[#2f3fbf]"
                      : "bg-[#e5e7eb] text-[#374151]"
                  }`}
                >
                  {p ? `${p.kelas} kelas, ${p.guru} guru` : "Belum dipakai"}
                </span>
                <button
                  onClick={() => handleHapus(m)}
                  className="rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-2 text-[13px] font-bold text-[#c8372d] shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
                >
                  Hapus
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}
