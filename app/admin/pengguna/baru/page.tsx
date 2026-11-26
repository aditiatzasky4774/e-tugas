"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Kelas = { id: number; nama_kelas: string };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function TambahPenggunaPage() {
  const router = useRouter();
  const [namaSaya, setNamaSaya] = useState("");
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("guru");
  const [classId, setClassId] = useState("");
  const [cara, setCara] = useState<"google" | "password">("google");
  const modeGoogle = role === "guru" && cara === "google";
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

  async function daftarkanEmailGuru() {
    const alamat = email.trim().toLowerCase();

    if (!EMAIL_RE.test(alamat)) {
      setPesan("Gagal: format email tidak valid.");
      setLoading(false);
      return;
    }

    const supabase = createClient();
    const { data: sudahAda } = await supabase
      .from("guru_email")
      .select("email")
      .eq("email", alamat)
      .maybeSingle();

    if (sudahAda) {
      setPesan(`Gagal: ${alamat} sudah terdaftar.`);
      setLoading(false);
      return;
    }

    const { error } = await supabase
      .from("guru_email")
      .insert({ email: alamat });
    setLoading(false);

    if (error) {
      setPesan("Gagal mendaftarkan email guru.");
      return;
    }

    setSukses(true);
    setPesan(
      `${alamat} didaftarkan. Saat guru login dengan Google memakai email ini, akunnya otomatis menjadi guru.`,
    );
    setEmail("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");
    setSukses(false);
    setLoading(true);

    if (modeGoogle) {
      await daftarkanEmailGuru();
      return;
    }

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
      <Link
        href="/admin/pengguna"
        className="text-sm font-medium text-accent-ink hover:underline"
      >
        &larr; Kembali ke Pengguna
      </Link>

      <h1 className="mt-2 text-2xl font-semibold tracking-tight">
        Tambah pengguna
      </h1>
      <p className="mt-1 text-sm text-ink-2">
        Buat akun guru atau siswa langsung dari sini. Jumlahnya tidak dibatasi.
      </p>

      <form
        onSubmit={handleSubmit}
        className="card mt-6 max-w-xl space-y-4 p-5"
      >
        {!modeGoogle && (
          <div className="space-y-1.5">
            <label htmlFor="nama" className="text-sm font-medium">
              Nama
            </label>
            <input
              id="nama"
              placeholder="Contoh: Pak Abe"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              required
              className="input"
            />
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="email" className="text-sm font-medium">
            {modeGoogle ? "Email Google guru" : "Email"}
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="input"
          />
        </div>

        {!modeGoogle && (
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium">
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
              className="input"
            />
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <div className="space-y-1.5">
            <label htmlFor="role" className="text-sm font-medium">
              Peran
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="input"
            >
              <option value="guru">guru</option>
              <option value="siswa">siswa</option>
              <option value="admin">admin</option>
            </select>
          </div>

          {role === "guru" && (
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Cara masuk</p>
              <div className="flex gap-2">
                {[
                  { nilai: "google" as const, label: "Akun Google" },
                  { nilai: "password" as const, label: "Email dan password" },
                ].map((o) => (
                  <button
                    key={o.nilai}
                    type="button"
                    aria-pressed={cara === o.nilai}
                    onClick={() => setCara(o.nilai)}
                    className={`rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      cara === o.nilai
                        ? "border-accent bg-accent-soft text-accent-ink"
                        : "border-line-strong bg-surface text-ink-2 hover:bg-surface-2"
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {role === "siswa" && (
            <div className="space-y-1.5">
              <label htmlFor="kelas" className="text-sm font-medium">
                Kelas
              </label>
              <select
                id="kelas"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="input"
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
            className={`rounded-lg px-3 py-2 text-sm ${
              sukses ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"
            }`}
          >
            {pesan}
          </p>
        )}

        {modeGoogle && (
          <p className="text-xs text-ink-3">
            Guru tidak perlu password. Nama diambil dari akun Google saat dia
            login pertama. Gunakan email yang benar-benar akun Google.
          </p>
        )}

        <button type="submit" disabled={loading} className="btn btn-primary">
          {loading
            ? "Menyimpan..."
            : modeGoogle
              ? "Daftarkan guru"
              : "Tambah pengguna"}
        </button>
      </form>
    </Shell>
  );
}
