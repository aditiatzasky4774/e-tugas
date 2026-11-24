"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Shell } from "@/components/Shell";
import { NAV_GURU } from "@/components/guruNav";

type Pengajar = { id: number; class_id: number; subject_id: number };
type Kelas = { id: number; nama_kelas: string };
type Mapel = { id: number; nama_mapel: string };
type Tugas = {
  id: number;
  teaching_id: number;
  judul: string;
  deskripsi: string | null;
  deadline: string;
};

const JAM = 60 * 60 * 1000;
const HARI = 24 * JAM;

const INPUT =
  "w-full rounded-xl border-2 border-[#0f172a] bg-white px-3 py-2 text-[15px] outline-none focus:shadow-[3px_3px_0_#2f3fc4]";

function hitung(deadline: string, now: number) {
  const selisih = new Date(deadline).getTime() - now;
  if (selisih < 0) {
    return {
      angka: "Lewat",
      satuan: "deadline",
      tint: "bg-[#e5e7eb]",
      warna: "text-slate-500",
      lewat: true,
    };
  }
  const menit = Math.floor(selisih / 60000);
  const hari = Math.floor(menit / 1440);
  const jam = Math.floor((menit % 1440) / 60);
  const mnt = menit % 60;
  const angka =
    hari > 0
      ? `${hari}h ${jam}j`
      : `${String(jam).padStart(2, "0")}:${String(mnt).padStart(2, "0")}`;
  const satuan = hari > 0 ? "hari dan jam" : "jam : menit";

  if (selisih < HARI) {
    return {
      angka,
      satuan,
      tint: "bg-[#fdecea]",
      warna: "text-[#c8372d]",
      lewat: false,
    };
  }
  if (selisih < 3 * HARI) {
    return {
      angka,
      satuan,
      tint: "bg-[#fff4d6]",
      warna: "text-[#a8650a]",
      lewat: false,
    };
  }
  return {
    angka,
    satuan,
    tint: "bg-[#e8ecff]",
    warna: "text-[#2f3fbf]",
    lewat: false,
  };
}

