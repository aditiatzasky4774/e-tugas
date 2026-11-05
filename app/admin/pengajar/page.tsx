"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Guru = { id: string; nama: string };
type Kelas = { id: number; nama_kelas: string };
type Mapel = { id: number; nama_mapel: string };
type Pengajar = {
  id: number;
  teacher_id: string;
  class_id: number;
  subject_id: number;
};

export default function AturPengajarPage() {
  const router = useRouter();
  const [guru, setGuru] = useState<Guru[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [daftar, setDaftar] = useState<Pengajar[]>([]);

  const [guruId, setGuruId] = useState("");
  const [kelasId, setKelasId] = useState("");
  const [mapelId, setMapelId] = useState("");
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();

    const { data: g } = await supabase
      .from("profiles")
      .select("id, nama")
      .eq("role", "guru")
      .order("nama");
    setGuru(g ?? []);

    const { data: k } = await supabase
      .from("classes")
      .select("id, nama_kelas")
      .order("nama_kelas");
    setKelas(k ?? []);

    const { data: m } = await supabase
      .from("subjects")
      .select("id, nama_mapel")
      .order("nama_mapel");
    setMapel(m ?? []);

    const { data: t, error } = await supabase
      .from("teaching")
      .select("id, teacher_id, class_id, subject_id")
      .order("id");

    if (error) {
      setPesan("Gagal memuat data pengajar.");
      return;
    }
    setDaftar(t ?? []);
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

      if (!profile || profile.role !== "admin") {
        router.replace("/login");
        return;
      }

      muatData();
    }

    mulai();
  }, [router]);

  async function handleTambah(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");

    const supabase = createClient();
    const { error } = await supabase.from("teaching").insert({
      teacher_id: guruId,
      class_id: Number(kelasId),
      subject_id: Number(mapelId),
    });

    if (error) {
      setPesan(
        error.code === "23505"
          ? "Kombinasi guru, kelas, dan mapel itu sudah ada."
          : "Gagal menambah data pengajar.",
      );
      return;
    }

    setGuruId("");
    setKelasId("");
    setMapelId("");
    muatData();
  }

  async function handleHapus(id: number) {
    if (!confirm("Hapus data pengajar ini?")) return;

    const supabase = createClient();
    const { error } = await supabase.from("teaching").delete().eq("id", id);

    if (error) {
      setPesan("Gagal menghapus data pengajar.");
      return;
    }
    muatData();
  }

  const namaGuru = (id: string) => guru.find((g) => g.id === id)?.nama ?? "?";
  const namaKelas = (id: number) =>
    kelas.find((k) => k.id === id)?.nama_kelas ?? "?";
  const namaMapel = (id: number) =>
    mapel.find((m) => m.id === id)?.nama_mapel ?? "?";

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/admin" className="text-sm text-blue-600">
        &larr; Kembali ke dashboard
      </Link>

      <h1 className="mt-2 text-2xl font-bold">Atur Pengajar</h1>

      <form onSubmit={handleTambah} className="mt-4 flex flex-wrap gap-2">
        <select
          value={guruId}
          onChange={(e) => setGuruId(e.target.value)}
          required
          className="rounded-lg border p-2"
        >
          <option value="">- Pilih guru -</option>
          {guru.map((g) => (
            <option key={g.id} value={g.id}>
              {g.nama}
            </option>
          ))}
        </select>

        <select
          value={kelasId}
          onChange={(e) => setKelasId(e.target.value)}
          required
          className="rounded-lg border p-2"
        >
          <option value="">- Pilih kelas -</option>
          {kelas.map((k) => (
            <option key={k.id} value={k.id}>
              {k.nama_kelas}
            </option>
          ))}
        </select>

        <select
          value={mapelId}
          onChange={(e) => setMapelId(e.target.value)}
          required
          className="rounded-lg border p-2"
        >
          <option value="">- Pilih mapel -</option>
          {mapel.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nama_mapel}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-white"
        >
          Tambah
        </button>
      </form>

      {guru.length === 0 && (
        <p className="mt-2 text-sm text-gray-500">
          Belum ada akun berperan guru. Ubah dulu di Kelola Pengguna.
        </p>
      )}

      {pesan && <p className="mt-2 text-sm text-red-600">{pesan}</p>}

      <ul className="mt-6 space-y-2">
        {daftar.length === 0 && (
          <li className="text-sm text-gray-500">Belum ada data pengajar.</li>
        )}
        {daftar.map((t) => (
          <li
            key={t.id}
            className="flex items-center justify-between rounded-lg border p-3"
          >
            <div>
              <p className="font-medium">{namaGuru(t.teacher_id)}</p>
              <p className="text-sm text-gray-500">
                {namaMapel(t.subject_id)} - {namaKelas(t.class_id)}
              </p>
            </div>
            <button
              onClick={() => handleHapus(t.id)}
              className="rounded-lg bg-red-600 px-3 py-1 text-sm text-white"
            >
              Hapus
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
