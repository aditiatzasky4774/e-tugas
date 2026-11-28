"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { KartuSkeleton } from "@/components/Skeleton";

type Pengajar = { id: number; class_id: number; subject_id: number };
type Mapel = { id: number; nama_mapel: string };
type Tugas = {
  id: number;
  teaching_id: number;
  judul: string;
  deskripsi: string | null;
  deadline: string;
};
type Kumpul = {
  assignment_id: number;
  file_path: string | null;
  submitted_at: string;
  nilai: number | null;
  komentar: string | null;
};
type Status = {
  urutan: number;
  label: string;
  chip: string;
  angka: string;
  satuan: string;
  warna: string;
  bar: string;
  persen: number | null;
  info: string;
};

const JAM = 60 * 60 * 1000;
const HARI = 24 * JAM;
const MAKS_UKURAN = 10 * 1024 * 1024;
const EKSTENSI = ["pdf", "doc", "docx", "png", "jpg", "jpeg", "zip"];

type Pertemuan = {
  id: number;
  teaching_id: number;
  judul: string;
  mulai: string;
  link: string;
  catatan: string | null;
};

type Lampiran = {
  id: number;
  assignment_id: number;
  jenis: "file" | "link";
  judul: string;
  url: string | null;
  file_path: string | null;
};

function sisaPertemuan(selisih: number) {
  const menitTotal = Math.max(0, Math.floor(selisih / 60000));
  const hari = Math.floor(menitTotal / 1440);
  const jam = Math.floor((menitTotal % 1440) / 60);
  const menit = menitTotal % 60;
  if (hari > 0) return `${hari} hari ${jam} jam`;
  if (jam > 0) return `${jam} jam ${menit} menit`;
  return `${menit} menit`;
}

function waktuTersisa(selisih: number) {
  const menitTotal = Math.max(0, Math.floor(selisih / 60000));
  const hari = Math.floor(menitTotal / 1440);
  const jam = Math.floor((menitTotal % 1440) / 60);
  const menit = menitTotal % 60;
  if (hari > 0) return { angka: `${hari}h ${jam}j`, satuan: "hari dan jam" };
  return {
    angka: `${String(jam).padStart(2, "0")}:${String(menit).padStart(2, "0")}`,
    satuan: "jam : menit",
  };
}

