"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Profile = {
  id: string;
  nama: string;
  role: "admin" | "guru" | "siswa";
  class_id: number | null;
  aktif: boolean;
};

type Kelas = {
  id: number;
  nama_kelas: string;
};

type Akun = {
  email: string;
  provider: string;
  dibuat: string;
  terakhir: string | null;
};

type Detail = {
  siswa?: {
    totalTugas: number;
    terkumpul: number;
    dinilai: number;
    telat: number;
    rata: number | null;
  };
  guru?: {
    jadwal: { mapel: string; kelas: string }[];
    jumlahTugas: number;
    jumlahPertemuan: number;
  };
  admin?: boolean;
};

type Filter = "semua" | Profile["role"] | "nonaktif";

const PER_HALAMAN = 10;

const KOLOM_JUDUL =
  "hidden grid-cols-[minmax(0,1fr)_110px_150px_340px] gap-3 border-b-2 border-[#0f172a] bg-[#f6f4ee] px-4 py-2.5 text-xs font-bold text-slate-600 sm:grid";
const KOLOM_BARIS =
  "grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_110px_150px_340px] sm:items-center sm:gap-3";

const INPUT =
  "w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-1.5 text-[14px] outline-none focus:shadow-[3px_3px_0_#2f3fc4] disabled:bg-slate-100 disabled:text-slate-500";

const TOMBOL =
  "rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-1.5 text-[14px] font-bold transition hover:bg-[#f6f4ee] disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-300 disabled:hover:bg-white";

const WARNA_PERAN: Record<Profile["role"], string> = {
  admin: "bg-[#ffd23f]",
  guru: "bg-[#eef0ff]",
  siswa: "bg-[#b8f2c8]",
};

const FILTER: { nilai: Filter; label: string }[] = [
  { nilai: "semua", label: "Semua" },
  { nilai: "admin", label: "Admin" },
  { nilai: "guru", label: "Guru" },
  { nilai: "siswa", label: "Siswa" },
  { nilai: "nonaktif", label: "Nonaktif" },
];

