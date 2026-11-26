"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_GURU } from "@/components/guruNav";

type Pengajar = { id: number; class_id: number; subject_id: number };
type Kelas = { id: number; nama_kelas: string };
type Mapel = { id: number; nama_mapel: string };
type Pertemuan = {
  id: number;
  teaching_id: number;
  judul: string;
  mulai: string;
  link: string;
  catatan: string | null;
};

const JAM = 60 * 60 * 1000;

function sisaWaktu(selisih: number) {
  const menitTotal = Math.max(0, Math.floor(selisih / 60000));
  const hari = Math.floor(menitTotal / 1440);
  const jam = Math.floor((menitTotal % 1440) / 60);
  const menit = menitTotal % 60;
  if (hari > 0) return `${hari} hari ${jam} jam`;
  if (jam > 0) return `${jam} jam ${menit} menit`;
  return `${menit} menit`;
}

// Menentukan kelompok pertemuan dan warna label (pill) sesuai statusnya
function statusPertemuan(mulai: string, now: number) {
  const t = new Date(mulai).getTime();
  const selisih = t - now;
  if (selisih > 0) {
    return {
      kelompok: "akan" as const,
      label: `Mulai dalam ${sisaWaktu(selisih)}`,
      pill: selisih < 3 * JAM ? "pill-warn" : "pill-accent",
    };
  }
  if (now < t + 3 * JAM) {
    return {
      kelompok: "akan" as const,
      label: "Sedang berlangsung",
      pill: "pill-ok",
    };
  }
  return {
    kelompok: "lewat" as const,
    label: "Sudah lewat",
    pill: "pill-muted",
  };
}

