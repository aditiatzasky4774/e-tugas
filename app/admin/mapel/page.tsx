"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Mapel = {
  id: number;
  nama_mapel: string;
};

export default function KelolaMapelPage() {
  const router = useRouter();
  const [daftar, setDaftar] = useState<Mapel[]>([]);
  const [namaMapel, setNamaMapel] = useState("");
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("subjects")
      .select("*")
      .order("nama_mapel");

    if (error) {
      setPesan("Gagal memuat data mata pelajaran.");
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
    const { error } = await supabase.from("subjects").insert({
      nama_mapel: namaMapel.trim(),
    });

    if (error) {
      setPesan("Gagal menambah mata pelajaran.");
      return;
    }

    setNamaMapel("");
    muatData();
  }

  async function handleHapus(id: number, nama: string) {
    if (!confirm(`Hapus mata pelajaran ${nama}?`)) return;

    const supabase = createClient();
    const { error } = await supabase.from("subjects").delete().eq("id", id);

    if (error) {
      setPesan("Gagal menghapus mata pelajaran.");
      return;
    }
    muatData();
  }

  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/admin" className="text-sm text-blue-600">
        &larr; Kembali ke dashboard
      </Link>

      <h1 className="mt-2 text-2xl font-bold">Kelola Mata Pelajaran</h1>

      <form onSubmit={handleTambah} className="mt-4 flex gap-2">
        <input
          placeholder="Nama mapel (contoh: Pemrograman Web)"
          value={namaMapel}
          onChange={(e) => setNamaMapel(e.target.value)}
          required
          className="flex-1 rounded-lg border p-2"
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
          <li className="text-sm text-gray-500">Belum ada mata pelajaran.</li>
        )}
        {daftar.map((m) => (
          <li
            key={m.id}
            className="flex items-center justify-between rounded-lg border p-3"
          >
            <p className="font-medium">{m.nama_mapel}</p>
            <button
              onClick={() => handleHapus(m.id, m.nama_mapel)}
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