function tanggal(iso: string | null) {
  if (!iso) return "Belum pernah";
  return new Date(iso).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function Baris({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-bold text-slate-500">{k}</p>
      <p className="mt-0.5 break-words text-sm font-bold">{v}</p>
    </div>
  );
}

export default function KelolaPenggunaPage() {
  const router = useRouter();
  const [namaSaya, setNamaSaya] = useState("");
  const [daftar, setDaftar] = useState<Profile[]>([]);
  const [asli, setAsli] = useState<Profile[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [akun, setAkun] = useState<Record<string, Akun>>({});
  const [myId, setMyId] = useState("");
  const [pesan, setPesan] = useState("");
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState<Filter>("semua");
  const [halaman, setHalaman] = useState(1);
  const [memuat, setMemuat] = useState(true);
  const [terbuka, setTerbuka] = useState<string | null>(null);
  const [detail, setDetail] = useState<Record<string, Detail>>({});
  const [memuatDetail, setMemuatDetail] = useState(false);
  const [salinId, setSalinId] = useState<string | null>(null);

  async function tokenSesi() {
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token ?? "";
  }

  async function muatAkun() {
    const token = await tokenSesi();
    const res = await fetch("/api/admin/users", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const hasil = (await res.json()) as {
      users: (Akun & { id: string })[];
    };
    const peta: Record<string, Akun> = {};
    for (const u of hasil.users) {
      peta[u.id] = {
        email: u.email,
        provider: u.provider,
        dibuat: u.dibuat,
        terakhir: u.terakhir,
      };
    }
    setAkun(peta);
  }

  async function muatData() {
    const supabase = createClient();

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("id, nama, role, class_id, aktif")
      .order("nama");

    if (error) {
      setPesan("Gagal memuat data pengguna.");
      setMemuat(false);
      return;
    }
    const rows = (profiles as Profile[]) ?? [];
    setDaftar(rows);
    setAsli(rows);

    const { data: classes } = await supabase
      .from("classes")
      .select("id, nama_kelas")
      .order("nama_kelas");
    setKelas(classes ?? []);
    setMemuat(false);
    muatAkun();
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

      setNamaSaya(profile.nama);
      setMyId(user.id);
      muatData();
    }

    mulai();
  }, [router]);

  function ubah(id: string, perubahan: Partial<Profile>) {
    setDaftar((lama) =>
      lama.map((p) => (p.id === id ? { ...p, ...perubahan } : p))
    );
  }

  function berubah(p: Profile) {
    const a = asli.find((x) => x.id === p.id);
    return !!a && (a.nama !== p.nama || a.class_id !== p.class_id);
  }

  async function kirimKeServer(
    metode: "PATCH" | "DELETE",
    body: Record<string, unknown>
  ) {
    const token = await tokenSesi();
    const res = await fetch("/api/admin/users", {
      method: metode,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    const hasil = await res.json();
    return { ok: res.ok, error: hasil.error as string | undefined };
  }

  async function handleDetail(p: Profile) {
    if (terbuka === p.id) {
      setTerbuka(null);
      return;
    }
    setTerbuka(p.id);
    setDetail((lama) => {
      if (lama[p.id]) return lama;
      return lama;
    });
    if (detail[p.id]) return;

    setMemuatDetail(true);
    const token = await tokenSesi();
    const res = await fetch(`/api/admin/users?id=${p.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    setMemuatDetail(false);

    if (!res.ok) {
      setPesan("Gagal memuat detail pengguna.");
      return;
    }
    const hasil = (await res.json()) as Detail;
    setDetail((lama) => ({ ...lama, [p.id]: hasil }));
  }

  async function handleSalin(id: string, email: string) {
    try {
      await navigator.clipboard.writeText(email);
      setSalinId(id);
      setTimeout(() => setSalinId(null), 1800);
    } catch {
      setPesan("Gagal menyalin email. Salin secara manual.");
    }
  }

  async function handleSimpan(p: Profile) {
    setPesan("");

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        nama: p.nama.trim(),
        class_id: p.role === "siswa" ? p.class_id : null,
      })
      .eq("id", p.id);

    if (error) {
      setPesan(`Gagal menyimpan ${p.nama}.`);
      return;
    }

    setDetail((lama) => {
      const baru = { ...lama };
      delete baru[p.id];
      return baru;
    });
    setPesan(`Data ${p.nama} berhasil disimpan.`);
    muatData();
  }

  async function handleToggleAktif(p: Profile) {
    const nonaktifkan = p.aktif;
    const teks = nonaktifkan
      ? `Nonaktifkan ${p.nama}? Dia tidak bisa login lagi${
          p.role === "siswa" ? " dan dikeluarkan dari kelasnya" : ""
        }. Jawaban dan nilainya tetap tersimpan, dan akunnya bisa diaktifkan lagi.`
      : `Aktifkan kembali ${p.nama}?${
          p.role === "siswa"
            ? " Dia perlu memasukkan kode kelas lagi, atau kamu masukkan ke kelas dari daftar ini."
            : ""
        }`;
    if (!confirm(teks)) return;

    setPesan("");
    const hasil = await kirimKeServer("PATCH", {
      id: p.id,
      aktif: !nonaktifkan,
    });

    if (!hasil.ok) {
      setPesan(`Gagal: ${hasil.error ?? "tidak bisa mengubah status akun."}`);
      return;
    }

    setPesan(
      nonaktifkan
        ? `Akun ${p.nama} dinonaktifkan.`
        : `Akun ${p.nama} diaktifkan kembali.`
    );
    muatData();
  }

  async function handleHapus(p: Profile) {
    const peringatan =
      p.role === "siswa"
        ? `Hapus akun ${p.nama}? Semua jawaban dan nilai siswa ini ikut terhapus dan tidak bisa dikembalikan. Kalau datanya masih perlu diarsip, pilih Nonaktifkan saja.`
        : p.role === "guru"
          ? `Hapus akun ${p.nama}? Jadwal mengajarnya dan emailnya di daftar Email guru ikut terhapus. Penghapusan ditolak kalau guru ini masih punya tugas.`
          : `Hapus akun admin ${p.nama}? Akun ini tidak bisa dikembalikan.`;
    if (!confirm(peringatan)) return;

    setPesan("");
    const hasil = await kirimKeServer("DELETE", { id: p.id });

    if (!hasil.ok) {
      setPesan(`Gagal: ${hasil.error ?? "tidak bisa menghapus akun."}`);
      return;
    }

    setPesan(`Akun ${p.nama} dihapus.`);
    setTerbuka(null);
    muatData();
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const kata = cari.trim().toLowerCase();
  const terfilter = daftar.filter((p) => {
    const namaAsli = asli.find((x) => x.id === p.id)?.nama ?? p.nama;
    const emailnya = akun[p.id]?.email.toLowerCase() ?? "";
    const cocokPeran =
      filter === "nonaktif"
        ? !p.aktif
        : p.aktif && (filter === "semua" || p.role === filter);
    const cocokCari =
      namaAsli.toLowerCase().includes(kata) || emailnya.includes(kata);
    return cocokPeran && cocokCari;
  });

  const totalHalaman = Math.max(1, Math.ceil(terfilter.length / PER_HALAMAN));
  const halamanAman = Math.min(halaman, totalHalaman);
  const mulaiIndeks = (halamanAman - 1) * PER_HALAMAN;
  const tampil = terfilter.slice(mulaiIndeks, mulaiIndeks + PER_HALAMAN);

  const jumlah = (f: Filter) =>
    f === "nonaktif"
      ? daftar.filter((p) => !p.aktif).length
      : f === "semua"
        ? daftar.filter((p) => p.aktif).length
        : daftar.filter((p) => p.aktif && p.role === f).length;

  const namaKelas = (id: number | null) =>
    id ? (kelas.find((k) => k.id === id)?.nama_kelas ?? "?") : "Belum ada kelas";

  function panelDetail(p: Profile) {
    const a = akun[p.id];
    const d = detail[p.id];

    return (
      <div className="mt-2 rounded-xl border-2 border-[#0f172a] bg-[#f6f4ee] p-4 sm:col-span-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Baris k="Email" v={a?.email || "Memuat..."} />
          <Baris
            k="Cara masuk"
            v={
              a
                ? a.provider === "google"
                  ? "Google"
                  : "Email dan password"
                : "Memuat..."
            }
          />
          <Baris k="Terdaftar" v={a ? tanggal(a.dibuat) : "Memuat..."} />
          <Baris k="Terakhir masuk" v={a ? tanggal(a.terakhir) : "Memuat..."} />
          <Baris k="Status" v={p.aktif ? "Aktif" : "Nonaktif"} />
          {p.role === "siswa" && (
            <Baris k="Kelas" v={namaKelas(p.class_id)} />
          )}
        </div>

        <div className="mt-4 border-t-2 border-slate-300 pt-4">
          {memuatDetail && !d && (
            <p className="text-sm text-slate-600">Memuat detail...</p>
          )}

          {d?.siswa && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <Baris k="Tugas di kelasnya" v={String(d.siswa.totalTugas)} />
              <Baris k="Dikumpulkan" v={String(d.siswa.terkumpul)} />
              <Baris k="Terlambat" v={String(d.siswa.telat)} />
              <Baris k="Sudah dinilai" v={String(d.siswa.dinilai)} />
              <Baris
                k="Rata-rata nilai"
                v={d.siswa.rata === null ? "--" : String(d.siswa.rata)}
              />
            </div>
          )}

          {d?.guru && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Baris k="Jadwal mengajar" v={String(d.guru.jadwal.length)} />
                <Baris k="Tugas dibuat" v={String(d.guru.jumlahTugas)} />
                <Baris
                  k="Pertemuan dijadwalkan"
                  v={String(d.guru.jumlahPertemuan)}
                />
              </div>
              {d.guru.jadwal.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Belum punya jadwal mengajar. Atur di menu Atur pengajar.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {d.guru.jadwal.map((j, i) => (
                    <span
                      key={i}
                      className="rounded-md border-2 border-[#0f172a] bg-white px-2 py-0.5 text-[12px] font-bold"
                    >
                      {j.mapel}, {j.kelas}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {d?.admin && (
            <p className="text-sm text-slate-600">
              Akun admin punya akses penuh untuk mengelola sekolah.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <Shell
      nama={namaSaya}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/pengguna"
      onLogout={handleLogout}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-[30px] font-bold leading-tight tracking-tight">
            Pengguna
          </h1>
          <p className="mt-1 text-[15px] text-slate-600">
            Peran ditentukan saat akun dibuat. Di sini kamu bisa melihat email
            dan aktivitas, mengubah nama, memasukkan siswa ke kelas, dan
            menonaktifkan akun yang tidak lagi dipakai.
          </p>
        </div>
        <Link
          href="/admin/pengguna/baru"
          className="shrink-0 self-start whitespace-nowrap rounded-xl border-2 border-[#0f172a] bg-[#ffd23f] px-5 py-2 text-[15px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
        >
          Tambah pengguna
        </Link>
      </div>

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

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          value={cari}
          onChange={(e) => {
            setCari(e.target.value);
            setHalaman(1);
          }}
          placeholder="Cari nama atau email..."
          aria-label="Cari nama atau email pengguna"
          className={`${INPUT} max-w-[280px]`}
        />
        <div className="flex flex-wrap gap-2">
          {FILTER.map((f) => (
            <button
              key={f.nilai}
              onClick={() => {
                setFilter(f.nilai);
                setHalaman(1);
              }}
              className={`rounded-full border-2 border-[#0f172a] px-3.5 py-1 text-[13px] font-bold ${
                filter === f.nilai ? "bg-[#ffd23f]" : "bg-white"
              }`}
            >
              {f.label}{" "}
              <span className="font-mono tabular-nums">{jumlah(f.nilai)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border-[3px] border-[#0f172a] bg-white shadow-[4px_4px_0_#0f172a]">
        <div className={KOLOM_JUDUL}>
          <span>Nama dan email</span>
          <span>Peran</span>
          <span>Kelas</span>
          <span />
        </div>

        {memuat && (
          <p className="px-4 py-6 text-center text-sm text-slate-600">
            Memuat...
          </p>
        )}
        {!memuat && tampil.length === 0 && (
          <p className="px-4 py-6 text-center text-sm text-slate-600">
            {filter === "nonaktif"
              ? "Belum ada akun nonaktif."
              : "Tidak ada pengguna yang cocok."}
          </p>
        )}

        <ul className="divide-y-2 divide-slate-200">
          {tampil.map((p) => {
            const adaUbah = berubah(p);
            const saya = p.id === myId;
            const email = akun[p.id]?.email;
            return (
              <li
                key={p.id}
                className={`${KOLOM_BARIS} ${p.aktif ? "" : "bg-slate-50"}`}
              >
                <div className="min-w-0">
                  <input
                    value={p.nama}
                    onChange={(e) => ubah(p.id, { nama: e.target.value })}
                    aria-label="Nama pengguna"
                    className={`${INPUT} font-bold ${p.aktif ? "" : "text-slate-500"}`}
                  />
                  <div className="mt-1 flex items-center gap-2">
                    <p className="min-w-0 truncate text-xs text-slate-500">
                      {email ?? "Memuat email..."}
                    </p>
                    {email && (
                      <button
                        onClick={() => handleSalin(p.id, email)}
                        className="shrink-0 text-xs font-bold text-[#2f3fc4]"
                      >
                        {salinId === p.id ? "Tersalin" : "Salin"}
                      </button>
                    )}
                  </div>
                </div>

                <span
                  className={`inline-flex items-center justify-center self-start rounded-xl border-2 border-[#0f172a] px-3 py-1.5 text-[14px] font-bold sm:self-center ${
                    p.aktif ? WARNA_PERAN[p.role] : "bg-[#e5e7eb] text-slate-600"
                  }`}
                >
                  {p.role}
                </span>

                {!p.aktif ? (
                  <span className="inline-flex w-fit items-center rounded-lg border-2 border-[#0f172a] bg-[#e5e7eb] px-2.5 py-1 text-xs font-bold text-slate-700">
                    Nonaktif
                  </span>
                ) : p.role === "siswa" ? (
                  <select
                    value={p.class_id ?? ""}
                    onChange={(e) =>
                      ubah(p.id, {
                        class_id: e.target.value
                          ? Number(e.target.value)
                          : null,
                      })
                    }
                    aria-label="Kelas"
                    className={INPUT}
                  >
                    <option value="">Pilih kelas</option>
                    {kelas.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.nama_kelas}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="hidden text-sm text-slate-400 sm:block">
                    -
                  </span>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleSimpan(p)}
                    disabled={!adaUbah}
                    className={`rounded-xl border-2 px-4 py-1.5 text-[14px] font-bold transition ${
                      adaUbah
                        ? "border-[#0f172a] bg-[#2f3fc4] text-white shadow-[3px_3px_0_#0f172a] hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                        : "cursor-not-allowed border-slate-300 bg-white text-slate-400"
                    }`}
                  >
                    Simpan
                  </button>
                  <button
                    onClick={() => handleDetail(p)}
                    className={`${TOMBOL} ${terbuka === p.id ? "bg-[#ffd23f] hover:bg-[#ffd23f]" : ""}`}
                  >
                    {terbuka === p.id ? "Tutup" : "Detail"}
                  </button>
                  <button
                    onClick={() => handleToggleAktif(p)}
                    disabled={saya}
                    title={
                      saya
                        ? "Akunmu sendiri tidak bisa dinonaktifkan"
                        : p.aktif
                          ? "Nonaktifkan akun"
                          : "Aktifkan akun kembali"
                    }
                    className={TOMBOL}
                  >
                    {p.aktif ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                  <button
                    onClick={() => handleHapus(p)}
                    disabled={saya}
                    title={
                      saya ? "Akunmu sendiri tidak bisa dihapus" : "Hapus akun"
                    }
                    className={`${TOMBOL} text-[#c8372d] hover:bg-[#fbe4de]`}
                  >
                    Hapus
                  </button>
                </div>

                {terbuka === p.id && panelDetail(p)}
              </li>
            );
          })}
        </ul>
      </div>

      {terfilter.length > PER_HALAMAN && (
        <div className="mt-4 flex items-center justify-between text-[13px]">
          <span className="text-slate-600">
            Menampilkan {mulaiIndeks + 1} sampai{" "}
            {Math.min(mulaiIndeks + PER_HALAMAN, terfilter.length)} dari{" "}
            {terfilter.length}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setHalaman(Math.max(1, halamanAman - 1))}
              disabled={halamanAman === 1}
              className="rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-1.5 font-bold disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <button
              onClick={() =>
                setHalaman(Math.min(totalHalaman, halamanAman + 1))
              }
              disabled={halamanAman === totalHalaman}
              className="rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-1.5 font-bold disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </Shell>
  );
}