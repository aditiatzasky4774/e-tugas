"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_ADMIN } from "@/components/adminNav";

type Baris = { email: string; dibuat_at: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailGuruPage() {
  const router = useRouter();
  const [namaAdmin, setNamaAdmin] = useState("");
  const [daftar, setDaftar] = useState<Baris[]>([]);
  const [teks, setTeks] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);
  const [pesan, setPesan] = useState("");

  async function muatData() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("guru_email")
      .select("email, dibuat_at")
      .order("email");

    if (error) {
      setPesan("Gagal memuat daftar email guru.");
      setMemuat(false);
      return;
    }
    setDaftar(data ?? []);
    setMemuat(false);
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

      if (!profile || profile.role !== "admin") {
        router.replace("/login");
        return;
      }

      setNamaAdmin(profile.nama);
      muatData();
    }

    mulai();
  }, [router]);

  async function handleTambah(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");

    const semua = teks
      .split(/[\s,;]+/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);

    const unik = Array.from(new Set(semua));
    const valid = unik.filter((x) => EMAIL_RE.test(x));
    const tidakValid = unik.filter((x) => !EMAIL_RE.test(x));
    const sudahAda = new Set(daftar.map((d) => d.email));
    const baru = valid.filter((x) => !sudahAda.has(x));
    const dilewati = valid.length - baru.length;

    if (valid.length === 0) {
      setPesan("Gagal: tidak ada email yang valid.");
      return;
    }
    if (baru.length === 0) {
      setPesan("Gagal: semua email itu sudah terdaftar.");
      return;
    }

    setMenyimpan(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("guru_email")
      .insert(baru.map((email) => ({ email })));
    setMenyimpan(false);

    if (error) {
      setPesan("Gagal menyimpan email guru.");
      return;
    }

    const catatan: string[] = [`${baru.length} email ditambahkan`];
    if (dilewati > 0) catatan.push(`${dilewati} dilewati karena sudah ada`);
    if (tidakValid.length > 0)
      catatan.push(`${tidakValid.length} diabaikan karena bukan email`);
    setPesan(catatan.join(", ") + ".");
    setTeks("");
    muatData();
  }

  async function handleHapus(email: string) {
    if (
      !confirm(
        `Hapus ${email} dari daftar? Kalau orang ini sudah menjadi guru, perannya tidak berubah. Penghapusan hanya berlaku untuk akun baru berikutnya.`,
      )
    )
      return;

    const supabase = createClient();
    const { error } = await supabase
      .from("guru_email")
      .delete()
      .eq("email", email);

    if (error) {
      setPesan("Gagal menghapus email.");
      return;
    }

    setPesan(`${email} dihapus dari daftar.`);
    muatData();
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <Shell
      nama={namaAdmin}
      keterangan="Admin"
      nav={NAV_ADMIN}
      aktif="/admin/guru-email"
      onLogout={handleLogout}
    >
      <h1 className="text-[30px] font-bold leading-tight tracking-tight">
        Email guru
      </h1>
      <p className="mt-1 text-[15px] text-slate-600">
        Daftarkan email guru di sini. Saat guru masuk dengan Google memakai
        email itu, perannya otomatis menjadi guru, tanpa kode.
      </p>

      <form
        onSubmit={handleTambah}
        className="mt-6 space-y-3 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:p-5"
      >
        <label htmlFor="emails" className="text-base font-bold">
          Tambah email guru
        </label>
        <textarea
          id="emails"
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          rows={4}
          placeholder={
            "Satu email per baris, atau pisahkan dengan koma.\nContoh: budi@belajar.id"
          }
          required
          className="w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]"
        />
        <p className="text-xs text-slate-600">
          Gunakan email yang benar-benar akun Google. Siapa pun yang masuk
          dengan email ini akan menjadi guru, jadi daftarkan hanya email yang
          kamu percaya.
        </p>
        <button
          type="submit"
          disabled={menyimpan}
          className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fc4] px-5 py-2 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
        >
          {menyimpan ? "Menyimpan..." : "Tambah"}
        </button>
      </form>

      {pesan && (
        <p
          className={`mt-4 rounded-lg border-2 px-3 py-2 text-sm font-medium ${
            pesan.startsWith("Gagal")
              ? "border-[#c2371f] bg-[#fbe4de] text-[#c2371f]"
              : "border-[#1f7a4d] bg-[#d9f5e5] text-[#1f7a4d]"
          }`}
        >
          {pesan}
        </p>
      )}

      <h2 className="mt-8 flex items-center gap-2 text-lg font-bold">
        Email terdaftar
        <span className="rounded-md border-2 border-[#0f172a] bg-[#ffd23f] px-2 text-sm">
          {memuat ? 0 : daftar.length}
        </span>
      </h2>

      <ul className="mt-3 space-y-3">
        {memuat && <li className="text-sm text-slate-500">Memuat...</li>}
        {!memuat && daftar.length === 0 && (
          <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center">
            <p className="font-bold">Belum ada email guru</p>
            <p className="mt-1 text-sm text-slate-600">
              Tempel email guru di form di atas.
            </p>
          </li>
        )}
        {daftar.map((d) => (
          <li
            key={d.email}
            className="flex items-center justify-between gap-3 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a]"
          >
            <div className="min-w-0">
              <p className="truncate text-[15px] font-bold">{d.email}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                Didaftarkan{" "}
                {new Date(d.dibuat_at).toLocaleDateString("id-ID", {
                  dateStyle: "medium",
                })}
              </p>
            </div>
            <button
              onClick={() => handleHapus(d.email)}
              className="shrink-0 rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-2 text-[13px] font-bold text-[#c8372d] shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
            >
              Hapus
            </button>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