export default function GuruPage() {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [pengajar, setPengajar] = useState<Pengajar[]>([]);
  const [kelas, setKelas] = useState<Kelas[]>([]);
  const [mapel, setMapel] = useState<Mapel[]>([]);
  const [tugas, setTugas] = useState<Tugas[]>([]);
  const [terkumpul, setTerkumpul] = useState<Record<number, number>>({});
  const [memuat, setMemuat] = useState(true);
  const [now, setNow] = useState(0);

  const [formBuka, setFormBuka] = useState(false);
  const [teachingId, setTeachingId] = useState("");
  const [judul, setJudul] = useState("");
  const [deskripsi, setDeskripsi] = useState("");
  const [deadline, setDeadline] = useState("");
  const [pesan, setPesan] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [kodeMap, setKodeMap] = useState<Record<number, string>>({});
  const [salinId, setSalinId] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function muatData(userId: string) {
    const supabase = createClient();

    const { data: t } = await supabase
      .from("teaching")
      .select("id, class_id, subject_id")
      .eq("teacher_id", userId);
    setPengajar(t ?? []);
    const { data: kd } = await supabase
      .from("class_codes")
      .select("class_id, kode");
    const peta: Record<number, string> = {};
    for (const r of kd ?? []) peta[r.class_id] = r.kode;
    setKodeMap(peta);

    const { data: k } = await supabase.from("classes").select("id, nama_kelas");
    setKelas(k ?? []);

    const { data: m } = await supabase
      .from("subjects")
      .select("id, nama_mapel");
    setMapel(m ?? []);

    const { data: a, error } = await supabase
      .from("assignments")
      .select("id, teaching_id, judul, deskripsi, deadline")
      .order("deadline", { ascending: true });

    if (error) {
      setPesan("Gagal memuat daftar tugas.");
      setMemuat(false);
      return;
    }
    setTugas(a ?? []);

    const { data: s } = await supabase
      .from("submissions")
      .select("assignment_id");
    const hitungan: Record<number, number> = {};
    for (const r of s ?? []) {
      hitungan[r.assignment_id] = (hitungan[r.assignment_id] ?? 0) + 1;
    }
    setTerkumpul(hitungan);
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

      if (!profile || profile.role !== "guru") {
        router.replace("/login");
        return;
      }

      setNama(profile.nama);
      muatData(user.id);
    }

    mulai();
  }, [router]);

  const namaKelas = (id: number) =>
    kelas.find((k) => k.id === id)?.nama_kelas ?? "?";
  const namaMapel = (id: number) =>
    mapel.find((m) => m.id === id)?.nama_mapel ?? "?";

  function infoPengajar(tid: number) {
    const p = pengajar.find((x) => x.id === tid);
    if (!p) return { mapel: "?", kelas: "?" };
    return { mapel: namaMapel(p.subject_id), kelas: namaKelas(p.class_id) };
  }

  async function handleBuat(e: React.FormEvent) {
    e.preventDefault();
    setPesan("");
    setMenyimpan(true);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase.from("assignments").insert({
      teaching_id: Number(teachingId),
      judul: judul.trim(),
      deskripsi: deskripsi.trim() || null,
      deadline: new Date(deadline).toISOString(),
    });

    setMenyimpan(false);

    if (error) {
      setPesan("Gagal membuat tugas.");
      return;
    }

    setTeachingId("");
    setJudul("");
    setDeskripsi("");
    setDeadline("");
    setFormBuka(false);
    setPesan("Tugas berhasil dibuat.");
    muatData(user.id);
  }

  async function handleHapus(id: number, judulTugas: string) {
    if (!confirm(`Hapus tugas "${judulTugas}"? Jawaban siswa ikut terhapus.`))
      return;

    const supabase = createClient();
    const { error } = await supabase.from("assignments").delete().eq("id", id);

    if (error) {
      setPesan("Gagal menghapus tugas.");
      return;
    }

    setPesan("Tugas dihapus.");
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) muatData(user.id);
  }

  async function handleSalin(classId: number) {
    const kode = kodeMap[classId];
    if (!kode) return;
    try {
      await navigator.clipboard.writeText(kode);
      setSalinId(classId);
      setTimeout(() => setSalinId(null), 1800);
    } catch {
      setPesan("Gagal menyalin. Salin kodenya secara manual.");
    }
  }

  async function handleAcak(classId: number) {
    if (
      !confirm(
        `Buat kode baru untuk ${namaKelas(classId)}? Kode lama langsung tidak berlaku. Siswa yang sudah bergabung tidak terpengaruh.`,
      )
    )
      return;

    setPesan("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("regen_kode", {
      p_class_id: classId,
    });

    if (error || !data) {
      setPesan("Gagal membuat kode baru.");
      return;
    }

    setKodeMap((lama) => ({ ...lama, [classId]: data as string }));
    setPesan(`Kode baru untuk ${namaKelas(classId)} sudah dibuat.`);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  }

  const siap = !memuat && now > 0;
  const berjalan = tugas
    .filter((t) => new Date(t.deadline).getTime() >= now)
    .sort(
      (a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime(),
    );
  const lewat = tugas
    .filter((t) => new Date(t.deadline).getTime() < now)
    .sort(
      (a, b) => new Date(b.deadline).getTime() - new Date(a.deadline).getTime(),
    );

  function kartu(t: Tugas) {
    const h = hitung(t.deadline, now);
    const info = infoPengajar(t.teaching_id);
    const jumlah = terkumpul[t.id] ?? 0;

    return (
      <li
        key={t.id}
        className="grid gap-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a] sm:grid-cols-[108px_minmax(0,1fr)_auto] sm:items-start sm:p-5"
      >
        <div className={`rounded-xl border-2 border-[#0f172a] p-3 ${h.tint}`}>
          <p
            className={`font-mono text-[22px] font-bold leading-none tabular-nums ${h.warna}`}
          >
            {h.angka}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-600">
            {h.satuan}
          </p>
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-md border-2 border-[#0f172a] bg-[#eef0ff] px-2 py-0.5 text-[11px] font-bold text-[#2f3fbf]">
              {info.mapel}
            </span>
            <span className="rounded-md border-2 border-[#0f172a] bg-[#b8f2c8] px-2 py-0.5 text-[11px] font-bold">
              {info.kelas}
            </span>
          </div>
          <p className="mt-1.5 text-base font-bold leading-snug">{t.judul}</p>
          {t.deskripsi && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-700">
              {t.deskripsi}
            </p>
          )}
          <p className="mt-2 text-xs text-slate-500">
            Deadline{" "}
            {new Date(t.deadline).toLocaleString("id-ID", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <span className="rounded-lg border-2 border-[#0f172a] bg-[#dff6e8] px-2.5 py-1 text-xs font-bold text-[#1f7a4d]">
            {jumlah} terkumpul
          </span>
          <div className="flex gap-2">
            <Link
              href={`/guru/tugas/${t.id}`}
              className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fbf] px-3.5 py-2 text-[13px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
            >
              Lihat jawaban
            </Link>
            <button
              onClick={() => handleHapus(t.id, t.judul)}
              className="rounded-xl border-2 border-[#0f172a] bg-white px-3.5 py-2 text-[13px] font-bold text-[#c8372d] shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0f172a]"
            >
              Hapus
            </button>
          </div>
        </div>
      </li>
    );
  }

  return (
    <Shell
      nama={nama}
      keterangan="Guru"
      nav={NAV_GURU}
      aktif="/guru"
      onLogout={handleLogout}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-[30px] font-bold leading-tight tracking-tight">
            Tugas saya
          </h1>
          <p className="mt-1 text-[15px] text-slate-600">
            Buat tugas untuk kelas yang kamu ajar, lalu nilai jawaban siswa.
          </p>
        </div>
        {pengajar.length > 0 && (
          <button
            onClick={() => setFormBuka((v) => !v)}
            className="shrink-0 self-start whitespace-nowrap rounded-xl border-2 border-[#0f172a] bg-[#ffd23f] px-5 py-2 text-[15px] font-bold shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
          >
            {formBuka ? "Tutup form" : "Buat tugas"}
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3 sm:gap-4">
        {[
          { k: "Kelas diajar", v: String(pengajar.length), bg: "bg-[#ffd23f]" },
          {
            k: "Tugas berjalan",
            v: String(berjalan.length),
            bg: "bg-[#b8f2c8]",
          },
          { k: "Deadline lewat", v: String(lewat.length), bg: "bg-[#efe3ff]" },
        ].map((x) => (
          <div
            key={x.k}
            className={`rounded-2xl border-[3px] border-[#0f172a] p-4 shadow-[4px_4px_0_#0f172a] sm:p-5 ${x.bg}`}
          >
            <p className="text-xs font-bold text-[#0f172a]/70 sm:text-[13px]">
              {x.k}
            </p>
            <p className="mt-2 font-mono text-[28px] font-bold leading-none tabular-nums">
              {siap ? x.v : "--"}
            </p>
          </div>
        ))}
      </div>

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

      {siap && pengajar.length === 0 && (
        <p className="mt-6 rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center text-sm text-slate-700">
          Kamu belum punya kelas atau mata pelajaran. Minta admin mengaturnya di
          menu Atur pengajar.
        </p>
      )}

      {formBuka && pengajar.length > 0 && (
        <form
          onSubmit={handleBuat}
          className="mt-6 space-y-4 rounded-2xl border-[3px] border-[#0f172a] bg-white p-5 shadow-[4px_4px_0_#0f172a]"
        >
          <h2 className="text-lg font-bold">Tugas baru</h2>

          <div className="space-y-1.5">
            <label htmlFor="mapelkelas" className="text-sm font-bold">
              Mata pelajaran dan kelas
            </label>
            <select
              id="mapelkelas"
              value={teachingId}
              onChange={(e) => setTeachingId(e.target.value)}
              required
              className={INPUT}
            >
              <option value="">Pilih mapel dan kelas</option>
              {pengajar.map((p) => (
                <option key={p.id} value={p.id}>
                  {namaMapel(p.subject_id)} - {namaKelas(p.class_id)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="judul" className="text-sm font-bold">
              Judul tugas
            </label>
            <input
              id="judul"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              required
              className={INPUT}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deskripsi" className="text-sm font-bold">
              Petunjuk tugas (opsional)
            </label>
            <textarea
              id="deskripsi"
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              rows={3}
              className={INPUT}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deadline" className="text-sm font-bold">
              Deadline
            </label>
            <input
              id="deadline"
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              required
              className={INPUT}
            />
          </div>

          <button
            type="submit"
            disabled={menyimpan}
            className="rounded-xl border-2 border-[#0f172a] bg-[#2f3fbf] px-5 py-2 text-[15px] font-bold text-white shadow-[3px_3px_0_#0f172a] transition hover:-translate-y-px active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-60"
          >
            {menyimpan ? "Menyimpan..." : "Buat tugas"}
          </button>
        </form>
      )}

      {siap && pengajar.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Kode kelas</h2>
          <p className="mt-1 text-sm text-slate-600">
            Bagikan kode ini ke siswa kelasmu. Siswa memasukkannya setelah login
            dengan Google.
          </p>
          <ul className="mt-3 space-y-3">
            {Array.from(new Set(pengajar.map((p) => p.class_id))).map((cid) => (
              <li
                key={cid}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[3px] border-[#0f172a] bg-white p-4 shadow-[4px_4px_0_#0f172a]"
              >
                <p className="text-base font-bold">{namaKelas(cid)}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl border-2 border-[#0f172a] bg-[#ffd23f] px-4 py-1.5 font-mono text-[18px] font-bold tracking-widest">
                    {kodeMap[cid] ?? "--------"}
                  </span>
                  <button
                    onClick={() => handleSalin(cid)}
                    disabled={!kodeMap[cid]}
                    className="rounded-lg border-2 border-[#0f172a] bg-white px-3 py-1 text-[12px] font-bold hover:bg-[#f6f4ee]"
                  >
                    {salinId === cid ? "Tersalin" : "Salin"}
                  </button>
                  <button
                    onClick={() => handleAcak(cid)}
                    className="rounded-lg border-2 border-[#0f172a] bg-white px-3 py-1 text-[12px] font-bold hover:bg-[#f6f4ee]"
                  >
                    Acak baru
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          Sedang berjalan
          <span className="rounded-md border-2 border-[#0f172a] bg-[#b8f2c8] px-2 text-sm">
            {siap ? berjalan.length : 0}
          </span>
        </h2>
        <ul className="mt-3 space-y-4">
          {!siap && <li className="text-sm text-slate-500">Memuat...</li>}
          {siap && berjalan.length === 0 && (
            <li className="rounded-2xl border-[3px] border-dashed border-[#0f172a] bg-white p-6 text-center">
              <p className="font-bold">Belum ada tugas yang berjalan</p>
              <p className="mt-1 text-sm text-slate-600">
                Klik Buat tugas untuk memberi tugas ke kelasmu.
              </p>
            </li>
          )}
          {berjalan.map((t) => kartu(t))}
        </ul>
      </section>

      {siap && lewat.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            Deadline sudah lewat
            <span className="rounded-md border-2 border-[#0f172a] bg-[#efe3ff] px-2 text-sm">
              {lewat.length}
            </span>
          </h2>
          <ul className="mt-3 space-y-4">{lewat.map((t) => kartu(t))}</ul>
        </section>
      )}
    </Shell>
  );
}
