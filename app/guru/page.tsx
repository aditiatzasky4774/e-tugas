"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

type Pengajar = {
  id: number;
  class_id: number;
  subject_id: number;
};
type Kelas = { id: number; nama_kelas: string };
type Mapel = { id: number; nama_mapel: string };
type Tugas = {
  id: number;
  teaching_id: number;
  judul: string;
  deskripsi: string | null;
  deadline: string;
};

export default function GuruPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [pengajar, setPengajar] = useState<Pengajar[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [tugas, setTugas] = useState<Tugas[]>([]);

  const [teachingId, setTeachingId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [deadline, setDeadline] = useState("");
  const [pesan, setPesan] = useState("");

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

    const { data: a, error } = await supabase
      .from("assignments")
      .select("id, teaching_id, judul, deskripsi, deadline")
      .order("deadline", { ascending: true });

    if (error) {
      setPesan("Gagal memuat daftar tugas.");
      return;
    }
    setTugas(a ?? []);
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

  function labelPengajar(teachingId: number) {
    const p = pengajar.find((x) => x.id === teachingId);
    if (!p) return "?";
    return `${namaMapel(p.subject_id)} - ${namaKelas(p.class_id)}`;
  }

  async function handleBuat(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("assignments").insert({
      teaching_id: Number(teachingId),
      judul: judul.trim(),
      deskripsi: deskripsi.trim() || null,
      deadline: new Date(deadline).toISOString(),
    });

    if (error) {
      setPesan("Gagal membuat tugas.");
      return;
    }

    setTeachingId("");
    setJudul("");
    setDeskripsi("");
    setDeadline("");
    setPesan("Tugas berhasil dibuat.");
    muatData(user.id);
  }

  async function handleHapus(id: number, judulTugas: string) {
    if (!confirm(`Hapus tugas "${judulTugas}"?`)) return;

    const supabase = createClient();
    const { error } = await supabase.from("assignments").delete().eq("id", id);

    if (error) {
      setPesan("Gagal menghapus tugas.");
      return;
    }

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

  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard Guru</h1>
          <p className="text-sm text-gray-500">Halo, {nama || "..."}</p>
        </div>
        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-600 px-4 py-2 text-white"
        >
          Keluar
        </button>
      </div>

      <h2 className="mt-6 text-lg font-semibold">Buat Tugas Baru</h2>

      {pengajar.length === 0 ? (
        <p className="mt-2 text-sm text-gray-500">
          Kamu belum punya kelas atau mapel. Minta admin mengaturnya di Atur
          Pengajar.
        </p>
      ) : (
        <form onSubmit={handleBuat} className="mt-2 space-y-2">
          <select
            value={teachingId}
            onChange={(e) => setTeachingId(e.target.value)}
            required
            className="w-full rounded-lg border p-2"
          >
            <option value="">- Pilih mapel dan kelas -</option>
            {pengajar.map((p) => (
              <option key={p.id} value={p.id}>
                {namaMapel(p.subject_id)} - {namaKelas(p.class_id)}
              </option>
            ))}
          </select>

          <input
            placeholder="Judul tugas"
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            required
            className="w-full rounded-lg border p-2"
          />

          <textarea
            placeholder="Deskripsi atau petunjuk tugas (opsional)"
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            rows={3}
            className="w-full rounded-lg border p-2"
          />

          <label className="block text-sm text-gray-500">
            Deadline
            <input
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border p-2"
            />
          </label>

          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-4 py-2 text-white"
          >
            Buat Tugas
          </button>
        </form>
      )}

      {pesan && <p className="mt-2 text-sm text-green-700">{pesan}</p>}

      <h2 className="mt-8 text-lg font-semibold">Tugas yang Sudah Dibuat</h2>

      <ul className="mt-2 space-y-2">
        {tugas.length === 0 && (
          <li className="text-sm text-gray-500">Belum ada tugas.</li>
        )}
        {tugas.map((t) => (
          <li
            key={t.id}
            className="flex items-start justify-between rounded-lg border p-3"
          >
            <div>
              <p className="font-medium">{t.judul}</p>
              <p className="text-sm text-gray-500">
                {labelPengajar(t.teaching_id)}
              </p>
              <p className="text-sm text-gray-500">
                Deadline:{" "}
                {new Date(t.deadline).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </div>
            <div className="flex gap-2">
              <Link
                href={`/guru/tugas/${t.id}`}
                className="rounded-lg bg-blue-600 px-3 py-1 text-sm text-white"
              >
                Lihat Jawaban
              </Link>
              <button
                onClick={() => handleHapus(t.id, t.judul)}
                className="rounded-lg bg-red-600 px-3 py-1 text-sm text-white"
              >
                Hapus
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
