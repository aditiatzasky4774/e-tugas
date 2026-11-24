"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [pesan, setPesan] = useState("Memproses login...");

  useEffect(() => {
    function kembali(teks: string) {
      setPesan(teks);
      setTimeout(() => router.replace("/login"), 2500);
    }

    async function selesai() {
      const supabase = createClient();
      const params = new URLSearchParams(window.location.search);

      if (params.get("error")) {
        kembali("Login dibatalkan atau ditolak. Kembali ke halaman login.");
        return;
      }

      let {
        data: { session },
      } = await supabase.auth.getSession();

      const code = params.get("code");
      if (!session && code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) {
          kembali("Login gagal. Silakan coba lagi.");
          return;
        }
        ({
          data: { session },
        } = await supabase.auth.getSession());
      }

      if (!session) {
        kembali("Sesi tidak ditemukan. Silakan coba lagi.");
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (!profile) {
        kembali("Profil tidak ditemukan. Hubungi admin.");
        return;
      }

      router.replace(`/${profile.role}`);
    }

    selesai();
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f4ee] p-6 text-[#0f172a]">
      <p className="rounded-xl border-2 border-[#0f172a] bg-white px-5 py-3 text-[15px] font-bold shadow-[4px_4px_0_#0f172a]">
        {pesan}
      </p>
    </main>
  );
}