export default function SiswaPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [nama, setNama] = useState("");
  const [kelas, setKelas] = useState("");
  const [pengajar, setPengajar] = useState<Pengajar[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [tugas, setTugas] = useState<Tugas[]>([]);
  const [kumpul, setKumpul] = useState<Kumpul[]>([]);
  const [now, setNow] = useState(0);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [pesan, setPesan] = useState("");
  const [pertemuan, setPertemuan] = useState<Pertemuan[]>([]);
  const [punyaKelas, setPunyaKelas] = useState<boolean | null>(null);
  const [kode, setKode] = useState("");
  const [bergabung, setBergabung] = useState(false);
  const [pesanKode, setPesanKode] = useState("");
  const [lampiranTugas, setLampiranTugas] = useState<Lampiran[]>([]);
  const [dataSiap, setDataSiap] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function muatKumpul(uid: string) {
    const supabase = createClient();
    const { data: s } = await supabase
      .from("submissions")
      .select("assignment_id, file_path, submitted_at, nilai, komentar")
      .eq("student_id", uid);
    setKumpul(s ?? []);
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
        .select("nama, role, class_id")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role !== "siswa") {
        router.replace("/login");
        return;
      }
      setUserId(user.id);
      setNama(profile.nama);
      setPunyaKelas(!!profile.class_id);
      if (!profile.class_id) return;

      if (profile.class_id) {
        const { data: k } = await supabase
          .from("classes")
          .select("nama_kelas")
          .eq("id", profile.class_id)
          .single();
        if (k) setKelas(k.nama_kelas);
      }

      const { data: t } = await supabase
        .from("teaching")
        .select("id, class_id, subject_id");
      setPengajar(t ?? []);

      const { data: m } = await supabase
        .from("subjects")
        .select("id, nama_mapel");
      setMapel(m ?? []);

      const { data: pt } = await supabase
        .from("meetings")
        .select("id, teaching_id, judul, mulai, link, catatan")
        .order("mulai", { ascending: true });
      setPertemuan(pt ?? []);

      const { data: a, error } = await supabase
        .from("assignments")
        .select("id, teaching_id, judul, deskripsi, deadline")
        .order("deadline", { ascending: true });

      if (error) {
        setPesan("Gagal memuat tugas.");
        setDataSiap(true);
        return;
      }
      setTugas(a ?? []);

      await muatKumpul(user.id);

      const { data: lp } = await supabase
        .from("assignment_attachments")
        .select("id, assignment_id, jenis, judul, url, file_path")
        .order("id", { ascending: true });
      setLampiranTugas((lp as Lampiran[] | null) ?? []);
    }

    mulai();
    setDataSiap(true);
  }, [router]);

  function namaMapel(teachingId: number) {
    const p = pengajar.find((x) => x.id === teachingId);
    if (!p) return "?";
    return mapel.find((m) => m.id === p.subject_id)?.nama_mapel ?? "?";
  }

  function hitungStatus(t: Tugas): Status {
    const k = kumpul.find((x) => x.assignment_id === t.id);
    const batas = new Date(t.deadline).getTime();
    const selisih = batas - now;

    if (k && k.nilai !== null) {
      return {
        urutan: 3,
        label: "Sudah dinilai",
        chip: "pill-accent",
        angka: String(k.nilai),
        satuan: "nilai",
        warna: "text-ink",
        bar: "",
        persen: null,
        info: k.komentar ? `Komentar guru: ${k.komentar}` : "",
      };
    }
    if (k) {
      const telat = new Date(k.submitted_at).getTime() > batas;
      return {
        urutan: 2,
        label: telat ? "Dikumpulkan (terlambat)" : "Sudah dikumpulkan",
        chip: telat ? "pill-warn" : "pill-ok",
        angka: "OK",
        satuan: "terkirim",
        warna: telat ? "text-warn" : "text-ok",
        bar: "",
        persen: null,
        info: "",
      };
    }
    if (selisih < 0) {
      return {
        urutan: 1,
        label: "Terlambat",
        chip: "pill-danger",
        angka: "Lewat",
        satuan: "deadline",
        warna: "text-danger",
        bar: "",
        persen: null,
        info: "",
      };
    }

    const sisa = waktuTersisa(selisih);
    const persen = Math.min(100, Math.max(4, (selisih / (7 * HARI)) * 100));
    if (selisih < HARI) {
      return {
        urutan: 0,
        label: "Belum dikumpulkan",
        chip: "pill-danger",
        ...sisa,
        warna: "text-danger",
        bar: "bg-danger",
        persen,
        info: "",
      };
    }
    if (selisih < 3 * HARI) {
      return {
        urutan: 0,
        label: "Belum dikumpulkan",
        chip: "pill-warn",
        ...sisa,
        warna: "text-warn",
        bar: "bg-warn",
        persen,
        info: "",
      };
    }
    return {
      urutan: 0,
      label: "Belum dikumpulkan",
      chip: "pill-muted",
      ...sisa,
      warna: "text-ink",
      bar: "bg-accent",
      persen,
      info: "",
    };
  }

  async function handleUpload(t: Tugas, file: File | undefined) {
    if (!file || !userId) return;
    setPesan("");

    const ekstensi = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!EKSTENSI.includes(ekstensi)) {
      setPesan(
        "Tipe file tidak diizinkan. Gunakan PDF, DOC, DOCX, PNG, JPG, atau ZIP.",
      );
      return;
    }
    if (file.size > MAKS_UKURAN) {
      setPesan("Ukuran file terlalu besar. Maksimal 10 MB.");
      return;
    }

    setUploadingId(t.id);
    const supabase = createClient();

    const namaAman = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${t.id}/${userId}/${Date.now()}-${namaAman}`;
    const lama = kumpul.find((x) => x.assignment_id === t.id)?.file_path;

    const { error: errUpload } = await supabase.storage
      .from("jawaban")
      .upload(path, file);

    if (errUpload) {
      setPesan("Gagal mengunggah file.");
      setUploadingId(null);
      return;
    }

    const { error: errSimpan } = await supabase
      .from("submissions")
      .upsert(
        { assignment_id: t.id, student_id: userId, file_path: path },
        { onConflict: "assignment_id,student_id" },
      );

    if (errSimpan) {
      await supabase.storage.from("jawaban").remove([path]);
      setPesan("File terunggah, tapi gagal mencatat pengumpulan.");
      setUploadingId(null);
      return;
    }

    if (lama) {
      await supabase.storage.from("jawaban").remove([lama]);
    }

    setPesan(`Jawaban untuk "${t.judul}" berhasil dikumpulkan.`);
    setUploadingId(null);
    await muatKumpul(userId);
  }

  async function bukaFile(l: Lampiran) {
    if (!l.file_path) return;
    const jendela = window.open("", "_blank");
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from("lampiran-tugas")
      .createSignedUrl(l.file_path, 60);

    if (error || !data) {
      jendela?.close();
      setPesan("Gagal membuka lampiran. Coba lagi.");
      return;
    }
    if (jendela) jendela.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  }

  async function handleGabung(e: React.FormEvent) {
    e.preventDefault();
    setPesanKode("");
    setBergabung(true);

    const supabase = createClient();
    const { data, error } = await supabase.rpc("join_class", { p_kode: kode });
    setBergabung(false);

    if (error) {
      setPesanKode("Gagal: terjadi kesalahan. Coba lagi.");
      return;
    }

    if (data === "ok") {
      window.location.reload();
      return;
    }

    const teks: Record<string, string> = {
      salah: "Gagal: kode tidak ditemukan. Periksa lagi huruf dan angkanya.",
      terlalu_banyak:
        "Gagal: terlalu banyak percobaan yang salah. Coba lagi satu jam lagi.",
      sudah_punya_kelas:
        "Kamu sudah punya kelas. Hubungi admin kalau ingin pindah kelas.",
      bukan_siswa: "Gagal: hanya akun siswa yang bisa memakai kode kelas.",
      belum_login: "Gagal: sesi habis. Silakan login lagi.",
    };
    setPesanKode(teks[data as string] ?? "Gagal: terjadi kesalahan.");
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  if (punyaKelas === false) {
    return (
      <Shell
        nama={nama}
        keterangan="Siswa"
        nav={[{ label: "Tugas", href: "/siswa", icon: "tugas" }]}
        aktif="/siswa"
        onLogout={handleLogout}
      >
        <div className="mx-auto max-w-[440px] pt-6">
          <h1 className="text-2xl font-semibold tracking-tight">
            Masukkan kode kelas
          </h1>
          <p className="mt-2 text-[15px] text-ink-2">
            Minta kode kelas ke gurumu, lalu masukkan di sini supaya tugas
            kelasmu muncul.
          </p>

          <form onSubmit={handleGabung} className="card mt-6 space-y-4 p-5">
            <div className="space-y-1.5">
              <label htmlFor="kode" className="text-sm font-medium">
                Kode kelas
              </label>
              <input
                id="kode"
                value={kode}
                onChange={(e) => setKode(e.target.value.toUpperCase())}
                placeholder="Contoh: K7M2QX9A"
                maxLength={16}
                autoComplete="off"
                required
                className="input font-mono text-[18px] font-semibold tracking-widest"
              />
            </div>

            {pesanKode && (
              <p
                role="alert"
                className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
              >
                {pesanKode}
              </p>
            )}

            <button
              type="submit"
              disabled={bergabung}
              className={`btn btn-primary w-full ${bergabung ? "memuat" : ""}`}
            >
              {bergabung ? "Memeriksa..." : "Gabung ke kelas"}
            </button>
          </form>
        </div>
      </Shell>
    );
  }

  const siap = now > 0;
  const daftar = siap
    ? tugas
        .map((t) => ({ t, s: hitungStatus(t) }))
        .sort(
          (a, b) =>
            a.s.urutan - b.s.urutan ||
            new Date(a.t.deadline).getTime() - new Date(b.t.deadline).getTime(),
        )
    : [];

  const mendesak = daftar.filter((d) => d.s.urutan === 0);
  const perluList = daftar.filter((d) => d.s.urutan <= 1);
  const selesaiList = daftar.filter((d) => d.s.urutan >= 2);

  const menungguNilai = kumpul.filter((k) => k.nilai === null).length;
  const nilaiList = kumpul
    .map((k) => k.nilai)
    .filter((n): n is number => n !== null);
  const rata = nilaiList.length
    ? Math.round(nilaiList.reduce((a, b) => a + b, 0) / nilaiList.length)
    : null;

  const persenSelesai = daftar.length
    ? Math.round((selesaiList.length / daftar.length) * 100)
    : 0;

  const namaDepan = nama.trim().split(/\s+/)[0] || "";
  const terdekat = mendesak[0];

  const pertemuanAkan = pertemuan
    .map((p) => {
      const selisih = new Date(p.mulai).getTime() - now;
      return { p, selisih };
    })
    .filter((x) => x.selisih > -3 * JAM)
    .slice(0, 3);

  const judulHero = !siap
    ? "Memuat tugasmu..."
    : mendesak.length > 0
      ? `Ada ${mendesak.length} tugas menunggumu`
      : "Semua tugas sudah beres";
  const subHero = !siap
    ? ""
    : terdekat
      ? `Yang paling dekat: ${terdekat.t.judul}, sisa ${terdekat.s.angka} (${terdekat.s.satuan}).`
      : "Tidak ada yang menunggu. Cek lagi nanti kalau guru memberi tugas baru.";

  function kartu(t: Tugas, s: Status) {
    const k = kumpul.find((x) => x.assignment_id === t.id);
    const sudahDinilai = !!k && k.nilai !== null;
    const mengunggah = uploadingId === t.id;
    const lamp = lampiranTugas.filter((x) => x.assignment_id === t.id);

    return (
      <li
        key={t.id}
        className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-ink-2">{namaMapel(t.teaching_id)}</p>
          <p className="mt-0.5 text-base font-semibold leading-snug">
            {t.judul}
          </p>
          {t.deskripsi && (
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              {t.deskripsi}
            </p>
          )}
          <p className="mt-2 text-xs text-ink-3">
            Deadline{" "}
            {new Date(t.deadline).toLocaleString("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>

          {lamp.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-medium text-ink-2">
                Lampiran dari guru
              </p>
              <ul className="mt-1.5 flex flex-wrap gap-2">
                {lamp.map((l) => (
                  <li key={l.id}>
                    {l.jenis === "link" && l.url?.startsWith("https://") ? (
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn min-h-9 px-3 text-[13px]"
                      >
                        Link: {l.judul}
                      </a>
                    ) : l.jenis === "file" ? (
                      <button
                        type="button"
                        onClick={() => bukaFile(l)}
                        className="btn min-h-9 px-3 text-[13px]"
                      >
                        File: {l.judul}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {k?.file_path && (
            <p className="mt-1 text-xs text-ink-2">
              File:{" "}
              <span className="font-medium">
                {k.file_path.split("/").pop()?.replace(/^\d+-/, "")}
              </span>
            </p>
          )}
          {s.info && (
            <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink-2">
              {s.info}
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
          <span className={`pill ${s.chip}`}>{s.label}</span>

          <div className="sm:text-right">
            <p
              className={`num text-[22px] font-semibold leading-none ${s.warna}`}
            >
              {s.angka}
            </p>
            <p className="mt-1 text-[11px] text-ink-3">{s.satuan}</p>
            {s.persen !== null && (
              <div className="relative mt-2 h-1 w-24 overflow-hidden rounded-full bg-line sm:ml-auto">
                <span
                  className={`absolute inset-y-0 left-0 rounded-full ${s.bar}`}
                  style={{ width: `${s.persen}%` }}
                />
              </div>
            )}
          </div>

          {!sudahDinilai && (
            <label
              className={`btn cursor-pointer focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 ${
                k ? "" : "btn-primary"
              } ${mengunggah ? "pointer-events-none opacity-60" : ""}`}
            >
              {mengunggah
                ? "Mengunggah..."
                : k
                  ? "Ganti jawaban"
                  : "Kumpulkan jawaban"}
              <input
                type="file"
                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip"
                disabled={mengunggah}
                onChange={(e) => {
                  handleUpload(t, e.target.files?.[0]);
                  e.target.value = "";
                }}
                className="sr-only"
              />
            </label>
          )}
        </div>
      </li>
    );
  }

  return (
    <Shell
      nama={nama}
      keterangan={kelas ? `Siswa, ${kelas}` : "Siswa"}
      nav={[{ label: "Tugas", href: "/siswa", icon: "tugas" }]}
      aktif="/siswa"
      onLogout={handleLogout}
    >
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold leading-tight tracking-tight">
          {namaDepan ? `Halo, ${namaDepan}` : "Halo"}
        </h1>
        <p className="text-ink-2">{judulHero}</p>
        {subHero && <p className="text-sm text-ink-3">{subHero}</p>}
      </header>

      <section
        aria-label="Ringkasan"
        className="card mt-6 grid grid-cols-3 divide-x divide-line"
      >
        {[
          { k: "Perlu dikerjakan", v: String(mendesak.length) },
          { k: "Menunggu nilai", v: String(menungguNilai) },
          { k: "Rata-rata nilai", v: rata === null ? "--" : String(rata) },
        ].map((x) => (
          <div key={x.k} className="p-4 sm:px-6 sm:py-5">
            <p className="text-xs text-ink-2 sm:text-[13px]">{x.k}</p>
            <p className="num mt-1 text-[24px] font-semibold leading-none sm:text-[28px]">
              {x.v}
            </p>
          </div>
        ))}
      </section>

      <div className="card mt-3 p-4 sm:px-6">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-medium">Progres tugas</span>
          <span className="num text-ink-2">
            {selesaiList.length} dari {daftar.length} selesai
          </span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-accent transition-all duration-700"
            style={{ width: `${persenSelesai}%` }}
          />
        </div>
      </div>

      {pesan && (
        <p role="status" className="card mt-4 px-4 py-2.5 text-sm">
          {pesan}
        </p>
      )}

      {siap && pertemuanAkan.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            Pertemuan kelasmu
            <span className="pill pill-muted">{pertemuanAkan.length}</span>
          </h2>
          <ul className="mt-3 space-y-3">
            {pertemuanAkan.map(({ p, selisih }) => {
              const berlangsung = selisih <= 0;
              const dekat = selisih > 0 && selisih < 30 * 60000;
              return (
                <li
                  key={p.id}
                  className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-ink-2">
                      {namaMapel(p.teaching_id)}
                    </p>
                    <p className="mt-0.5 text-base font-semibold leading-snug">
                      {p.judul}
                    </p>
                    <p className="mt-1 text-sm text-ink-2">
                      {new Date(p.mulai).toLocaleString("id-ID", {
                        dateStyle: "full",
                        timeStyle: "short",
                      })}
                    </p>
                    {p.catatan && (
                      <p className="mt-1.5 text-sm text-ink-2">{p.catatan}</p>
                    )}
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <span
                      className={`pill ${
                        berlangsung
                          ? "pill-ok"
                          : dekat
                            ? "pill-warn"
                            : "pill-muted"
                      }`}
                    >
                      {berlangsung
                        ? "Sedang berlangsung"
                        : `Mulai dalam ${sisaPertemuan(selisih)}`}
                    </span>
                    <a
                      href={p.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`btn ${berlangsung || dekat ? "btn-primary" : ""}`}
                    >
                      Gabung meeting
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          Perlu dikerjakan
          <span className="pill pill-muted">{perluList.length}</span>
        </h2>
        <ul className="mt-3 space-y-3">
          {(!siap || !dataSiap) && <KartuSkeleton />}
          {siap && dataSiap && perluList.length === 0 && (
            <li className="card border-dashed p-6 text-center">
              <p className="font-medium">Tidak ada tugas yang menunggu</p>
              <p className="mt-1 text-sm text-ink-2">
                Nikmati waktu luangmu. Tugas baru dari guru akan muncul di sini.
              </p>
            </li>
          )}
          {perluList.map(({ t, s }) => kartu(t, s))}
        </ul>
      </section>

      {selesaiList.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            Selesai
            <span className="pill pill-muted">{selesaiList.length}</span>
          </h2>
          <ul className="mt-3 space-y-3">
            {selesaiList.map(({ t, s }) => kartu(t, s))}
          </ul>
        </section>
      )}
    </Shell>
  );
}
