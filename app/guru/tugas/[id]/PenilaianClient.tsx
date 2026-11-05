"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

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

export default function PenilaianPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const assignmentId = Number(params.id);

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
        .select("role")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role !== "guru") {
        router.replace("/login");
        return;
      }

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
      setPesan("Nilai harus berupa angka 0 sampai 100.");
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

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/guru" className="text-sm text-blue-600">
        &larr; Kembali ke dashboard
      </Link>

      <h1 className="mt-2 text-2xl font-bold">{judul || "Memuat..."}</h1>
      {deadline && (
        <p className="text-sm text-gray-500">
          Deadline:{" "}
          {new Date(deadline).toLocaleString("id-ID", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </p>
      )}

      {pesan && <p className="mt-2 text-sm text-blue-600">{pesan}</p>}

      <p className="mt-4 text-sm text-gray-500">
        {kumpul.length} dari {siswa.length} siswa sudah mengumpulkan.
      </p>

      <ul className="mt-2 space-y-3">
        {siswa.length === 0 && (
          <li className="text-sm text-gray-500">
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
            <li key={s.id} className="rounded-lg border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{s.nama}</p>
                {!k ? (
                  <span className="rounded-full bg-gray-200 px-3 py-1 text-xs font-medium text-gray-800">
                    Belum mengumpulkan
                  </span>
                ) : (
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      telat
                        ? "bg-orange-100 text-orange-800"
                        : "bg-green-100 text-green-800"
                    }`}
                  >
                    {telat ? "Dikumpulkan (terlambat)" : "Sudah dikumpulkan"}
                  </span>
                )}
              </div>

              {k && (
                <div className="mt-3 space-y-2">
                  <p className="text-sm text-gray-500">
                    Dikumpulkan:{" "}
                    {new Date(k.submitted_at).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>

                  {k.file_path && (
                    <button
                      onClick={() => handleUnduh(k.file_path as string)}
                      className="rounded-lg bg-gray-700 px-3 py-1 text-sm text-white"
                    >
                      Unduh jawaban
                    </button>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Nilai (0-100)"
                      value={f.nilai}
                      onChange={(e) =>
                        ubahForm(s.id, { nilai: e.target.value })
                      }
                      className="w-32 rounded-lg border p-2"
                    />
                    <input
                      placeholder="Komentar (opsional)"
                      value={f.komentar}
                      onChange={(e) =>
                        ubahForm(s.id, { komentar: e.target.value })
                      }
                      className="flex-1 rounded-lg border p-2"
                    />
                    <button
                      onClick={() => handleSimpan(k, s.nama)}
                      className="rounded-lg bg-blue-600 px-4 py-2 text-white"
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
    </main>
  );
}
