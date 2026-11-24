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

const INPUT =
  "rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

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
      <Link href="/guru" className="text-sm font-bold text-[#2f3fc4]">
        &larr; Kembali ke daftar tugas
      </Link>

      <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight">
        {judul || "Memuat..."}
      </h1>
      {deadline && (
        <p className="mt-1 text-[15px] text-slate-600">
          Ditutup{" "}
          {new Date(deadline).toLocaleString("id-ID", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
      )}

      <div className="mt-6 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[5px_5px_0_#0f172a]">
        <div className="flex items-baseline justify-between">
          <p className="font-bold">Pengumpulan</p>
          <p className="text-sm text-slate-600">
            {kumpul.length} dari {siswa.length} siswa
          </p>
        </div>
        <div className="mt-3 h-4 overflow-hidden rounded-full border-2 border-[#0f172a] bg-[#eef0ff]">
          <div
            className="h-full bg-[#2f3fc4]"
            style={{ width: `${persen}%` }}
          />
        </div>
      </div>

      {pesan && (
        <p
          className={`mt-4 rounded-lg border-2 px-3 py-2 text-sm font-medium ${
            pesan.startsWith("Gagal") || pesan.includes("tidak ditemukan")
              ? "border-[#c2371f] bg-[#fbe4de] text-[#c2371f]"
              : "border-[#1f7a4d] bg-[#d9f5e5] text-[#1f7a4d]"
          }`}
        >
          {pesan}
        </p>
      )}

      <ul className="mt-6 space-y-4">
        {siswa.length === 0 && (
          <li className="text-sm text-slate-600">
            Belum ada siswa di kelas ini.
          </li>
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
            <li
              key={s.id}
              className="rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a]"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[16px] font-bold">{s.nama}</p>
                {!k ? (
                  <span className="rounded-full border-2 border-[#0f172a] bg-slate-200 px-3 py-0.5 text-xs font-bold">
                    Belum mengumpulkan
                  </span>
                ) : (
                  <span
                    className={`rounded-full border-2 border-[#0f172a] px-3 py-0.5 text-xs font-bold ${
                      telat ? "bg-[#ffd23f]" : "bg-[#b8f2c8]"
                    }`}
                  >
                    {telat ? "Terlambat" : "Tepat waktu"}
                  </span>
                )}
              </div>

              {k && (
                <div className="mt-3 space-y-3">
                  <p className="text-sm text-slate-600">
                    Dikumpulkan{" "}
                    {new Date(k.submitted_at).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>

                  {k.file_path && (
                    <button
                      onClick={() => handleUnduh(k.file_path as string)}
                      className="rounded-lg border-2 border-[#0f172a] bg-white px-3 py-1.5 text-[13px] font-bold shadow-[2px_2px_0_#0f172a]"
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
                      className={`${INPUT} w-32`}
                    />
                    <input
                      placeholder="Komentar (opsional)"
                      value={f.komentar}
                      onChange={(e) =>
                        ubahForm(s.id, { komentar: e.target.value })
                      }
                      className={`${INPUT} min-w-[180px] flex-1`}
                    />
                    <button
                      onClick={() => handleSimpan(k, s.nama)}
                      className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fc4] px-5 py-2 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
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
