"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { IlustrasiAlarm, IlustrasiBeres } from "@/components/Ilustrasi";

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
        return;
      }
      setTugas(a ?? []);

      await muatKumpul(user.id);
    }

    mulai();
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
        chip: "bg-[#efe3ff] text-[#5a2ca0]",
        angka: String(k.nilai),
        satuan: "nilai",
        warna: "text-[#1f7a4d]",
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
        chip: telat
          ? "bg-[#ffe9d6] text-[#a8520a]"
          : "bg-[#dff6e8] text-[#1f7a4d]",
        angka: "OK",
        satuan: "terkirim",
        warna: telat ? "text-[#a8520a]" : "text-[#1f7a4d]",
        bar: "",
        persen: null,
        info: "",
      };
    }
    if (selisih < 0) {
      return {
        urutan: 1,
        label: "Terlambat",
        chip: "bg-[#e5e7eb] text-[#374151]",
        angka: "Lewat",
        satuan: "deadline",
        warna: "text-slate-500",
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
        chip: "bg-[#fdecea] text-[#c8372d]",
        ...sisa,
        warna: "text-[#c8372d]",
        bar: "bg-[#c8372d]",
        persen,
        info: "",
      };
    }
    if (selisih < 3 * HARI) {
      return {
        urutan: 0,
        label: "Belum dikumpulkan",
        chip: "bg-[#fff4d6] text-[#8a5200]",
        ...sisa,
        warna: "text-[#a8650a]",
        bar: "bg-[#d98a00]",
        persen,
        info: "",
      };
    }
    return {
      urutan: 0,
      label: "Belum dikumpulkan",
      chip: "bg-[#e8ecff] text-[#2f3fbf]",
      ...sisa,
      warna: "text-[#2f3fbf]",
      bar: "bg-[#2f3fbf]",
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
        <div className="mx-auto max-w-[460px] pt-6">
          <span className="inline-block -rotate-1 rounded-lg border-2 border-[#0f172a] bg-[#ffd23f] px-3 py-1 text-[13px] font-bold shadow-[3px_3px_0_#0f172a]">
            Satu langkah lagi
          </span>
          <h1 className="mt-4 text-[30px] font-bold leading-tight tracking-tight">
            Masukkan kode kelas
          </h1>
          <p className="mt-2 text-[15px] text-slate-600">
            Minta kode kelas ke gurumu, lalu masukkan di sini supaya tugas
            kelasmu muncul.
          </p>

          <form
            onSubmit={handleGabung}
            className="mt-6 space-y-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-5 shadow-[5px_5px_0_#0f172a]"
          >
            <div className="space-y-1.5">
              <label htmlFor="kode" className="text-sm font-bold">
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
                className="w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2.5 font-mono text-[18px] font-bold tracking-widest outline-none focus:shadow-[3px_3px_0_#2f3fc4]"
              />
            </div>

            {pesanKode && (
              <p
                role="alert"
                className="rounded-lg border-2 border-[#c2371f] bg-[#fbe4de] px-3 py-2 text-sm font-medium text-[#c2371f]"
              >
                {pesanKode}
              </p>
            )}

            <button
              type="submit"
              disabled={bergabung}
              className="w-full rounded-xl border-2 border-[#0f172a] bg-[#2f3fc4] px-5 py-2.5 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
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
    const tint = s.chip.split(" ")[0];

    return (
      <li
        key={t.id}
        className="grid gap-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:grid-cols-[108px_minmax(0,1fr)_auto] sm:items-start sm:p-5"
      >
        <div className={`rounded-xl border-2 border-[#0f172a] p-3 ${tint}`}>
          <p
            className={`font-mono text-[22px] font-bold leading-none tabular-nums ${s.warna}`}
          >
            {s.angka}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-600">
            {s.satuan}
          </p>
          {s.persen !== null && (
            <div className="relative mt-2 h-[4px] rounded-full bg-white/80">
              <span
                className={`absolute inset-y-0 left-0 rounded-full ${s.bar}`}
                style={{ width: `${s.persen}%` }}
              />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <span className="inline-block rounded-md border-2 border-[#0f172a] bg-[#eef0ff] px-2 py-0.5 text-[11px] font-bold text-[#2f3fbf]">
            {namaMapel(t.teaching_id)}
          </span>
          <p className="mt-1.5 text-base font-bold leading-snug">{t.judul}</p>
          {t.deskripsi && (
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {t.deskripsi}
            </p>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Deadline{" "}
            {new Date(t.deadline).toLocaleString("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
          {k?.file_path && (
            <p className="mt-1 text-xs text-slate-600">
              File:{" "}
              <span className="font-bold">
                {k.file_path.split("/").pop()?.replace(/^\d+-/, "")}
              </span>
            </p>
          )}
          {s.info && (
            <p className="mt-2 rounded-lg border-2 border-[#0f172a] bg-[#efe3ff] px-3 py-2 text-[13px] font-medium text-[#3b1a73]">
              {s.info}
            </p>
          )}
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span
            className={`rounded-lg border-2 border-[#0f172a] px-2.5 py-1 text-xs font-bold ${s.chip}`}
          >
            {s.label}
          </span>

          {!sudahDinilai && (
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-[#0f172a] px-3.5 py-2 text-[13px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a] ${
                k ? "bg-white" : "bg-[#2f3fbf] text-white"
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
      <section className="rise relative overflow-hidden rounded-3xl border-[3px] border-[#0f172a] bg-[#2f3fbf] p-6 shadow-[6px_6px_0_#0f172a] sm:p-8">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/10"
        />
        <div className="relative grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_210px]">
          <div>
            <span className="inline-block -rotate-1 rounded-lg border-2 border-[#0f172a] bg-[#ffd23f] px-3 py-1 text-[13px] font-bold text-[#0f172a] shadow-[3px_3px_0_#0f172a]">
              {namaDepan ? `Halo, ${namaDepan}` : "Halo"}
            </span>
            <h1 className="mt-4 text-[28px] font-bold leading-[1.15] tracking-tight text-white sm:text-[32px]">
              {judulHero}
            </h1>
            {subHero && (
              <p className="mt-2 max-w-[420px] text-[15px] leading-relaxed text-white/85">
                {subHero}
              </p>
            )}
          </div>
          {siap && (
            <div className="float hidden sm:block">
              {terdekat ? (
                <IlustrasiAlarm waktu={terdekat.s.angka} />
              ) : (
                <IlustrasiBeres />
              )}
            </div>
          )}
        </div>
      </section>

      <div
        className="rise mt-6 grid grid-cols-3 gap-3 sm:gap-4"
        style={{ animationDelay: "80ms" }}
      >
        {[
          {
            k: "Perlu dikerjakan",
            v: String(mendesak.length),
            bg: "bg-[#ffd23f]",
          },
          { k: "Menunggu nilai", v: String(menungguNilai), bg: "bg-[#b8f2c8]" },
          {
            k: "Rata-rata nilai",
            v: rata === null ? "--" : String(rata),
            bg: "bg-[#efe3ff]",
          },
        ].map((x) => (
          <div
            key={x.k}
            className={`rounded-2xl border-[3px] border-[#0f172a] p-4 shadow-[4px_4px_0_#0f172a] sm:p-5 ${x.bg}`}
          >
            <p className="text-xs font-bold text-[#0f172a]/70 sm:text-[13px]">
              {x.k}
            </p>
            <p className="mt-2 font-mono text-[28px] font-bold leading-none tabular-nums">
              {x.v}
            </p>
          </div>
        ))}
      </div>

      <div
        className="rise mt-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
        style={{ animationDelay: "140ms" }}
      >
        <div className="flex items-center justify-between text-[13px] font-bold">
          <span>Progres tugas</span>
          <span className="font-mono tabular-nums">
            {selesaiList.length} dari {daftar.length} selesai
          </span>
        </div>
        <div className="mt-2.5 h-3 overflow-hidden rounded-full border-2 border-[#0f172a] bg-slate-100">
          <div
            className="h-full bg-[#3ec28f] transition-all duration-700"
            style={{ width: `${persenSelesai}%` }}
          />
        </div>
      </div>

      {pesan && (
        <p className="mt-4 rounded-xl border-2 border-[#0f172a] bg-[#ffd23f] px-4 py-2.5 text-sm font-bold shadow-[3px_3px_0_#0f172a]">
          {pesan}
        </p>
      )}

            {siap && pertemuanAkan.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            Pertemuan kelasmu
            <span className="rounded-md border-2 border-[#0f172a] bg-[#efe3ff] px-2 text-sm">
              {pertemuanAkan.length}
            </span>
          </h2>
          <ul className="mt-3 space-y-4">
            {pertemuanAkan.map(({ p, selisih }) => {
              const berlangsung = selisih <= 0;
              const dekat = selisih > 0 && selisih < 30 * 60000;
              return (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[3px] border-[#0f172a] bg-[#efe3ff] p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
                >
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-md border-2 border-[#0f172a] bg-white px-2 py-0.5 text-[11px] font-bold text-[#2f3fbf]">
                      {namaMapel(p.teaching_id)}
                    </span>
                    <p className="mt-1.5 text-base font-bold leading-snug">
                      {p.judul}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {new Date(p.mulai).toLocaleString("id-ID", {
                        dateStyle: "full",
                        timeStyle: "short",
                      })}
                    </p>
                    {p.catatan && (
                      <p className="mt-1.5 text-sm text-slate-700">
                        {p.catatan}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    <span
                      className={`rounded-lg border-2 border-[#0f172a] px-2.5 py-1 text-xs font-bold ${
                        berlangsung
                          ? "bg-[#dff6e8] text-[#1f7a4d]"
                          : dekat
                            ? "bg-[#fff4d6] text-[#8a5200]"
                            : "bg-white text-[#2f3fbf]"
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
                      className={`rounded-xl border-2 border-[#0f172a] px-4 py-2 text-[14px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a] ${
                        berlangsung || dekat
                          ? "bg-[#2f3fbf] text-white"
                          : "bg-white"
                      }`}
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
        <h2 className="flex items-center gap-2 text-lg font-bold">
          Perlu dikerjakan
          <span className="rounded-md border-2 border-[#0f172a] bg-[#ffd23f] px-2 text-sm">
            {perluList.length}
          </span>
        </h2>
        <ul className="mt-3 space-y-4">
          {!siap && <li className="text-sm text-slate-500">Memuat...</li>}
          {siap && perluList.length === 0 && (
            <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center">
              <p className="font-bold">Tidak ada tugas yang menunggu</p>
              <p className="mt-1 text-sm text-slate-600">
                Nikmati waktu luangmu. Tugas baru dari guru akan muncul di sini.
              </p>
            </li>
          )}
          {perluList.map(({ t, s }) => kartu(t, s))}
        </ul>
      </section>

      {selesaiList.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            Selesai
            <span className="rounded-md border-2 border-[#0f172a] bg-[#b8f2c8] px-2 text-sm">
              {selesaiList.length}
            </span>
          </h2>
          <ul className="mt-3 space-y-4">
            {selesaiList.map(({ t, s }) => kartu(t, s))}
          </ul>
        </section>
      )}
    </Shell>
  );
}
