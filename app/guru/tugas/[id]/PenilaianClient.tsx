"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";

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

const INPUT =
  "rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

function inisial(nama: string) {
  return (
    nama
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((k) => k.charAt(0).toUpperCase())
      .join("") || "?"
  );
}

export default function PenilaianClient() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assignmentId = Number(params.id);

  const [namaGuru, setNamaGuru] = useState("");
  const [judul, setJudul] = useState("");
  const [deadline, setDeadline] = useState("");
  const [infoMapel, setInfoMapel] = useState("");
  const [infoKelas, setInfoKelas] = useState("");
  const [siswa, setSiswa] = useState<Siswa[]>([]);
  const [kumpul, setKumpul] = useState<Kumpul[]>([]);
  const [form, setForm] = useState<Record<string, Form>>({});
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");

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
        setMemuat(false);
        return;
      }
      setJudul(tugas.judul);
      setDeadline(tugas.deadline);

      const { data: pengajar } = await supabase
        .from("teaching")
        .select("class_id, subject_id")
        .eq("id", tugas.teaching_id)
        .single();

      if (pengajar) {
        const { data: k } = await supabase
          .from("classes")
          .select("nama_kelas")
          .eq("id", pengajar.class_id)
          .single();
        if (k) setInfoKelas(k.nama_kelas);

        const { data: m } = await supabase
          .from("subjects")
          .select("nama_mapel")
          .eq("id", pengajar.subject_id)
          .single();
        if (m) setInfoMapel(m.nama_mapel);

        const { data: s } = await supabase
          .from("profiles")
          .select("id, nama")
          .eq("role", "siswa")
          .eq("class_id", pengajar.class_id)
          .order("nama");
        setSiswa(s ?? []);
      }

      await muatKumpul();
      setMemuat(false);
    }

    mulai();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router, assignmentId]);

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

  function berubah(k: Kumpul) {
    const f = form[k.student_id];
    if (!f) return false;
    const nilaiAsli = k.nilai !== null ? String(k.nilai) : "";
    return f.nilai !== nilaiAsli || f.komentar !== (k.komentar ?? "");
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
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const batas = deadline ? new Date(deadline).getTime() : 0;
  const jumlahKumpul = kumpul.length;
  const jumlahDinilai = kumpul.filter((k) => k.nilai !== null).length;
  const persen = siswa.length
    ? Math.round((jumlahKumpul / siswa.length) * 100)
    : 0;

  const urutan = (s: Siswa) => {
    const k = kumpul.find((x) => x.student_id === s.id);
    if (!k) return 2;
    return k.nilai === null ? 0 : 1;
  };
  const daftar = [...siswa].sort(
    (a, b) => urutan(a) - urutan(b) || a.nama.localeCompare(b.nama),
  );

  return (
    <Shell
      nama={namaGuru}
      keterangan="Guru"
      nav={[{ label: "Tugas", href: "/guru", icon: "tugas" }]}
      aktif="/guru"
      onLogout={handleLogout}
    >
      <Link href="/guru" className="text-sm font-bold text-[#2f3fc4]">
        &larr; Kembali ke tugas
      </Link>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {infoMapel && (
          <span className="rounded-md border-2 border-[#0f172a] bg-[#eef0ff] px-2 py-0.5 text-[11px] font-bold text-[#2f3fbf]">
            {infoMapel}
          </span>
        )}
        {infoKelas && (
          <span className="rounded-md border-2 border-[#0f172a] bg-[#b8f2c8] px-2 py-0.5 text-[11px] font-bold">
            {infoKelas}
          </span>
        )}
      </div>

      <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight">
        {judul || (memuat ? "Memuat..." : "Tugas")}
      </h1>
      {deadline && (
        <p className="mt-1 text-[15px] text-slate-600">
          Deadline{" "}
          {new Date(deadline).toLocaleString("id-ID", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
      )}

      <div className="mt-6 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] font-bold">
          <span>Pengumpulan</span>
          <span className="font-mono tabular-nums">
            {jumlahKumpul} dari {siswa.length} terkumpul, {jumlahDinilai}{" "}
            dinilai
          </span>
        </div>
        <div className="mt-2.5 h-3 overflow-hidden rounded-full border-2 border-[#0f172a] bg-slate-100">
          <div
            className="h-full bg-[#3ec28f] transition-all duration-700"
            style={{ width: `${persen}%` }}
          />
        </div>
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

      <p className="mt-4 text-xs text-slate-500">
        Kosongkan nilai lalu simpan kalau kamu ingin membuka kembali tugas ini
        supaya siswa bisa mengumpulkan ulang.
      </p>

      <ul className="mt-3 space-y-4">
        {memuat && <li className="text-sm text-slate-500">Memuat...</li>}
        {!memuat && siswa.length === 0 && (
          <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center text-sm text-slate-700">
            Belum ada siswa di kelas ini. Admin bisa memasukkan siswa di menu
            Pengguna.
          </li>
        )}
        {daftar.map((s) => {
          const k = kumpul.find((x) => x.student_id === s.id);
          const f = form[s.id] ?? { nilai: "", komentar: "" };
          const telat = k ? new Date(k.submitted_at).getTime() > batas : false;
          const dinilai = !!k && k.nilai !== null;
          const adaUbah = !!k && berubah(k);

          let chip = "bg-[#e5e7eb] text-[#374151]";
          let label = "Belum mengumpulkan";
          if (k) {
            if (dinilai) {
              chip = "bg-[#efe3ff] text-[#5a2ca0]";
              label = "Sudah dinilai";
            } else if (telat) {
              chip = "bg-[#ffe9d6] text-[#a8520a]";
              label = "Dikumpulkan (terlambat)";
            } else {
              chip = "bg-[#dff6e8] text-[#1f7a4d]";
              label = "Dikumpulkan";
            }
          }

          return (
            <li
              key={s.id}
              className="rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#0f172a] bg-[#b8f2c8] text-sm font-bold">
                    {inisial(s.nama)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-bold leading-tight">
                      {s.nama}
                    </p>
                    {k && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Dikumpulkan{" "}
                        {new Date(k.submitted_at).toLocaleString("id-ID", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    )}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-lg border-2 border-[#0f172a] px-2.5 py-1 text-xs font-bold ${chip}`}
                >
                  {label}
                </span>
              </div>

              {k && (
                <div className="mt-4 space-y-3">
                  {k.file_path && (
                    <button
                      onClick={() => handleUnduh(k.file_path as string)}
                      className="rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-2 text-[13px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
                    >
                      Unduh jawaban
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Nilai"
                      aria-label={`Nilai ${s.nama}`}
                      value={f.nilai}
                      onChange={(e) =>
                        ubahForm(s.id, { nilai: e.target.value })
                      }
                      className={`${INPUT} w-28`}
                    />
                    <input
                      placeholder="Komentar (opsional)"
                      aria-label={`Komentar untuk ${s.nama}`}
                      value={f.komentar}
                      onChange={(e) =>
                        ubahForm(s.id, { komentar: e.target.value })
                      }
                      className={`${INPUT} min-w-0 flex-1`}
                    />
                    <button
                      onClick={() => handleSimpan(k, s.nama)}
                      disabled={!adaUbah}
                      className={`rounded-xl border-2 px-5 py-2 text-[15px] font-bold transition ${
                        adaUbah
                          ? "border-[#0f172a] bg-[#2f3fc4] text-white shadow-[3px_3px_0_#0f172a] hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                          : "cursor-not-allowed border-slate-300 bg-white text-slate-400"
                      }`}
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
