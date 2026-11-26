"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_GURU } from "@/components/guruNav";

type Siswa = { id: string; nama: string };
type Kumpul = {
  id: number;
  student_id: string;
  file_path: string | null;
  submitted_at: string;
  nilai: number | null;
  komentar: string | null;
};
type Form = { nilai: string; komentar: string };

type Lampiran = {
  id: number;
  jenis: "file" | "link";
  judul: string;
  url: string | null;
  file_path: string | null;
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

function PenilaianIsi() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assignmentId = Number(params.id);

  const [namaGuru, setNamaGuru] = useState("");
  const [judul, setJudul] = useState("");
  const [deadline, setDeadline] = useState("");
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [kumpul, setKumpul] = useState<Kumpul[]>([]);
  const [form, setForm] = useState<Record<string, Form>>({});
  const [pesan, setPesan] = useState("");
  const [lampiran, setLampiran] = useState<Lampiran[]>([]);
  const [linkBuka, setLinkBuka] = useState(false);
  const [linkJudul, setLinkJudul] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [sibuk, setSibuk] = useState(false);

  async function muatKumpul() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("submissions")
      .select("id, student_id, file_path, submitted_at, nilai, komentar")
      .eq("assignment_id", assignmentId);

    if (error) {
      setPesan("Gagal memuat pengumpulan.");
      return;
    }

    const rows = (data ?? []) as Kumpul[];
    setKumpul(rows);
    setForm((lama) => {
      const baru = { ...lama };
      for (const r of rows) {
        if (!baru[r.student_id]) {
          baru[r.student_id] = {
            nilai: r.nilai !== null ? String(r.nilai) : "",
            komentar: r.komentar ?? "",
          };
        }
      }
      return baru;
    });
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
      setNamaGuru(profile.nama);

      const { data: tugas } = await supabase
        .from("assignments")
        .select("judul, deadline, teaching_id")
        .eq("id", assignmentId)
        .single();

      if (!tugas) {
        setPesan("Tugas tidak ditemukan.");
        return;
      }
      setJudul(tugas.judul);
      setDeadline(tugas.deadline);

      const { data: pengajar } = await supabase
        .from("teaching")
        .select("class_id")
        .eq("id", tugas.teaching_id)
        .single();

      if (pengajar) {
        const { data: s } = await supabase
          .from("profiles")
          .select("id, nama")
          .eq("role", "siswa")
          .eq("class_id", pengajar.class_id)
          .order("nama");
        setSiswa(s ?? []);
      }

      await muatKumpul();
    }

    mulai();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, assignmentId]);

  async function muatLampiran() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("assignment_attachments")
      .select("id, jenis, judul, url, file_path")
      .eq("assignment_id", assignmentId)
      .order("id", { ascending: true });

    if (error) {
      setPesan("Gagal memuat lampiran.");
      return;
    }
    setLampiran((data ?? []) as Lampiran[]);
  }

  async function bukaLampiran(l: Lampiran) {
    if (!l.file_path) return;
    const ekstensi = l.file_path.split(".").pop()?.toLowerCase() ?? "";
    const bisaDitampilkan = ["pdf", "jpg", "jpeg", "png", "txt"].includes(
      ekstensi,
    );

    const jendela = window.open("", "_blank");
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from("lampiran-tugas")
      .createSignedUrl(
        l.file_path,
        60,
        bisaDitampilkan ? undefined : { download: l.judul },
      );

    if (error || !data) {
      jendela?.close();
      setPesan("Gagal membuka lampiran. Coba lagi.");
      return;
    }
    if (jendela) jendela.location.href = data.signedUrl;
    else window.location.href = data.signedUrl;
  }

  async function tambahFile(file: File | undefined) {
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
    setSibuk(true);
    const supabase = createClient();
    const namaAman = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${assignmentId}/${crypto.randomUUID()}-${namaAman}`;

    const { error: eUnggah } = await supabase.storage
      .from("lampiran-tugas")
      .upload(path, file);
    if (eUnggah) {
      setPesan("Gagal mengunggah file lampiran.");
      setSibuk(false);
      return;
    }

    const { error: eSimpan } = await supabase
      .from("assignment_attachments")
      .insert({
        assignment_id: assignmentId,
        jenis: "file",
        judul: file.name.slice(0, 150),
        file_path: path,
      });
    if (eSimpan) {
      await supabase.storage.from("lampiran-tugas").remove([path]);
      setPesan("Gagal mencatat lampiran.");
      setSibuk(false);
      return;
    }

    setSibuk(false);
    setPesan("Lampiran ditambahkan.");
    await muatLampiran();
  }

  async function tambahLink() {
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
    setSibuk(true);
    const supabase = createClient();
    const { error } = await supabase.from("assignment_attachments").insert({
      assignment_id: assignmentId,
      jenis: "link",
      judul: (linkJudul.trim() || url).slice(0, 150),
      url,
    });
    setSibuk(false);

    if (error) {
      setPesan("Gagal menambahkan link.");
      return;
    }
    setLinkJudul("");
    setLinkUrl("");
    setLinkBuka(false);
    setPesan("Lampiran ditambahkan.");
    await muatLampiran();
  }

  async function hapusLampiran(l: Lampiran) {
    if (!confirm(`Hapus lampiran "${l.judul}"?`)) return;

    setPesan("");
    setSibuk(true);
    const supabase = createClient();

    if (l.jenis === "file" && l.file_path) {
      const { error: eFile } = await supabase.storage
        .from("lampiran-tugas")
        .remove([l.file_path]);
      if (eFile) {
        setPesan("Gagal menghapus file lampiran.");
        setSibuk(false);
        return;
      }
    }

    const { error } = await supabase
      .from("assignment_attachments")
      .delete()
      .eq("id", l.id);
    setSibuk(false);

    if (error) {
      setPesan("Gagal menghapus lampiran.");
      return;
    }
    setPesan("Lampiran dihapus.");
    await muatLampiran();
  }

  function ubahForm(studentId: string, perubahan: Partial<Form>) {
    setForm((lama) => ({
      ...lama,
      [studentId]: {
        nilai: lama[studentId]?.nilai ?? "",
        komentar: lama[studentId]?.komentar ?? "",
        ...perubahan,
      },
    }));
  }

  async function handleUnduh(path: string) {
    const supabase = createClient();
    const { data, error } = await supabase.storage
      .from("jawaban")
      .createSignedUrl(path, 60, { download: true });

    if (error || !data) {
      setPesan("Gagal membuat link unduhan.");
      return;
    }
    window.location.href = data.signedUrl;
  }

  async function handleSimpan(k: Kumpul, namaSiswa: string) {
    setPesan("");
    const f = form[k.student_id] ?? { nilai: "", komentar: "" };

    const angka = f.nilai.trim() === "" ? null : Number(f.nilai);
    if (angka !== null && (Number.isNaN(angka) || angka < 0 || angka > 100)) {
      setPesan("Gagal: nilai harus berupa angka 0 sampai 100.");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("submissions")
      .update({ nilai: angka, komentar: f.komentar.trim() || null })
      .eq("id", k.id);

    if (error) {
      setPesan(`Gagal menyimpan nilai ${namaSiswa}.`);
      return;
    }

    setPesan(`Nilai ${namaSiswa} berhasil disimpan.`);
    await muatKumpul();
    await muatLampiran();
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const persen = siswa.length
    ? Math.round((kumpul.length / siswa.length) * 100)
    : 0;

  return (
    <Shell
      nama={namaGuru}
      keterangan="Guru"
      nav={NAV_GURU}
      aktif="/guru"
      onLogout={handleLogout}
    >
      <Link
        href="/guru"
        className="text-sm font-medium text-accent-ink hover:underline"
      >
        &larr; Kembali ke daftar tugas
      </Link>

      <h1 className="mt-2 text-2xl font-semibold tracking-tight">
        {judul || "Memuat..."}
      </h1>
      {deadline && (
        <p className="mt-1 text-sm text-ink-2">
          Ditutup{" "}
          {new Date(deadline).toLocaleString("id-ID", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
      )}

      <div className="card mt-6 p-4 sm:p-5">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-medium">Pengumpulan</p>
          <p className="num text-sm text-ink-2">
            {kumpul.length} dari {siswa.length} siswa
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-accent" style={{ width: `${persen}%` }} />
        </div>
      </div>

      {pesan && (
        <p
          className={`mt-4 rounded-lg px-3 py-2 text-sm ${
            pesan.startsWith("Gagal") || pesan.includes("tidak ditemukan")
              ? "bg-danger-soft text-danger"
              : "bg-ok-soft text-ok"
          }`}
        >
          {pesan}
        </p>
      )}

      <section className="card mt-4 p-4 sm:p-5">
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-medium">Lampiran tugas</p>
          <p className="num text-sm text-ink-2">
            {lampiran.length} dari {MAKS_LAMPIRAN}
          </p>
        </div>

        {lampiran.length === 0 ? (
          <p className="mt-2 text-sm text-ink-2">Belum ada lampiran.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {lampiran.map((l) => (
              <li
                key={l.id}
                className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 text-sm"
              >
                <span className="min-w-0 truncate">
                  <span className="text-ink-3">
                    {l.jenis === "file" ? "File" : "Link"}:{" "}
                  </span>
                  {l.judul}
                </span>
                <span className="flex shrink-0 gap-3 text-[13px]">
                  {l.jenis === "link" && l.url?.startsWith("https://") ? (
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-accent-ink hover:underline"
                    >
                      Buka
                    </a>
                  ) : l.jenis === "file" ? (
                    <button
                      type="button"
                      onClick={() => bukaLampiran(l)}
                      className="font-medium text-accent-ink hover:underline"
                    >
                      Buka
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => hapusLampiran(l)}
                    disabled={sibuk}
                    className="text-danger"
                  >
                    Hapus
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        {lampiran.length < MAKS_LAMPIRAN && (
          <div className="mt-3 flex flex-wrap gap-2">
            <label
              className={`btn cursor-pointer focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 ${
                sibuk ? "pointer-events-none opacity-60" : ""
              }`}
            >
              {sibuk ? "Memproses..." : "Tambah file"}
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.txt,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
                disabled={sibuk}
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
          <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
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
                if (e.key === "Enter") tambahLink();
              }}
              inputMode="url"
              placeholder="https://..."
              className="input"
            />
            <button
              type="button"
              onClick={tambahLink}
              disabled={sibuk}
              className="btn btn-primary"
            >
              Tambahkan
            </button>
          </div>
        )}
      </section>

      <ul className="mt-6 space-y-3">
        {siswa.length === 0 && (
          <li className="text-sm text-ink-2">Belum ada siswa di kelas ini.</li>
        )}
        {siswa.map((s) => {
          const k = kumpul.find((x) => x.student_id === s.id);
          const f = form[s.id] ?? { nilai: "", komentar: "" };
          const telat =
            k && deadline
              ? new Date(k.submitted_at).getTime() >
                new Date(deadline).getTime()
              : false;

          return (
            <li key={s.id} className="card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-base font-medium">{s.nama}</p>
                {!k ? (
                  <span className="pill pill-muted">Belum mengumpulkan</span>
                ) : (
                  <span className={`pill ${telat ? "pill-warn" : "pill-ok"}`}>
                    {telat ? "Terlambat" : "Tepat waktu"}
                  </span>
                )}
              </div>

              {k && (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-ink-2">
                    Dikumpulkan{" "}
                    {new Date(k.submitted_at).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>

                  {k.file_path && (
                    <button
                      onClick={() => handleUnduh(k.file_path as string)}
                      className="btn min-h-9 px-3 text-[13px]"
                    >
                      Unduh jawaban
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Nilai 0-100"
                      value={f.nilai}
                      onChange={(e) =>
                        ubahForm(s.id, { nilai: e.target.value })
                      }
                      className="input w-32"
                    />
                    <input
                      placeholder="Komentar (opsional)"
                      value={f.komentar}
                      onChange={(e) =>
                        ubahForm(s.id, { komentar: e.target.value })
                      }
                      className="input min-w-[180px] flex-1"
                    />
                    <button
                      onClick={() => handleSimpan(k, s.nama)}
                      className="btn btn-primary"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Shell>
  );
}

export default function PenilaianPage() {
  return (
    <Suspense fallback={<main className="p-6">Memuat...</main>}>
      <PenilaianIsi />
    </Suspense>
  );
}
