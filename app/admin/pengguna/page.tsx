"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  nama: string;
  role: "admin" | "guru" | "siswa";
  class_id: number | null;
};

type Kelas = {
  id: number;
  nama_kelas: string;
};

export default function KelolaPenggunaPage() {
  const router = useRouter();
  const [daftar, setDaftar] = useState<Profile[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [myId, setMyId] = useState("");
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();

    const { data: profiles, error } = await supabase
      .from("profiles")
      .select("id, nama, role, class_id")
      .order("nama");

    if (error) {
      setPesan("Gagal memuat data pengguna.");
      return;
    }
    setDaftar((profiles as Profile[]) ?? []);

    const { data: classes } = await supabase
      .from("classes")
      .select("id, nama_kelas")
      .order("nama_kelas");
    setKelas(classes ?? []);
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

      setMyId(user.id);
      muatData();
    }

    mulai();
  }, [router]);

  function ubah(id: string, perubahan: Partial<Profile>) {
    setDaftar((lama) =>
      lama.map((p) => (p.id === id ? { ...p, ...perubahan } : p))
    );
  }

  async function handleSimpan(p: Profile) {
    setPesan("");

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        nama: p.nama.trim(),
        role: p.role,
        class_id: p.role === "siswa" ? p.class_id : null,
      })
      .eq("id", p.id);

    if (error) {
      setPesan(`Gagal menyimpan ${p.nama}.`);
      return;
    }

    setPesan(`Data ${p.nama} berhasil disimpan.`);
    muatData();
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/admin" className="text-sm text-blue-600">
        &larr; Kembali ke dashboard
      </Link>

      <h1 className="mt-2 text-2xl font-bold">Kelola Pengguna</h1>

      {pesan && <p className="mt-2 text-sm text-green-700">{pesan}</p>}

      <ul className="mt-6 space-y-3">
        {daftar.map((p) => (
          <li key={p.id} className="space-y-2 rounded-lg border p-3">
            <input
              value={p.nama}
              onChange={(e) => ubah(p.id, { nama: e.target.value })}
              className="w-full rounded-lg border p-2"
            />

            <div className="flex flex-wrap gap-2">
              <select
                value={p.role}
                disabled={p.id === myId}
                onChange={(e) =>
                  ubah(p.id, { role: e.target.value as Profile["role"] })
                }
                className="rounded-lg border p-2"
              >
                <option value="admin">admin</option>
                <option value="guru">guru</option>
                <option value="siswa">siswa</option>
              </select>

              {p.role === "siswa" && (
                <select
                  value={p.class_id ?? ""}
                  onChange={(e) =>
                    ubah(p.id, {
                      class_id: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="rounded-lg border p-2"
                >
                  <option value="">- Pilih kelas -</option>
                  {kelas.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama_kelas}
                    </option>
                  ))}
                </select>
              )}

              <button
                onClick={() => handleSimpan(p)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-white"
              >
                Simpan
              </button>
            </div>

            {p.id === myId && (
              <p className="text-xs text-gray-500">
                Ini akun kamu, perannya dikunci supaya tidak terkunci dari admin.
              </p>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}