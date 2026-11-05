"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";

export default function AdminPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");

  useEffect(() => {
    async function cekAkses() {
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

      if (!profile || profile.role !== "admin") {
        router.replace("/login");
        return;
      }

      setNama(profile.nama);
    }

    cekAkses();
  }, [router]);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">Dashboard Admin</h1>
      <p className="mt-2">Halo, {nama || "..."}</p>

      <Link
        href="/admin/kelas"
        className="mt-4 mr-2 inline-block rounded-lg bg-blue-600 px-4 py-2 text-white"
      >
        Kelola Kelas
      </Link>

      <Link
        href="/admin/mapel"
        className="mt-4 mr-2 inline-block rounded-lg bg-blue-600 px-4 py-2 text-white"
      >
        Kelola Mapel
      </Link>

      <Link
        href="/admin/pengguna"
        className="mt-4 mr-2 inline-block rounded-lg bg-blue-600 px-4 py-2 text-white"
      >
        Kelola Pengguna
      </Link>

      <Link
        href="/admin/pengajar"
        className="mt-4 mr-2 inline-block rounded-lg bg-blue-600 px-4 py-2 text-white"
      >
        Atur Pengajar
      </Link>

      <button
        onClick={handleLogout}
        className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-white"
      >
        Keluar
      </button>
    </main>
  );
}
