"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Guru = { id: string; nama: string };
type Kelas = { id: number; nama_kelas: string };
type Mapel = { id: number; nama_mapel: string };
type Pengajar = {
  id: number;
  teacher_id: string;
  class_id: number;
  subject_id: number;
};

const INPUT =
  "w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

export default function AturPengajarPage() {
  const router = useRouter();
  const [namaAdmin, setNamaAdmin] = useState("");
  const [guru, setGuru] = useState<Guru[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [daftar, setDaftar] = useState<Pengajar[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);

  const [guruId, setGuruId] = useState("");
  const [mapelId, setMapelId] = useState("");
  const [kelasDipilih, setKelasDipilih] = useState<number[]>([]);
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();

    const { data: g } = await supabase
      .from("profiles")
      .select("id, nama")
      .eq("role", "guru")
      .order("nama");
    setGuru(g ?? []);

    const { data: k } = await supabase
      .from("classes")
      .select("id, nama_kelas")
      .order("nama_kelas");
    setKelas(k ?? []);

    const { data: m } = await supabase
      .from("subjects")
      .select("id, nama_mapel")
      .order("nama_mapel");
    setMapel(m ?? []);

    const { data: t, error } = await supabase
      .from("teaching")
      .select("id, teacher_id, class_id, subject_id")
      .order("id");

    if (error) {
      setPesan("Gagal memuat data pengajar.");
      setMemuat(false);
      return;
    }
    setDaftar(t ?? []);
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

  const namaKelas = (id: number) =>
    kelas.find((k) => k.id === id)?.nama_kelas ?? "?";
  const namaMapel = (id: number) =>
    mapel.find((m) => m.id === id)?.nama_mapel ?? "?";

  function toggleKelas(id: number) {
    setKelasDipilih((lama) =>
      lama.includes(id) ? lama.filter((x) => x !== id) : [...lama, id],
    );
  }

  async function handleTambah(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");

    if (kelasDipilih.length === 0) {
      setPesan("Gagal: pilih minimal satu kelas.");
      return;
    }

    const sudahAda = new Set(
      daftar
        .filter(
          (t) => t.teacher_id === guruId && t.subject_id === Number(mapelId),
        )
        .map((t) => t.class_id),
    );
    const baru = kelasDipilih.filter((id) => !sudahAda.has(id));
    const dilewati = kelasDipilih.length - baru.length;

    if (baru.length === 0) {
      setPesan("Gagal: semua kombinasi itu sudah ada.");
      return;
    }

    setMenyimpan(true);
    const supabase = createClient();
    const { error } = await supabase.from("teaching").insert(
      baru.map((id) => ({
        teacher_id: guruId,
        class_id: id,
        subject_id: Number(mapelId),
      })),
    );
    setMenyimpan(false);

    if (error) {
      setPesan("Gagal menambah data pengajar.");
      return;
    }

    setPesan(
      dilewati > 0
        ? `${baru.length} jadwal ditambahkan, ${dilewati} dilewati karena sudah ada.`
        : `${baru.length} jadwal ditambahkan.`,
    );
    setKelasDipilih([]);
    setMapelId("");
    muatData();
  }

  async function handleHapus(t: Pengajar) {
    const label = `${namaMapel(t.subject_id)} di ${namaKelas(t.class_id)}`;
    if (
      !confirm(
        `Hapus jadwal ${label}? Tugas yang dibuat guru untuk jadwal ini ikut terhapus.`,
      )
    )
      return;

    const supabase = createClient();
    const { error } = await supabase.from("teaching").delete().eq("id", t.id);

    if (error) {
      setPesan("Gagal menghapus jadwal.");
      return;
    }

    setPesan(`Jadwal ${label} dihapus.`);
    muatData();
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const bisaIsi = guru.length > 0 && kelas.length > 0 && mapel.length > 0;

  return (
    <Shell
      nama={namaAdmin}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/pengajar"
      onLogout={handleLogout}
    >
      <h1 className="text-[30px] font-bold leading-tight tracking-tight">
        Atur pengajar
      </h1>
      <p className="mt-1 text-[15px] text-slate-600">
        Tentukan guru mengajar mapel apa di kelas mana. Guru hanya bisa membuat
        tugas untuk jadwal yang diatur di sini.
      </p>

      {!memuat && !bisaIsi && (
        <p className="mt-6 rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-5 text-sm text-slate-700">
          Form ini butuh minimal satu guru, satu kelas, dan satu mata pelajaran.
          Lengkapi dulu di menu Pengguna, Kelas, dan Mata pelajaran.
        </p>
      )}

      {bisaIsi && (
        <form
          onSubmit={handleTambah}
          className="mt-6 space-y-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
        >
          <h2 className="text-base font-bold">Tambah jadwal mengajar</h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="guru" className="text-sm font-bold">
                Guru
              </label>
              <select
                id="guru"
                value={guruId}
                onChange={(e) => setGuruId(e.target.value)}
                required
                className={INPUT}
              >
                <option value="">Pilih guru</option>
                {guru.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nama}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="mapel" className="text-sm font-bold">
                Mata pelajaran
              </label>
              <select
                id="mapel"
                value={mapelId}
                onChange={(e) => setMapelId(e.target.value)}
                required
                className={INPUT}
              >
                <option value="">Pilih mapel</option>
                {mapel.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nama_mapel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-sm font-bold">
              Kelas{" "}
              <span className="font-normal text-slate-500">
                (boleh pilih lebih dari satu)
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {kelas.map((k) => {
                const aktif = kelasDipilih.includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={aktif}
                    onClick={() => toggleKelas(k.id)}
                    className={`rounded-full border-2 border-[#0f172a] px-3.5 py-1 text-[13px] font-bold ${
                      aktif ? "bg-[#ffd23f]" : "bg-white"
                    }`}
                  >
                    {k.nama_kelas}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={menyimpan}
            className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fc4] px-5 py-2 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
          >
            {menyimpan ? "Menyimpan..." : "Tambah jadwal"}
          </button>
        </form>
      )}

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
        Jadwal per guru
        <span className="rounded-md border-2 border-[#0f172a] bg-[#e8ecff] px-2 text-sm">
          {memuat ? 0 : guru.length}
        </span>
      </h2>

      <ul className="mt-3 space-y-4">
        {memuat && <li className="text-sm text-slate-500">Memuat...</li>}
        {!memuat && guru.length === 0 && (
          <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center">
            <p className="font-bold">Belum ada akun guru</p>
            <p className="mt-1 text-sm text-slate-600">
              Buat akun guru lewat menu Pengguna, Tambah pengguna.
            </p>
          </li>
        )}
        {guru.map((g) => {
          const jadwal = daftar.filter((t) => t.teacher_id === g.id);
          return (
            <li
              key={g.id}
              className="rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-bold">{g.nama}</p>
                <span
                  className={`rounded-lg border-2 border-[#0f172a] px-2.5 py-1 text-xs font-bold ${
                    jadwal.length > 0
                      ? "bg-[#b8f2c8]"
                      : "bg-[#fff4d6] text-[#8a5200]"
                  }`}
                >
                  {jadwal.length > 0
                    ? `${jadwal.length} jadwal`
                    : "Belum ada jadwal"}
                </span>
              </div>

              {jadwal.length > 0 && (
                <ul className="mt-3 divide-y-2 divide-slate-200 border-t-2 border-slate-200">
                  {jadwal.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="rounded-md border-2 border-[#0f172a] bg-[#eef0ff] px-2 py-0.5 text-[12px] font-bold text-[#2f3fbf]">
                          {namaMapel(t.subject_id)}
                        </span>
                        <span className="rounded-md border-2 border-[#0f172a] bg-[#ffd23f] px-2 py-0.5 text-[12px] font-bold">
                          {namaKelas(t.class_id)}
                        </span>
                      </div>
                      <button
                        onClick={() => handleHapus(t)}
                        className="shrink-0 rounded-lg border-2 border-[#0f172a] bg-white px-3 py-1 text-[12px] font-bold text-[#c8372d] hover:bg-[#fbe4de]"
                      >
                        Hapus
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}
