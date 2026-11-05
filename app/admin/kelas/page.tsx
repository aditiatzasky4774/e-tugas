"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Kelas = {
  id: number;
  nama_kelas: string;
  tahun_ajaran: string | null;
};

export default function KelolaKelasPage() {
  const router = useRouter();
  const [daftar, setDaftar] = useState<Kelas[]>([]);
  const [namaKelas, setNamaKelas] = useState("");
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .order("nama_kelas");

    if (error) {
      setPesan("Gagal memuat data kelas.");
      return;
    }
    setDaftar(data ?? []);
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
    const { error } = await supabase.from("classes").insert({
      nama_kelas: namaKelas.trim(),
      tahun_ajaran: tahunAjaran.trim() || null,
    });

    if (error) {
      setPesan("Gagal menambah kelas.");
      return;
    }

    setNamaKelas("");
    setTahunAjaran("");
    muatData();
  }

  async function handleHapus(id: number, nama: string) {
    if (!confirm(`Hapus kelas ${nama}?`)) return;

    const supabase = createClient();
    const { error } = await supabase.from("classes").delete().eq("id", id);

    if (error) {
      setPesan("Gagal menghapus kelas.");
      return;
    }
    muatData();
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/admin" className="text-sm text-blue-600">
        &larr; Kembali ke dashboard
      </Link>

      <h1 className="mt-2 text-2xl font-bold">Kelola Kelas</h1>

      <form onSubmit={handleTambah} className="mt-4 flex flex-wrap gap-2">
        <input
          placeholder="Nama kelas (contoh: XI RPL 1)"
          value={namaKelas}
          onChange={(e) => setNamaKelas(e.target.value)}
          required
          className="flex-1 rounded-lg border p-2"
        />
        <input
          placeholder="Tahun ajaran (2026/2027)"
          value={tahunAjaran}
          onChange={(e) => setTahunAjaran(e.target.value)}
          className="w-48 rounded-lg border p-2"
        />
        <button
          type="submit"
          className="rounded-lg bg-blue-600 px-4 py-2 text-white"
        >
          Tambah
        </button>
      </form>

      {pesan && <p className="mt-2 text-sm text-red-600">{pesan}</p>}

      <ul className="mt-6 space-y-2">
        {daftar.length === 0 && (
          <li className="text-sm text-gray-500">Belum ada kelas.</li>
        )}
        {daftar.map((k) => (
          <li
            key={k.id}
            className="flex items-center justify-between rounded-lg border p-3"
          >
            <div>
              <p className="font-medium">{k.nama_kelas}</p>
              <p className="text-sm text-gray-500">
                {k.tahun_ajaran ?? "-"}
              </p>
            </div>
            <button
              onClick={() => handleHapus(k.id, k.nama_kelas)}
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