export default function PertemuanGuruPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [pengajar, setPengajar] = useState<Pengajar[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [daftar, setDaftar] = useState<Pertemuan[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [now, setNow] = useState(0);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");

  const [teachingId, setTeachingId] = useState("");
  const [judul, setJudul] = useState("");
  const [mulai, setMulai] = useState("");
  const [link, setLink] = useState("");
  const [catatan, setCatatan] = useState("");

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function muatData(userId: string) {
    const supabase = createClient();

    const { data: t } = await supabase
      .from("teaching")
      .select("id, class_id, subject_id")
      .eq("teacher_id", userId);
    setPengajar(t ?? []);

    const { data: k } = await supabase.from("classes").select("id, nama_kelas");
    setKelas(k ?? []);

    const { data: m } = await supabase
      .from("subjects")
      .select("id, nama_mapel");
    setMapel(m ?? []);

    const { data: p, error } = await supabase
      .from("meetings")
      .select("id, teaching_id, judul, mulai, link, catatan")
      .order("mulai", { ascending: true });

    if (error) {
      setPesan("Gagal memuat daftar pertemuan.");
      setMemuat(false);
      return;
    }
    setDaftar(p ?? []);
    setMemuat(false);
  }

  useEffect(() => {
    async function mulaiMuat() {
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

      if (!profile || profile.role !== "guru") {
        router.replace("/login");
        return;
      }

      setNama(profile.nama);
      muatData(user.id);
    }

    mulaiMuat();
  }, [router]);

  const namaKelas = (id: number) =>
    kelas.find((k) => k.id === id)?.nama_kelas ?? "?";
  const namaMapel = (id: number) =>
    mapel.find((m) => m.id === id)?.nama_mapel ?? "?";

  function infoPengajar(tid: number) {
    const p = pengajar.find((x) => x.id === tid);
    if (!p) return { mapel: "?", kelas: "?" };
    return { mapel: namaMapel(p.subject_id), kelas: namaKelas(p.class_id) };
  }

  async function handleBuat(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");

    const tautan = link.trim();
    if (!/^https:\/\//i.test(tautan)) {
      setPesan("Gagal: link meeting harus diawali https://");
      return;
    }

    setMenyimpan(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("meetings").insert({
      teaching_id: Number(teachingId),
      judul: judul.trim(),
      mulai: new Date(mulai).toISOString(),
      link: tautan,
      catatan: catatan.trim() || null,
    });
    setMenyimpan(false);

    if (error) {
      setPesan("Gagal membuat pertemuan.");
      return;
    }

    setTeachingId("");
    setJudul("");
    setMulai("");
    setLink("");
    setCatatan("");
    setPesan("Pertemuan berhasil dibuat.");
    muatData(user.id);
  }

  async function handleHapus(p: Pertemuan) {
    if (!confirm(`Hapus pertemuan "${p.judul}"?`)) return;

    const supabase = createClient();
    const { error } = await supabase.from("meetings").delete().eq("id", p.id);

    if (error) {
      setPesan("Gagal menghapus pertemuan.");
      return;
    }

    setPesan("Pertemuan dihapus.");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) muatData(user.id);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const siap = !memuat && now > 0;
  const dengan = daftar.map((p) => ({ p, s: statusPertemuan(p.mulai, now) }));
  const akan = dengan.filter((d) => d.s.kelompok === "akan");
  const lewat = dengan
    .filter((d) => d.s.kelompok === "lewat")
    .sort(
      (a, b) => new Date(b.p.mulai).getTime() - new Date(a.p.mulai).getTime(),
    );

  function kartu({
    p,
    s,
  }: {
    p: Pertemuan;
    s: ReturnType<typeof statusPertemuan>;
  }) {
    const info = infoPengajar(p.teaching_id);
    return (
      <li
        key={p.id}
        className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pill pill-accent">{info.mapel}</span>
            <span className="pill pill-muted">{info.kelas}</span>
            <span className={`pill ${s.pill}`}>{s.label}</span>
          </div>
          <p className="mt-2 text-base font-medium leading-snug">{p.judul}</p>
          <p className="mt-1 text-sm text-ink-2">
            {new Date(p.mulai).toLocaleString("id-ID", {
              dateStyle: "full",
              timeStyle: "short",
            })}
          </p>
          {p.catatan && (
            <p className="mt-1.5 text-sm text-ink-2">{p.catatan}</p>
          )}
          <p className="mt-1.5 truncate text-xs text-ink-3">{p.link}</p>
        </div>

        <div className="flex gap-2">
          <a
            href={p.link}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary min-h-9 px-3 text-[13px]"
          >
            Buka link
          </a>
          <button
            onClick={() => handleHapus(p)}
            className="btn min-h-9 px-3 text-[13px] text-danger"
          >
            Hapus
          </button>
        </div>
      </li>
    );
  }

  return (
    <Shell
      nama={nama}
      keterangan="Guru"
      nav={NAV_GURU}
      aktif="/guru/pertemuan"
      onLogout={handleLogout}
    >
      <h1 className="text-2xl font-semibold tracking-tight">
        Pertemuan online
      </h1>
      <p className="mt-1 text-sm text-ink-2">
        Jadwalkan pertemuan kelas dan tempel link Google Meet atau Zoom. Siswa
        kelasmu melihat jadwal dan tombol Gabung di dashboard mereka.
      </p>

      {siap && pengajar.length === 0 && (
        <p className="card mt-6 p-6 text-center text-sm text-ink-2">
          Kamu belum punya kelas atau mata pelajaran. Minta admin mengaturnya di
          menu Atur pengajar.
        </p>
      )}

      {pengajar.length > 0 && (
        <form onSubmit={handleBuat} className="card mt-6 space-y-4 p-4 sm:p-5">
          <h2 className="text-base font-semibold">Jadwalkan pertemuan</h2>

          <div className="space-y-1.5">
            <label htmlFor="mk" className="text-sm font-medium">
              Mata pelajaran dan kelas
            </label>
            <select
              id="mk"
              value={teachingId}
              onChange={(e) => setTeachingId(e.target.value)}
              required
              className="input"
            >
              <option value="">Pilih mapel dan kelas</option>
              {pengajar.map((p) => (
                <option key={p.id} value={p.id}>
                  {namaMapel(p.subject_id)} - {namaKelas(p.class_id)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="jd" className="text-sm font-medium">
                Judul pertemuan
              </label>
              <input
                id="jd"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Contoh: Pembahasan Basis Data"
                maxLength={150}
                required
                className="input"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="wk" className="text-sm font-medium">
                Waktu mulai
              </label>
              <input
                id="wk"
                type="datetime-local"
                value={mulai}
                onChange={(e) => setMulai(e.target.value)}
                required
                className="input"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="lk" className="text-sm font-medium">
              Link meeting
            </label>
            <input
              id="lk"
              type="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://meet.google.com/..."
              maxLength={500}
              required
              className="input"
            />
            <p className="text-xs text-ink-3">
              Buat meeting Google Meet dari akun belajar.id agar tidak terbatas
              60 menit. Link Zoom gratis akan terputus di menit ke-40.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ct" className="text-sm font-medium">
              Catatan (opsional)
            </label>
            <textarea
              id="ct"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Contoh: Siapkan laptop dan buku catatan."
              className="input"
            />
          </div>

          <button
            type="submit"
            disabled={menyimpan}
            className="btn btn-primary"
          >
            {menyimpan ? "Menyimpan..." : "Jadwalkan"}
          </button>
        </form>
      )}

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
        Akan datang
        <span className="pill pill-muted num">{siap ? akan.length : 0}</span>
      </h2>
      <ul className="mt-3 space-y-3">
        {!siap && <li className="text-sm text-ink-3">Memuat...</li>}
        {siap && akan.length === 0 && (
          <li className="card p-6 text-center">
            <p className="text-sm font-medium">Belum ada pertemuan terjadwal</p>
            <p className="mt-1 text-sm text-ink-2">
              Isi form di atas untuk menjadwalkan yang pertama.
            </p>
          </li>
        )}
        {akan.map((d) => kartu(d))}
      </ul>

      {siap && lewat.length > 0 && (
        <>
          <h2 className="mt-8 flex items-center gap-2 text-base font-semibold">
            Sudah lewat
            <span className="pill pill-muted num">{lewat.length}</span>
          </h2>
          <ul className="mt-3 space-y-3">{lewat.map((d) => kartu(d))}</ul>
        </>
      )}
    </Shell>
  );
}
