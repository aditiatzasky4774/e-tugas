"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";

function format(total: number) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

function Ilustrasi({ waktu }: { waktu: string }) {
  return (
    <svg
      viewBox="0 0 420 240"
      role="img"
      aria-label="Ilustrasi layar daftar tugas dengan hitung mundur dan jam alarm"
      className="w-full"
    >
      <rect
        x="20"
        y="206"
        width="380"
        height="12"
        rx="5"
        fill="#f4b860"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <rect x="60" y="218" width="10" height="20" fill="#0f172a" />
      <rect x="350" y="218" width="10" height="20" fill="#0f172a" />

      <polygon
        points="40,180 70,180 66,206 44,206"
        fill="#ff9f5a"
        stroke="#0f172a"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <ellipse
        cx="48"
        cy="164"
        rx="7"
        ry="16"
        transform="rotate(-20 48 164)"
        fill="#3ec28f"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <ellipse
        cx="62"
        cy="162"
        rx="7"
        ry="17"
        transform="rotate(18 62 162)"
        fill="#3ec28f"
        stroke="#0f172a"
        strokeWidth="3"
      />

      <rect
        x="192"
        y="180"
        width="26"
        height="18"
        fill="#94a3b8"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <rect
        x="165"
        y="196"
        width="80"
        height="10"
        rx="5"
        fill="#cbd5e1"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <rect
        x="95"
        y="24"
        width="215"
        height="156"
        rx="12"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <rect x="99" y="28" width="207" height="24" rx="8" fill="#ffd23f" />
      <text
        x="110"
        y="44"
        fontSize="12"
        fontWeight="700"
        fill="#0f172a"
        fontFamily="ui-monospace, monospace"
      >
        E-Tugas
      </text>

      <rect
        x="108"
        y="66"
        width="14"
        height="14"
        rx="3"
        fill="none"
        stroke="#0f172a"
        strokeWidth="2"
      />
      <rect x="130" y="70" width="86" height="6" rx="3" fill="#cbd5e1" />
      <text
        x="298"
        y="78"
        textAnchor="end"
        fontSize="12"
        fontWeight="700"
        fill="#c8372d"
        fontFamily="ui-monospace, monospace"
      >
        {waktu}
      </text>

      <rect
        x="108"
        y="94"
        width="14"
        height="14"
        rx="3"
        fill="none"
        stroke="#0f172a"
        strokeWidth="2"
      />
      <rect x="130" y="98" width="70" height="6" rx="3" fill="#cbd5e1" />
      <text
        x="298"
        y="106"
        textAnchor="end"
        fontSize="12"
        fontWeight="700"
        fill="#a8650a"
        fontFamily="ui-monospace, monospace"
      >
        1h 14j
      </text>

      <rect
        x="108"
        y="122"
        width="14"
        height="14"
        rx="3"
        fill="#3ec28f"
        stroke="#0f172a"
        strokeWidth="2"
      />
      <path
        d="M111 129 l4 4 l7 -8"
        fill="none"
        stroke="#0f172a"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="130" y="126" width="80" height="6" rx="3" fill="#cbd5e1" />
      <text
        x="298"
        y="134"
        textAnchor="end"
        fontSize="12"
        fontWeight="700"
        fill="#1f7a4d"
        fontFamily="ui-monospace, monospace"
      >
        85
      </text>

      <text
        x="108"
        y="152"
        fontSize="10"
        fill="#475569"
        fontFamily="ui-monospace, monospace"
      >
        1 dari 3 selesai
      </text>
      <rect
        x="108"
        y="158"
        width="190"
        height="8"
        rx="4"
        fill="#e2e8f0"
        stroke="#0f172a"
        strokeWidth="2"
      />
      <rect
        x="108"
        y="158"
        width="64"
        height="8"
        rx="4"
        fill="#2f3fbf"
        stroke="#0f172a"
        strokeWidth="2"
      />

      <circle
        cx="328"
        cy="138"
        r="9"
        fill="#ffd23f"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <circle
        cx="376"
        cy="138"
        r="9"
        fill="#ffd23f"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <circle
        cx="352"
        cy="168"
        r="34"
        fill="#ff6b5b"
        stroke="#0f172a"
        strokeWidth="3"
      />
      <circle
        cx="352"
        cy="168"
        r="25"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="2"
      />
      <line
        x1="352"
        y1="168"
        x2="352"
        y2="150"
        stroke="#0f172a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <line
        x1="352"
        y1="168"
        x2="364"
        y2="175"
        stroke="#0f172a"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="352" cy="168" r="3" fill="#0f172a" />

      <path
        d="M72 40 L76 52 L88 56 L76 60 L72 72 L68 60 L56 56 L68 52 Z"
        fill="#ffffff"
        stroke="#0f172a"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M332 46 L335 56 L345 60 L335 63 L332 73 L329 63 L319 60 L329 56 Z"
        fill="#ffd23f"
        stroke="#0f172a"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [lihat, setLihat] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [detik, setDetik] = useState(5 * 3600 + 20 * 60);

  useEffect(() => {
    const timer = setInterval(() => {
      setDetik((d) => (d > 0 ? d - 1 : 5 * 3600 + 20 * 60));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();

    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (loginError || !data.user) {
      setError("Email atau password salah.");
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    if (!profile) {
      setError("Profil tidak ditemukan. Hubungi admin.");
      setLoading(false);
      return;
    }

    router.push(`/${profile.role}`);
  }

  async function handleGoogle() {
    setError("");
    const supabase = createClient();
    const { error: errGoogle } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (errGoogle) setError("Gagal membuka login Google.");
  }

  const inputClass =
    "h-12 w-full rounded-xl border-2 border-[#0f172a] bg-[#eef0ff] pl-11 pr-3 text-[15px] text-[#0f172a] shadow-[3px_3px_0_#0f172a] outline-none placeholder:text-slate-400 focus:border-[#2f3fbf] focus:shadow-[3px_3px_0_#2f3fbf]";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f4ee] p-4 text-[#0f172a] sm:p-8">
      <div className="rise w-full max-w-[1040px] rounded-[28px] border-[3px] border-[#0f172a] bg-white p-3 shadow-[8px_8px_0_#0f172a] lg:grid lg:grid-cols-[1.05fr_1fr] lg:gap-3">
        <section className="relative hidden min-h-[580px] flex-col overflow-hidden rounded-[20px] border-[3px] border-[#0f172a] bg-[#2f3fbf] p-8 lg:flex">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10"
          />

          <span className="relative inline-block -rotate-1 self-start rounded-lg border-2 border-[#0f172a] bg-[#ffd23f] px-3 py-1 text-[13px] font-bold text-[#0f172a] shadow-[3px_3px_0_#0f172a]">
            Pengingat tugas sekolah
          </span>

          <h2 className="relative mt-5 max-w-[420px] text-[34px] font-bold leading-[1.1] tracking-tight text-white">
            Tugas tertib, deadline tidak lagi terlewat.
          </h2>
          <p className="relative mt-3 max-w-[380px] text-[15px] leading-relaxed text-white/80">
            Guru memberi tugas, siswa mengumpulkan jawaban, dan sistem
            mengingatkan sebelum waktunya habis.
          </p>

          <div className="relative mt-auto pt-12">
            <div className="float absolute left-0 top-6">
              <span className="inline-block -rotate-6 rounded-lg border-2 border-[#0f172a] bg-[#b8f2c8] px-3 py-1.5 text-[13px] font-bold text-[#0f172a] shadow-[3px_3px_0_#0f172a]">
                Deadline terpantau
              </span>
            </div>
            <div
              className="float absolute right-0 top-14"
              style={{ animationDelay: "0.8s" }}
            >
              <span className="inline-block rotate-3 rounded-lg border-2 border-[#0f172a] bg-[#ffd23f] px-3 py-1.5 text-[13px] font-bold text-[#0f172a] shadow-[3px_3px_0_#0f172a]">
                Nilai langsung tampil
              </span>
            </div>
            <div className="mx-auto max-w-[440px] pt-6">
              <Ilustrasi waktu={format(detik)} />
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center p-5 sm:p-10">
          <div className="w-full max-w-[380px]">
            <Logo />

            <h1 className="mt-7 text-[30px] font-bold leading-tight tracking-tight">
              Selamat datang
            </h1>
            <p className="mt-1 text-[15px] text-slate-600">
              Masuk untuk melihat tugas, mengumpulkan jawaban, dan memantau
              nilaimu.
            </p>

            <form onSubmit={handleLogin} className="mt-7 space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-bold">
                  Email
                </label>
                <div className="relative">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="nama@sekolah.sch.id"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="text-sm font-bold">
                  Password
                </label>
                <div className="relative">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="5" y="11" width="14" height="9" rx="2" />
                    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
                  </svg>
                  <input
                    id="password"
                    type={lihat ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className={`${inputClass} pr-12`}
                  />
                  <button
                    type="button"
                    onClick={() => setLihat((v) => !v)}
                    aria-label={
                      lihat ? "Sembunyikan password" : "Tampilkan password"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-500 hover:text-[#0f172a]"
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-5 w-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                      <circle cx="12" cy="12" r="3" />
                      {lihat && <path d="M4 4l16 16" />}
                    </svg>
                  </button>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-lg border-2 border-[#c8372d] bg-[#fdecea] px-3 py-2 text-sm font-medium text-[#c8372d]"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#0f172a] bg-[#2f3fbf] text-[15px] font-bold text-white shadow-[4px_4px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0f172a] disabled:opacity-60"
              >
                {loading ? "Memproses..." : "Masuk"}
                {!loading && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                )}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-slate-300" />
              atau
              <span className="h-px flex-1 bg-slate-300" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border-2 border-[#0f172a] bg-white text-[15px] font-bold shadow-[4px_4px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[2px_2px_0_#0f172a]"
            >
              <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                <path
                  fill="#FFC107"
                  d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
                />
                <path
                  fill="#FF3D00"
                  d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
                />
                <path
                  fill="#4CAF50"
                  d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"
                />
                <path
                  fill="#1976D2"
                  d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
                />
              </svg>
              Masuk dengan Google
            </button>

            <p className="mt-5 text-center text-sm text-slate-600">
              Siswa baru? Masuk dengan Google, lalu masukkan kode kelas dari
              gurumu.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
