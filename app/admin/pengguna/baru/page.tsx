"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Kelas = { id: number; nama_kelas: string };

const INPUT =
  "w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

export default function TambahPenggunaPage() {
  const router = useRouter();
  const [namaSaya, setNamaSaya] = useState("");
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("guru");
  const [classId, setClassId] = useState("");
  const [pesan, setPesan] = useState("");
  const [sukses, setSukses] = useState(false);
  const [loading, setLoading] = useState(false);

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

      if (!profile || profile.role !== "admin") {
        router.replace("/login");
        return;
      }
      setNamaSaya(profile.nama);

      const { data: k } = await supabase
        .from("classes")
        .select("id, nama_kelas")
        .order("nama_kelas");
      setKelas(k ?? []);
    }

    mulai();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");
    setSukses(false);
    setLoading(true);

    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session?.access_token ?? ""}`,
      },
      body: JSON.stringify({
        nama,
        email,
        password,
        role,
        class_id: role === "siswa" && classId ? Number(classId) : null,
      }),
    });

    const hasil = await res.json();
    setLoading(false);

    if (!res.ok) {
      setPesan(hasil.error ?? "Gagal menambah pengguna.");
      return;
    }

    setSukses(true);
    setPesan(
      `Akun ${nama} berhasil dibuat. Kamu bisa langsung menambah yang berikutnya.`,
    );
    setNama("");
    setEmail("");
    setPassword("");
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <Shell
      nama={namaSaya}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/pengguna"
      onLogout={handleLogout}
    >
      <Link href="/admin/pengguna" className="text-sm font-bold text-[#2f3fc4]">
        &larr; Kembali ke Pengguna
      </Link>

      <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-tight">
        Tambah pengguna
      </h1>
      <p className="mt-1 text-[15px] text-slate-600">
        Buat akun guru atau siswa langsung dari sini. Jumlahnya tidak dibatasi.
      </p>

      <form
        onSubmit={handleSubmit}
        className="mt-6 max-w-xl space-y-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-5 shadow-[4px_4px_0_#0f172a]"
      >
        <div className="space-y-1.5">
          <label htmlFor="nama" className="text-sm font-bold">
            Nama
          </label>
          <input
            id="nama"
            placeholder="Contoh: Pak Abe"
            value={nama}
            onChange={(e) => setNama(e.target.value)}
            required
            className={INPUT}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-bold">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className={INPUT}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="text-sm font-bold">
            Password awal
          </label>
          <input
            id="password"
            type="text"
            placeholder="Minimal 8 karakter"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            className={INPUT}
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="space-y-1.5">
            <label htmlFor="role" className="text-sm font-bold">
              Peran
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={INPUT}
            >
              <option value="guru">guru</option>
              <option value="siswa">siswa</option>
              <option value="admin">admin</option>
            </select>
          </div>

          {role === "siswa" && (
            <div className="space-y-1.5">
              <label htmlFor="kelas" className="text-sm font-bold">
                Kelas
              </label>
              <select
                id="kelas"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className={INPUT}
              >
                <option value="">Pilih kelas</option>
                {kelas.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kelas}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {pesan && (
          <p
            className={`rounded-lg border-2 px-3 py-2 text-sm font-medium ${
              sukses
                ? "border-[#1f7a4d] bg-[#d9f5e5] text-[#1f7a4d]"
                : "border-[#c2371f] bg-[#fbe4de] text-[#c2371f]"
            }`}
          >
            {pesan}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fc4] px-5 py-2 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
        >
          {loading ? "Menyimpan..." : "Tambah pengguna"}
        </button>
      </form>
    </Shell>
  );
}
