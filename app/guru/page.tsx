"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_GURU } from "@/components/guruNav";
import { KartuSkeleton } from "@/components/Skeleton";

type Pengajar = { id: number; class_id: number; subject_id: number };
type Kelas = { id: number; nama_kelas: string };
type Mapel = { id: number; nama_mapel: string };
type Tugas = {
  id: number;
  teaching_id: number;
  judul: string;
  deskripsi: string | null;
  deadline: string;
};

const JAM = 60 * 60 * 1000;
const HARI = 24 * JAM;

type Draft = {
  key: string;
  jenis: "file" | "link";
  judul: string;
  url?: string;
  file?: File;
};

const MAKS_LAMPIRAN = 5;
const MAKS_UKURAN = 10 * 1024 * 1024;
const EKSTENSI = [
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "txt",
  "doc",
  "docx",
  "ppt",
  "pptx",
  "xls",
  "xlsx",
];

// Menghitung sisa waktu dan memilih warna label (pill) sesuai urgensinya
function hitung(deadline: string, now: number) {
  const selisih = new Date(deadline).getTime() - now;
  if (selisih < 0) {
    return { teks: "Lewat deadline", pill: "pill-muted" };
  }
  const menit = Math.floor(selisih / 60000);
  const hari = Math.floor(menit / 1440);
  const jam = Math.floor((menit % 1440) / 60);
  const mnt = menit % 60;
  const teks =
    hari > 0
      ? `Sisa ${hari} hari ${jam} jam`
      : jam > 0
        ? `Sisa ${jam} jam ${mnt} menit`
        : `Sisa ${mnt} menit`;

  if (selisih < HARI) return { teks, pill: "pill-danger" };
  if (selisih < 3 * HARI) return { teks, pill: "pill-warn" };
  return { teks, pill: "pill-accent" };
}

