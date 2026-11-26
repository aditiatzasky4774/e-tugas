"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Kelas = {
  id: number;
  nama_kelas: string;
  tahun_ajaran: string | null;
};

type SiswaKelas = {
  id: string;
  nama: string;
  class_id: number;
  aktif: boolean;
};

const TOMBOL_KECIL = "btn min-h-9 px-3 text-[13px]";

const URUTAN_TINGKAT = ["X", "XI", "XII", "Lainnya"];

// Menebak tingkat dari awal nama: "XI RPL A" -> "XI", "x rpl" -> "X", "12 TKJ" -> "XII"
function tingkatDari(nama: string) {
  const m = nama
    .trim()
    .toUpperCase()
    .match(/^(XII|XI|X|12|11|10)(?![A-Z0-9])/);
  if (!m) return "Lainnya";
  const peta: Record<string, string> = { "12": "XII", "11": "XI", "10": "X" };
  return peta[m[1]] ?? m[1];
}

export default function KelolaKelasPage() {
  const router = useRouter();
  const [namaAdmin, setNamaAdmin] = useState("");
  const [daftar, setDaftar] = useState<Kelas[]>([]);
  const [jumlahSiswa, setJumlahSiswa] = useState<Record<number, number>>({});
  const [siswaPerKelas, setSiswaPerKelas] = useState<
    Record<number, SiswaKelas[]>
  >({});
  const [bukaId, setBukaId] = useState<number | null>(null);
  const [kodeMap, setKodeMap] = useState<Record<number, string>>({});
  const [ubahId, setUbahId] = useState<number | null>(null);
  const [kodeInput, setKodeInput] = useState("");
  const [salinId, setSalinId] = useState<number | null>(null);
  const [namaKelas, setNamaKelas] = useState("");
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();

    const { data, error } = await supabase
      .from("classes")
      .select("id, nama_kelas, tahun_ajaran")
      .order("nama_kelas");

    if (error) {
      setPesan("Gagal memuat data kelas.");
      setMemuat(false);
      return;
    }
    setDaftar(data ?? []);

    const { data: siswa } = await supabase
      .from("profiles")
      .select("id, nama, class_id, aktif")
      .eq("role", "siswa")
      .not("class_id", "is", null)
      .order("nama");

    const hitungan: Record<number, number> = {};
    const perKelas: Record<number, SiswaKelas[]> = {};
    for (const s of (siswa ?? []) as SiswaKelas[]) {
      hitungan[s.class_id] = (hitungan[s.class_id] ?? 0) + 1;
      (perKelas[s.class_id] ??= []).push(s);
    }
    setJumlahSiswa(hitungan);
    setSiswaPerKelas(perKelas);

    const { data: kd } = await supabase
      .from("class_codes")
      .select("class_id, kode");
    const peta: Record<number, string> = {};
    for (const r of kd ?? []) peta[r.class_id] = r.kode;
    setKodeMap(peta);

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
    setMenyimpan(true);

    const supabase = createClient();
    const { error } = await supabase.from("classes").insert({
      nama_kelas: namaKelas.trim(),
      tahun_ajaran: tahunAjaran.trim() || null,
    });

    setMenyimpan(false);

    if (error) {
      setPesan("Gagal menambah kelas.");
      return;
    }

    setPesan(`Kelas ${namaKelas.trim()} berhasil ditambahkan.`);
    setNamaKelas("");
    setTahunAjaran("");
    muatData();
  }

  async function handleHapus(k: Kelas) {
    const n = jumlahSiswa[k.id] ?? 0;
    const peringatan =
      n > 0
        ? `Hapus kelas ${k.nama_kelas}? ${n} siswa akan kehilangan kelasnya. Jadwal mengajar dan semua tugas kelas ini juga ikut terhapus.`
        : `Hapus kelas ${k.nama_kelas}? Jadwal mengajar dan tugas kelas ini ikut terhapus.`;
    if (!confirm(peringatan)) return;

    const supabase = createClient();
    const { error } = await supabase.from("classes").delete().eq("id", k.id);

    if (error) {
      setPesan("Gagal menghapus kelas.");
      return;
    }

    setPesan(`Kelas ${k.nama_kelas} dihapus.`);
    muatData();
  }

  async function handleSalin(k: Kelas) {
    const kode = kodeMap[k.id];
    if (!kode) return;
    try {
      await navigator.clipboard.writeText(kode);
      setSalinId(k.id);
      setTimeout(() => setSalinId(null), 1800);
    } catch {
      setPesan("Gagal menyalin. Salin kodenya secara manual.");
    }
  }

  async function handleAcak(k: Kelas) {
    if (
      !confirm(
        `Buat kode baru untuk ${k.nama_kelas}? Kode lama langsung tidak berlaku. Siswa yang sudah bergabung tidak terpengaruh.`,
      )
    )
      return;

    setPesan("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("regen_kode", {
      p_class_id: k.id,
    });

    if (error || !data) {
      setPesan("Gagal membuat kode baru.");
      return;
    }

    setPesan(`Kode baru untuk ${k.nama_kelas} sudah dibuat.`);
    muatData();
  }

  async function handleSimpanKode(k: Kelas) {
    setPesan("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("set_kode", {
      p_class_id: k.id,
      p_kode: kodeInput,
    });

    if (error) {
      setPesan("Gagal mengubah kode.");
      return;
    }

    const teks: Record<string, string> = {
      panjang: "Gagal: kode harus 8 sampai 12 huruf atau angka.",
      dipakai: "Gagal: kode itu sudah dipakai kelas lain.",
      tidak_boleh: "Gagal: hanya admin yang boleh mengubah kode.",
    };

    if (data !== "ok") {
      setPesan(teks[data as string] ?? "Gagal mengubah kode.");
      return;
    }

    setPesan(`Kode ${k.nama_kelas} berhasil diubah.`);
    setUbahId(null);
    setKodeInput("");
    muatData();
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const tersusun = [...daftar].sort((a, b) => {
    const selisih =
      URUTAN_TINGKAT.indexOf(tingkatDari(a.nama_kelas)) -
      URUTAN_TINGKAT.indexOf(tingkatDari(b.nama_kelas));
    return selisih !== 0
      ? selisih
      : a.nama_kelas.localeCompare(b.nama_kelas, "id");
  });

  const jumlahTingkat: Record<string, number> = {};
  for (const k of tersusun) {
    const t = tingkatDari(k.nama_kelas);
    jumlahTingkat[t] = (jumlahTingkat[t] ?? 0) + 1;
  }

  return (
    <Shell
      nama={namaAdmin}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/kelas"
      onLogout={handleLogout}
    >
      <h1 className="text-2xl font-semibold tracking-tight">Kelas</h1>
      <p className="mt-1 text-sm text-ink-2">
        Setiap kelas punya kode. Siswa masuk ke kelasnya dengan kode itu setelah
        login dengan Google.
      </p>

      <form onSubmit={handleTambah} className="card mt-6 p-4 sm:p-5">
        <h2 className="text-base font-semibold">Tambah kelas</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
          <div className="space-y-1.5">
            <label htmlFor="nk" className="text-sm font-medium">
              Nama kelas
            </label>
            <input
              id="nk"
              placeholder="Contoh: XI RPL 1"
              value={namaKelas}
              onChange={(e) => setNamaKelas(e.target.value)}
              required
              className="input"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ta" className="text-sm font-medium">
              Tahun ajaran
            </label>
            <input
              id="ta"
              placeholder="2026/2027"
              value={tahunAjaran}
              onChange={(e) => setTahunAjaran(e.target.value)}
              className="input"
            />
          </div>
          <button
            type="submit"
            disabled={menyimpan}
            className="btn btn-primary"
          >
            {menyimpan ? "Menyimpan..." : "Tambah"}
          </button>
        </div>
      </form>

      {pesan && (
        <p
          className={`mt-4 rounded-lg px-3 py-2 text-sm ${
            pesan.startsWith("Gagal")
              ? "bg-danger-soft text-danger"
              : "bg-ok-soft text-ok"
          }`}
        >
          {pesan}
        </p>
      )}

      <h2 className="mt-8 flex items-center gap-2 text-base font-semibold">
        Daftar kelas
        <span className="pill pill-muted num">
          {memuat ? 0 : daftar.length}
        </span>
      </h2>

      <ul className="mt-3 space-y-3">
        {memuat && <li className="text-sm text-ink-3">Memuat...</li>}
        {!memuat && daftar.length === 0 && (
          <li className="card p-6 text-center">
            <p className="text-sm font-medium">Belum ada kelas</p>
            <p className="mt-1 text-sm text-ink-2">
              Isi form di atas untuk membuat kelas pertama.
            </p>
          </li>
        )}
        {tersusun.map((k, i) => {
          const n = jumlahSiswa[k.id] ?? 0;
          const kode = kodeMap[k.id];
          const mengubah = ubahId === k.id;
          const daftarSiswa = siswaPerKelas[k.id] ?? [];
          const terbuka = bukaId === k.id;
          const tingkat = tingkatDari(k.nama_kelas);
          const awalKelompok =
            i === 0 || tingkatDari(tersusun[i - 1].nama_kelas) !== tingkat;

          return (
            <Fragment key={k.id}>
              {awalKelompok && (
                <li
                  className={`flex items-center gap-3 ${i === 0 ? "" : "pt-3"}`}
                >
                  <h3 className="text-sm font-semibold">
                    {tingkat === "Lainnya" ? "Lainnya" : `Kelas ${tingkat}`}
                  </h3>
                  <span className="pill pill-muted num">
                    {jumlahTingkat[tingkat]}
                  </span>
                  <span className="h-px flex-1 bg-line" />
                </li>
              )}
              <li className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-medium leading-snug">
                      {k.nama_kelas}
                    </p>
                    <p className="mt-0.5 text-sm text-ink-2">
                      {k.tahun_ajaran
                        ? `Tahun ajaran ${k.tahun_ajaran}`
                        : "Tahun ajaran belum diisi"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`pill num ${n > 0 ? "pill-ok" : "pill-muted"}`}
                    >
                      {n > 0 ? `${n} siswa` : "Belum ada siswa"}
                    </span>

                    <button
                      onClick={() => setBukaId(terbuka ? null : k.id)}
                      aria-expanded={terbuka}
                      className={`${TOMBOL_KECIL} ${terbuka ? "bg-accent-soft" : ""}`}
                    >
                      {terbuka ? "Tutup" : "Lihat siswa"}
                    </button>

                    <button
                      onClick={() => handleHapus(k)}
                      className="btn min-h-9 px-3 text-[13px] text-danger"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                <div className="mt-4 border-t border-line pt-4">
                  <p className="text-xs text-ink-3">Kode kelas</p>

                  {!mengubah && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="num rounded-lg bg-surface-2 px-3 py-1.5 text-base font-semibold tracking-widest">
                        {kode ?? "--------"}
                      </span>
                      <button
                        onClick={() => handleSalin(k)}
                        disabled={!kode}
                        className={TOMBOL_KECIL}
                      >
                        {salinId === k.id ? "Tersalin" : "Salin"}
                      </button>
                      <button
                        onClick={() => handleAcak(k)}
                        className={TOMBOL_KECIL}
                      >
                        Acak baru
                      </button>
                      <button
                        onClick={() => {
                          setUbahId(k.id);
                          setKodeInput(kode ?? "");
                        }}
                        className={TOMBOL_KECIL}
                      >
                        Ubah sendiri
                      </button>
                    </div>
                  )}

                  {mengubah && (
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={kodeInput}
                          onChange={(e) =>
                            setKodeInput(
                              e.target.value
                                .toUpperCase()
                                .replace(/[^A-Z0-9]/g, ""),
                            )
                          }
                          maxLength={12}
                          autoFocus
                          aria-label="Kode kelas baru"
                          placeholder="8 sampai 12 huruf atau angka"
                          className="input num w-[260px] tracking-widest"
                        />
                        <button
                          onClick={() => handleSimpanKode(k)}
                          className={`${TOMBOL_KECIL} btn-primary`}
                        >
                          Simpan
                        </button>
                        <button
                          onClick={() => {
                            setUbahId(null);
                            setKodeInput("");
                          }}
                          className={TOMBOL_KECIL}
                        >
                          Batal
                        </button>
                      </div>
                      <p className="text-xs text-ink-3">
                        Hindari kode yang mudah ditebak, misalnya nama kelas
                        saja. Siswa yang sudah bergabung tidak terpengaruh.
                      </p>
                    </div>
                  )}
                </div>

                {terbuka && (
                  <div className="mt-4 border-t border-line pt-4">
                    <p className="text-xs text-ink-3">Siswa di kelas ini</p>
                    {daftarSiswa.length === 0 ? (
                      <p className="mt-2 text-sm text-ink-2">
                        Belum ada siswa di kelas ini.
                      </p>
                    ) : (
                      <ul className="mt-2 max-h-60 divide-y divide-line overflow-y-auto overscroll-contain rounded-lg bg-surface-2 px-3">
                        {daftarSiswa.map((s, i) => (
                          <li
                            key={s.id}
                            className="flex items-center justify-between gap-3 py-2 text-sm"
                          >
                            <span className="min-w-0 truncate">
                              <span className="num mr-2 text-ink-3">
                                {i + 1}.
                              </span>
                              {s.nama}
                            </span>
                            {!s.aktif && (
                              <span className="pill pill-muted">Nonaktif</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {daftarSiswa.length > 6 && (
                      <p className="mt-2 text-xs text-ink-3">
                        Gulir untuk melihat semua {daftarSiswa.length} siswa.
                      </p>
                    )}
                  </div>
                )}
              </li>
            </Fragment>
          );
        })}
      </ul>
    </Shell>
  );
}
