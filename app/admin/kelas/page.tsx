"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Kelas = {
  id: number;
  nama_kelas: string;
  tahun_ajaran: string | null;
};

const INPUT =
  "w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

const TOMBOL_KECIL =
  "rounded-lg border-2 border-[#0f172a] bg-white px-3 py-1 text-[12px] font-bold hover:bg-[#f6f4ee]";

export default function KelolaKelasPage() {
  const router = useRouter();
  const [namaAdmin, setNamaAdmin] = useState("");
  const [daftar, setDaftar] = useState<Kelas[]>([]);
  const [jumlahSiswa, setJumlahSiswa] = useState<Record<number, number>>({});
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
      .select("class_id")
      .eq("role", "siswa")
      .not("class_id", "is", null);

    const hitungan: Record<number, number> = {};
    for (const s of siswa ?? []) {
      const id = s.class_id as number;
      hitungan[id] = (hitungan[id] ?? 0) + 1;
    }
    setJumlahSiswa(hitungan);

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

  return (
    <Shell
      nama={namaAdmin}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/kelas"
      onLogout={handleLogout}
    >
      <h1 className="text-[30px] font-bold leading-tight tracking-tight">
        Kelas
      </h1>
      <p className="mt-1 text-[15px] text-slate-600">
        Setiap kelas punya kode. Siswa masuk ke kelasnya dengan kode itu setelah
        login dengan Google.
      </p>

      <form
        onSubmit={handleTambah}
        className="mt-6 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
      >
        <h2 className="text-base font-bold">Tambah kelas</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end">
          <div className="space-y-1.5">
            <label htmlFor="nk" className="text-sm font-bold">
              Nama kelas
            </label>
            <input
              id="nk"
              placeholder="Contoh: XI RPL 1"
              value={namaKelas}
              onChange={(e) => setNamaKelas(e.target.value)}
              required
              className={INPUT}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="ta" className="text-sm font-bold">
              Tahun ajaran
            </label>
            <input
              id="ta"
              placeholder="2026/2027"
              value={tahunAjaran}
              onChange={(e) => setTahunAjaran(e.target.value)}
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
        Daftar kelas
        <span className="rounded-md border-2 border-[#0f172a] bg-[#efe3ff] px-2 text-sm">
          {memuat ? 0 : daftar.length}
        </span>
      </h2>

      <ul className="mt-3 space-y-4">
        {memuat && <li className="text-sm text-slate-500">Memuat...</li>}
        {!memuat && daftar.length === 0 && (
          <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center">
            <p className="font-bold">Belum ada kelas</p>
            <p className="mt-1 text-sm text-slate-600">
              Isi form di atas untuk membuat kelas pertama.
            </p>
          </li>
        )}
        {daftar.map((k) => {
          const n = jumlahSiswa[k.id] ?? 0;
          const kode = kodeMap[k.id];
          const mengubah = ubahId === k.id;

          return (
            <li
              key={k.id}
              className="rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-bold leading-snug">
                    {k.nama_kelas}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {k.tahun_ajaran
                      ? `Tahun ajaran ${k.tahun_ajaran}`
                      : "Tahun ajaran belum diisi"}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-lg border-2 border-[#0f172a] px-2.5 py-1 text-xs font-bold ${
                      n > 0 ? "bg-[#b8f2c8]" : "bg-[#e5e7eb] text-[#374151]"
                    }`}
                  >
                    {n > 0 ? `${n} siswa` : "Belum ada siswa"}
                  </span>
                  <button
                    onClick={() => handleHapus(k)}
                    className="rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-2 text-[13px] font-bold text-[#c8372d] shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              <div className="mt-4 border-t-2 border-slate-200 pt-4">
                <p className="text-xs font-bold text-slate-600">Kode kelas</p>

                {!mengubah && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-xl border-2 border-[#0f172a] bg-[#ffd23f] px-4 py-1.5 font-mono text-[18px] font-bold tracking-widest">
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
                        className="w-[260px] rounded-xl border-2 border-[#0f172a] bg-white px-3 py-1.5 font-mono text-[16px] font-bold tracking-widest outline-none focus:shadow-[3px_3px_0_#2f3fc4]"
                      />
                      <button
                        onClick={() => handleSimpanKode(k)}
                        className="rounded-lg border-2 border-[#0f172a] bg-[#2f3fc4] px-3.5 py-1.5 text-[13px] font-bold text-white"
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
                    <p className="text-xs text-slate-600">
                      Hindari kode yang mudah ditebak, misalnya nama kelas saja.
                      Siswa yang sudah bergabung tidak terpengaruh.
                    </p>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}
