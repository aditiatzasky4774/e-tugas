"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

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

const JAM = 60 * 60 * 1000;
const MAKS_UKURAN = 10 * 1024 * 1024;
const EKSTENSI = ["pdf", "doc", "docx", "png", "jpg", "jpeg", "zip"];

function sisaWaktu(selisih: number) {
  const totalMenit = Math.floor(selisih / (60 * 1000));
  const hari = Math.floor(totalMenit / (60 * 24));
  const jam = Math.floor((totalMenit % (60 * 24)) / 60);
  const menit = totalMenit % 60;
  if (hari > 0) return `sisa ${hari} hari ${jam} jam`;
  if (jam > 0) return `sisa ${jam} jam ${menit} menit`;
  return `sisa ${menit} menit`;
}

export default function SiswaPage() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [nama, setNama] = useState("");
  const [pengajar, setPengajar] = useState<Pengajar[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [tugas, setTugas] = useState<Tugas[]>([]);
  const [kumpul, setKumpul] = useState<Kumpul[]>([]);
  const [now, setNow] = useState(0);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [pesan, setPesan] = useState("");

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
        .select("nama, role")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role !== "siswa") {
        router.replace("/login");
        return;
      }
      setUserId(user.id);
      setNama(profile.nama);

      const { data: t } = await supabase
        .from("teaching")
        .select("id, class_id, subject_id");
      setPengajar(t ?? []);

      const { data: m } = await supabase
        .from("subjects")
        .select("id, nama_mapel");
      setMapel(m ?? []);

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

  function hitungStatus(t: Tugas) {
    const k = kumpul.find((x) => x.assignment_id === t.id);
    const batas = new Date(t.deadline).getTime();
    const selisih = batas - now;

    if (k && k.nilai !== null) {
      return {
        urutan: 3,
        label: `Sudah dinilai: ${k.nilai}`,
        warna: "bg-purple-100 text-purple-800",
        info: k.komentar ? `Komentar guru: ${k.komentar}` : "",
      };
    }
    if (k) {
      const telat = new Date(k.submitted_at).getTime() > batas;
      return {
        urutan: 2,
        label: telat ? "Dikumpulkan (terlambat)" : "Sudah dikumpulkan",
        warna: telat
          ? "bg-orange-100 text-orange-800"
          : "bg-green-100 text-green-800",
        info: "",
      };
    }
    if (selisih < 0) {
      return {
        urutan: 1,
        label: "Terlambat",
        warna: "bg-gray-200 text-gray-800",
        info: "Deadline sudah lewat",
      };
    }
    if (selisih < 24 * JAM) {
      return {
        urutan: 0,
        label: "Belum dikumpulkan",
        warna: "bg-red-100 text-red-800",
        info: sisaWaktu(selisih),
      };
    }
    if (selisih < 3 * 24 * JAM) {
      return {
        urutan: 0,
        label: "Belum dikumpulkan",
        warna: "bg-yellow-100 text-yellow-800",
        info: sisaWaktu(selisih),
      };
    }
    return {
      urutan: 0,
      label: "Belum dikumpulkan",
      warna: "bg-blue-100 text-blue-800",
      info: sisaWaktu(selisih),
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

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Siswa</h1>
          <p className="text-sm text-gray-500">Halo, {nama || "..."}</p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-600 px-4 py-2 text-white"
        >
          Keluar
        </button>
      </div>

      <h2 className="mt-6 text-lg font-semibold">Tugas Saya</h2>

      {pesan && <p className="mt-2 text-sm text-blue-600">{pesan}</p>}

      <ul className="mt-2 space-y-3">
        {!siap && <li className="text-sm text-gray-500">Memuat...</li>}
        {siap && daftar.length === 0 && (
          <li className="text-sm text-gray-500">
            Belum ada tugas untuk kelasmu.
          </li>
        )}
        {daftar.map(({ t, s }) => {
          const k = kumpul.find((x) => x.assignment_id === t.id);
          const sudahDinilai = !!k && k.nilai !== null;

          return (
            <li key={t.id} className="rounded-lg border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{t.judul}</p>
                  <p className="text-sm text-gray-500">
                    {namaMapel(t.teaching_id)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${s.warna}`}
                >
                  {s.label}
                </span>
              </div>

              {t.deskripsi && <p className="mt-2 text-sm">{t.deskripsi}</p>}

              <p className="mt-2 text-sm text-gray-500">
                Deadline:{" "}
                {new Date(t.deadline).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
                {s.info && ` (${s.info})`}
              </p>

              {k?.file_path && (
                <p className="mt-2 text-sm">
                  File terkumpul:{" "}
                  <span className="font-medium">
                    {k.file_path.split("/").pop()?.replace(/^\d+-/, "")}
                  </span>
                </p>
              )}

              {!sudahDinilai && (
                <label className="mt-3 block text-sm">
                  <span className="text-gray-500">
                    {k ? "Ganti jawaban:" : "Kumpulkan jawaban:"}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.zip"
                    disabled={uploadingId === t.id}
                    onChange={(e) => {
                      handleUpload(t, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                    className="mt-1 block w-full text-sm"
                  />
                  {uploadingId === t.id && (
                    <span className="text-blue-600">Mengunggah...</span>
                  )}
                </label>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