export default function GuruPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [pengajar, setPengajar] = useState<Pengajar[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [tugas, setTugas] = useState<Tugas[]>([]);
  const [terkumpul, setTerkumpul] = useState<Record<number, number>>({});
  const [memuat, setMemuat] = useState(true);
  const [now, setNow] = useState(0);

  const [formBuka, setFormBuka] = useState(false);
  const [teachingId, setTeachingId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [deadline, setDeadline] = useState("");
  const [pesan, setPesan] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [kodeMap, setKodeMap] = useState<Record<number, string>>({});
  const [salinId, setSalinId] = useState<number | null>(null);
  const [lampiran, setLampiran] = useState<Draft[]>([]);
  const [linkBuka, setLinkBuka] = useState(false);
  const [linkJudul, setLinkJudul] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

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
    const { data: kd } = await supabase
      .from("class_codes")
      .select("class_id, kode");
    const peta: Record<number, string> = {};
    for (const r of kd ?? []) peta[r.class_id] = r.kode;
    setKodeMap(peta);

    const { data: k } = await supabase.from("classes").select("id, nama_kelas");
    setKelas(k ?? []);

    const { data: m } = await supabase
      .from("subjects")
      .select("id, nama_mapel");
    setMapel(m ?? []);

    const { data: a, error } = await supabase
      .from("assignments")
      .select("id, teaching_id, judul, deskripsi, deadline")
      .order("deadline", { ascending: true });

    if (error) {
      setPesan("Gagal memuat daftar tugas.");
      setMemuat(false);
      return;
    }
    setTugas(a ?? []);

    const { data: s } = await supabase
      .from("submissions")
      .select("assignment_id");
    const hitungan: Record<number, number> = {};
    for (const r of s ?? []) {
      hitungan[r.assignment_id] = (hitungan[r.assignment_id] ?? 0) + 1;
    }
    setTerkumpul(hitungan);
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

      if (!profile || profile.role !== "guru") {
        router.replace("/login");
        return;
      }

      setNama(profile.nama);
      muatData(user.id);
    }

    mulai();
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

  function tambahFile(file: File | undefined) {
    if (!file) return;
    if (lampiran.length >= MAKS_LAMPIRAN) {
      setPesan("Gagal: maksimal 5 lampiran per tugas.");
      return;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!EKSTENSI.includes(ext)) {
      setPesan(
        "Gagal: tipe file tidak diizinkan. Pakai PDF, gambar, Word, PowerPoint, Excel, atau teks.",
      );
      return;
    }
    if (file.size > MAKS_UKURAN) {
      setPesan("Gagal: ukuran file maksimal 10 MB.");
      return;
    }
    setPesan("");
    setLampiran((l) => [
      ...l,
      { key: crypto.randomUUID(), jenis: "file", judul: file.name, file },
    ]);
  }

  function tambahLink() {
    const url = linkUrl.trim();
    if (lampiran.length >= MAKS_LAMPIRAN) {
      setPesan("Gagal: maksimal 5 lampiran per tugas.");
      return;
    }
    if (!/^https:\/\//i.test(url)) {
      setPesan("Gagal: link harus diawali https://");
      return;
    }
    setPesan("");
    setLampiran((l) => [
      ...l,
      {
        key: crypto.randomUUID(),
        jenis: "link",
        judul: linkJudul.trim() || url,
        url,
      },
    ]);
    setLinkJudul("");
    setLinkUrl("");
    setLinkBuka(false);
  }

  function buangLampiran(key: string) {
    setLampiran((l) => l.filter((x) => x.key !== key));
  }

  async function handleBuat(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");
    setMenyimpan(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: baru, error } = await supabase
      .from("assignments")
      .insert({
        teaching_id: Number(teachingId),
        judul: judul.trim(),
        deskripsi: deskripsi.trim() || null,
        deadline: new Date(deadline).toISOString(),
      })
      .select("id")
      .single();

    if (error || !baru) {
      setMenyimpan(false);
      setPesan("Gagal membuat tugas.");
      return;
    }

    let gagal = 0;
    for (const l of lampiran) {
      if (l.jenis === "link") {
        const { error: eLink } = await supabase
          .from("assignment_attachments")
          .insert({
            assignment_id: baru.id,
            jenis: "link",
            judul: l.judul.slice(0, 150),
            url: l.url,
          });
        if (eLink) gagal++;
      } else if (l.file) {
        const namaAman = l.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${baru.id}/${l.key}-${namaAman}`;
        const { error: eUnggah } = await supabase.storage
          .from("lampiran-tugas")
          .upload(path, l.file);
        if (eUnggah) {
          gagal++;
          continue;
        }
        const { error: eSimpan } = await supabase
          .from("assignment_attachments")
          .insert({
            assignment_id: baru.id,
            jenis: "file",
            judul: l.judul.slice(0, 150),
            file_path: path,
          });
        if (eSimpan) {
          await supabase.storage.from("lampiran-tugas").remove([path]);
          gagal++;
        }
      }
    }

    setMenyimpan(false);
    setTeachingId("");
    setJudul("");
    setDeskripsi("");
    setDeadline("");
    setLampiran([]);
    setLinkBuka(false);
    setFormBuka(false);
    setPesan(
      gagal > 0
        ? `Gagal: tugas dibuat, tapi ${gagal} lampiran tidak berhasil diunggah.`
        : "Tugas berhasil dibuat.",
    );
    muatData(user.id);
  }

  async function handleHapus(id: number, judulTugas: string) {
    if (!confirm(`Hapus tugas "${judulTugas}"? Jawaban siswa ikut terhapus.`))
      return;

    const supabase = createClient();

    const { data: lamp } = await supabase
      .from("assignment_attachments")
      .select("file_path")
      .eq("assignment_id", id)
      .eq("jenis", "file");

    const daftarFile = (lamp ?? [])
      .map((x) => x.file_path)
      .filter((p): p is string => !!p);

    if (daftarFile.length > 0) {
      const { error: errFile } = await supabase.storage
        .from("lampiran-tugas")
        .remove(daftarFile);
      if (errFile) {
        setPesan("Gagal menghapus file lampiran. Tugas belum dihapus.");
        return;
      }
    }

    const { error } = await supabase.from("assignments").delete().eq("id", id);

    if (error) {
      setPesan("Gagal menghapus tugas.");
      return;
    }

    setPesan("Tugas dihapus.");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) muatData(user.id);
  }

  async function handleSalin(classId: number) {
    const kode = kodeMap[classId];
    if (!kode) return;
    try {
      await navigator.clipboard.writeText(kode);
      setSalinId(classId);
      setTimeout(() => setSalinId(null), 1800);
    } catch {
      setPesan("Gagal menyalin. Salin kodenya secara manual.");
    }
  }

  async function handleAcak(classId: number) {
    if (
      !confirm(
        `Buat kode baru untuk ${namaKelas(classId)}? Kode lama langsung tidak berlaku. Siswa yang sudah bergabung tidak terpengaruh.`,
      )
    )
      return;

    setPesan("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("regen_kode", {
      p_class_id: classId,
    });

    if (error || !data) {
      setPesan("Gagal membuat kode baru.");
      return;
    }

    setKodeMap((lama) => ({ ...lama, [classId]: data as string }));
    setPesan(`Kode baru untuk ${namaKelas(classId)} sudah dibuat.`);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const siap = !memuat && now > 0;
  const berjalan = tugas
    .filter((t) => new Date(t.deadline).getTime() >= now)
    .sort(
      (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime(),
    );
  const lewat = tugas
    .filter((t) => new Date(t.deadline).getTime() < now)
    .sort(
      (a, b) => new Date(b.deadline).getTime() - new Date(a.deadline).getTime(),
    );

  function kartu(t: Tugas) {
    const h = hitung(t.deadline, now);
    const info = infoPengajar(t.teaching_id);
    const jumlah = terkumpul[t.id] ?? 0;

    return (
      <li
        key={t.id}
        className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="pill pill-accent">{info.mapel}</span>
            <span className="pill pill-muted">{info.kelas}</span>
            <span className={`pill ${h.pill}`}>{h.teks}</span>
          </div>
          <p className="mt-2 text-base font-medium leading-snug">{t.judul}</p>
          {t.deskripsi && (
            <p className="mt-1 line-clamp-2 text-sm text-ink-2">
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
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span className="pill pill-ok num">{jumlah} terkumpul</span>
          <div className="flex gap-2">
            <Link
              href={`/guru/tugas/${t.id}`}
              className="btn btn-primary min-h-9 px-3 text-[13px]"
            >
              Lihat jawaban
            </Link>
            <button
              onClick={() => handleHapus(t.id, t.judul)}
              className="btn min-h-9 px-3 text-[13px] text-danger"
            >
              Hapus
            </button>
          </div>
        </div>
      </li>
    );
  }

  return (
    <Shell
      nama={nama}
      keterangan="Guru"
      nav={NAV_GURU}
      aktif="/guru"
      onLogout={handleLogout}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Tugas saya</h1>
          <p className="mt-1 text-sm text-ink-2">
            Buat tugas untuk kelas yang kamu ajar, lalu nilai jawaban siswa.
          </p>
        </div>
        {pengajar.length > 0 && (
          <button
            onClick={() => setFormBuka((v) => !v)}
            className={`btn shrink-0 self-start whitespace-nowrap ${
              formBuka ? "" : "btn-primary"
            }`}
          >
            {formBuka ? "Tutup form" : "Buat tugas"}
          </button>
        )}
      </div>

      <div className="card mt-6 grid grid-cols-3 divide-x divide-line">
        {[
          { k: "Kelas diajar", v: String(pengajar.length) },
          { k: "Tugas berjalan", v: String(berjalan.length) },
          { k: "Deadline lewat", v: String(lewat.length) },
        ].map((x) => (
          <div key={x.k} className="p-4 sm:p-5">
            <p className="text-xs text-ink-2 sm:text-sm">{x.k}</p>
            <p className="num mt-1 text-2xl font-semibold leading-none">
              {siap ? x.v : "--"}
            </p>
          </div>
        ))}
      </div>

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

      {siap && pengajar.length === 0 && (
        <p className="card mt-6 p-6 text-center text-sm text-ink-2">
          Kamu belum punya kelas atau mata pelajaran. Minta admin mengaturnya di
          menu Atur pengajar.
        </p>
      )}

      {formBuka && pengajar.length > 0 && (
        <form onSubmit={handleBuat} className="card mt-6 space-y-4 p-5">
          <h2 className="text-base font-semibold">Tugas baru</h2>

          <div className="space-y-1.5">
            <label htmlFor="mapelkelas" className="text-sm font-medium">
              Mata pelajaran dan kelas
            </label>
            <select
              id="mapelkelas"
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

          <div className="space-y-1.5">
            <label htmlFor="judul" className="text-sm font-medium">
              Judul tugas
            </label>
            <input
              id="judul"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              required
              className="input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deskripsi" className="text-sm font-medium">
              Petunjuk tugas (opsional)
            </label>
            <textarea
              id="deskripsi"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              rows={3}
              className="input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deadline" className="text-sm font-medium">
              Deadline
            </label>
            <input
              id="deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
              className="input"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Lampiran (opsional)</p>

            {lampiran.length > 0 && (
              <ul className="space-y-2">
                {lampiran.map((l) => (
                  <li
                    key={l.key}
                    className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm"
                  >
                    <span className="min-w-0 truncate">
                      <span className="text-ink-3">
                        {l.jenis === "file" ? "File" : "Link"}:{" "}
                      </span>
                      {l.judul}
                    </span>
                    <button
                      type="button"
                      onClick={() => buangLampiran(l.key)}
                      className="shrink-0 text-[13px] text-danger"
                    >
                      Buang
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {lampiran.length < MAKS_LAMPIRAN && (
              <div className="flex flex-wrap gap-2">
                <label className="btn cursor-pointer focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2">
                  Tambah file
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.txt,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                    onChange={(e) => {
                      tambahFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setLinkBuka((v) => !v)}
                  className="btn"
                >
                  Tambah link
                </button>
              </div>
            )}

            {linkBuka && (
              <div className="space-y-2 rounded-lg border border-line p-3">
                <input
                  value={linkJudul}
                  onChange={(e) => setLinkJudul(e.target.value)}
                  placeholder="Judul link (opsional)"
                  className="input"
                />
                <input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      tambahLink();
                    }
                  }}
                  inputMode="url"
                  placeholder="https://..."
                  className="input"
                />
                <button
                  type="button"
                  onClick={tambahLink}
                  className="btn btn-primary"
                >
                  Tambahkan
                </button>
              </div>
            )}

            <p className="text-xs text-ink-3">
              PDF, gambar, Word, PowerPoint, Excel, atau teks. Maksimal 10 MB
              per file dan 5 lampiran.
            </p>
          </div>

          <button
            type="submit"
            disabled={menyimpan}
            className={`btn btn-primary ${menyimpan ? "memuat" : ""}`}
          >
            {menyimpan ? "Menyimpan..." : "Buat tugas"}
          </button>
        </form>
      )}

      {siap && pengajar.length > 0 && (
        <section className="mt-8">
          <h2 className="text-base font-semibold">Kode kelas</h2>
          <p className="mt-1 text-sm text-ink-2">
            Bagikan kode ini ke siswa kelasmu. Siswa memasukkannya setelah login
            dengan Google.
          </p>
          <ul className="mt-3 space-y-3">
            {Array.from(new Set(pengajar.map((p) => p.class_id))).map((cid) => (
              <li
                key={cid}
                className="card flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <p className="text-sm font-medium">{namaKelas(cid)}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="num rounded-lg bg-surface-2 px-3 py-1.5 text-base font-semibold tracking-widest">
                    {kodeMap[cid] ?? "--------"}
                  </span>
                  <button
                    onClick={() => handleSalin(cid)}
                    disabled={!kodeMap[cid]}
                    className="btn min-h-9 px-3 text-[13px]"
                  >
                    {salinId === cid ? "Tersalin" : "Salin"}
                  </button>
                  <button
                    onClick={() => handleAcak(cid)}
                    className="btn min-h-9 px-3 text-[13px]"
                  >
                    Acak baru
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          Sedang berjalan
          <span className="pill pill-muted num">
            {siap ? berjalan.length : 0}
          </span>
        </h2>
        <ul className="mt-3 space-y-3">
          {!siap && <KartuSkeleton />}
          {siap && berjalan.length === 0 && (
            <li className="card p-6 text-center">
              <p className="text-sm font-medium">
                Belum ada tugas yang berjalan
              </p>
              <p className="mt-1 text-sm text-ink-2">
                Klik Buat tugas untuk memberi tugas ke kelasmu.
              </p>
            </li>
          )}
          {berjalan.map((t) => kartu(t))}
        </ul>
      </section>

      {siap && lewat.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            Deadline sudah lewat
            <span className="pill pill-muted num">{lewat.length}</span>
          </h2>
          <ul className="mt-3 space-y-3">{lewat.map((t) => kartu(t))}</ul>
        </section>
      )}
    </Shell>
  );
}
