import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function cekAdmin(request: Request) {
  const token = request.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) {
    return {
      error: NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 }),
    };
  }

  const admin = createAdminClient();

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData.user) {
    return {
      error: NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 }),
    };
  }

  const { data: me } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .single();

  if (!me || me.role !== "admin") {
    return {
      error: NextResponse.json({ error: "Hanya admin." }, { status: 403 }),
    };
  }

  return { admin, adminId: userData.user.id };
}

type BodyBaru = {
  nama?: string;
  email?: string;
  password?: string;
  role?: string;
  class_id?: number | null;
};

export async function POST(request: Request) {
  const cek = await cekAdmin(request);
  if ("error" in cek) return cek.error;
  const { admin } = cek;

  const body = (await request.json()) as BodyBaru;
  const nama = body.nama?.trim() ?? "";
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";
  const role = body.role ?? "";

  if (!nama || !email) {
    return NextResponse.json(
      { error: "Nama dan email wajib diisi." },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password minimal 8 karakter." },
      { status: 400 }
    );
  }
  if (!["admin", "guru", "siswa"].includes(role)) {
    return NextResponse.json({ error: "Peran tidak valid." }, { status: 400 });
  }

  const { data: baru, error: errBuat } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { nama },
  });

  if (errBuat || !baru.user) {
    const sudahAda = errBuat?.message.toLowerCase().includes("already");
    return NextResponse.json(
      { error: sudahAda ? "Email sudah terdaftar." : "Gagal membuat akun." },
      { status: 400 }
    );
  }

  const { error: errProfil } = await admin
    .from("profiles")
    .update({
      nama,
      role,
      class_id: role === "siswa" ? (body.class_id ?? null) : null,
    })
    .eq("id", baru.user.id);

  if (errProfil) {
    await admin.auth.admin.deleteUser(baru.user.id);
    return NextResponse.json(
      { error: "Gagal menyimpan profil." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const cek = await cekAdmin(request);
  if ("error" in cek) return cek.error;
  const { admin, adminId } = cek;

  const body = (await request.json()) as { id?: string };
  const id = body.id ?? "";

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }
  if (id === adminId) {
    return NextResponse.json(
      { error: "Kamu tidak bisa menghapus akunmu sendiri." },
      { status: 400 }
    );
  }

  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", id)
    .single();

  if (!target) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  if (target.role === "guru") {
    const { data: jadwal } = await admin
      .from("teaching")
      .select("id")
      .eq("teacher_id", id);
    const ids = (jadwal ?? []).map((j) => j.id);

    if (ids.length > 0) {
      const { count } = await admin
        .from("assignments")
        .select("id", { count: "exact", head: true })
        .in("teaching_id", ids);

      if ((count ?? 0) > 0) {
        return NextResponse.json(
          {
            error: `Guru ini masih punya ${count} tugas. Hapus jadwal mengajarnya di Atur pengajar kalau tugas dan jawabannya memang boleh ikut terhapus.`,
          },
          { status: 409 }
        );
      }
    }
  }

  if (target.role === "siswa") {
    const { data: kumpul } = await admin
      .from("submissions")
      .select("file_path")
      .eq("student_id", id);
    const paths = (kumpul ?? [])
      .map((k) => k.file_path)
      .filter((x): x is string => !!x);
    if (paths.length > 0) {
      await admin.storage.from("jawaban").remove(paths);
    }
  }

  const { data: akunTarget } = await admin.auth.admin.getUserById(id);
  const emailTarget = akunTarget?.user?.email?.toLowerCase();

  await admin.from("join_attempts").delete().eq("user_id", id);

  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) {
    return NextResponse.json(
      { error: "Gagal menghapus akun." },
      { status: 500 }
    );
  }

  if (emailTarget && target.role === "guru") {
    await admin.from("guru_email").delete().eq("email", emailTarget);
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: Request) {
  const cek = await cekAdmin(request);
  if ("error" in cek) return cek.error;
  const { admin, adminId } = cek;

  const body = (await request.json()) as { id?: string; aktif?: boolean };
  const id = body.id ?? "";

  if (!/^[0-9a-f-]{36}$/i.test(id) || typeof body.aktif !== "boolean") {
    return NextResponse.json(
      { error: "Permintaan tidak valid." },
      { status: 400 }
    );
  }
  if (id === adminId) {
    return NextResponse.json(
      { error: "Kamu tidak bisa menonaktifkan akunmu sendiri." },
      { status: 400 }
    );
  }

  const { data: target } = await admin
    .from("profiles")
    .select("role")
    .eq("id", id)
    .single();

  if (!target) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  const { error: errBan } = await admin.auth.admin.updateUserById(id, {
    ban_duration: body.aktif ? "none" : "876000h",
  });
  if (errBan) {
    return NextResponse.json(
      { error: "Gagal mengubah status akun." },
      { status: 500 }
    );
  }

  const perubahan = body.aktif
    ? { aktif: true }
    : target.role === "siswa"
      ? { aktif: false, class_id: null }
      : { aktif: false };

  const { error: errProfil } = await admin
    .from("profiles")
    .update(perubahan)
    .eq("id", id);

  if (errProfil) {
    await admin.auth.admin.updateUserById(id, {
      ban_duration: body.aktif ? "876000h" : "none",
    });
    return NextResponse.json(
      { error: "Gagal menyimpan status akun." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  const cek = await cekAdmin(request);
  if ("error" in cek) return cek.error;
  const { admin } = cek;

  const url = new URL(request.url);
  const id = url.searchParams.get("id");

  if (!id) {
    const hasil: {
      id: string;
      email: string;
      provider: string;
      dibuat: string;
      terakhir: string | null;
    }[] = [];

    let page = 1;
    while (page <= 20) {
      const { data, error } = await admin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (error) {
        return NextResponse.json(
          { error: "Gagal memuat daftar akun." },
          { status: 500 }
        );
      }
      for (const u of data.users) {
        hasil.push({
          id: u.id,
          email: u.email ?? "",
          provider: (u.app_metadata?.provider as string | undefined) ?? "email",
          dibuat: u.created_at,
          terakhir: u.last_sign_in_at ?? null,
        });
      }
      if (data.users.length < 200) break;
      page += 1;
    }

    return NextResponse.json({ users: hasil });
  }

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const { data: p } = await admin
    .from("profiles")
    .select("role, class_id")
    .eq("id", id)
    .single();

  if (!p) {
    return NextResponse.json(
      { error: "Pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  if (p.role === "siswa") {
    const { data: kumpul } = await admin
      .from("submissions")
      .select("assignment_id, submitted_at, nilai")
      .eq("student_id", id);

    let totalTugas = 0;
    let telat = 0;

    if (p.class_id) {
      const { data: tc } = await admin
        .from("teaching")
        .select("id")
        .eq("class_id", p.class_id);
      const tids = (tc ?? []).map((x) => x.id);

      if (tids.length > 0) {
        const { data: daftarTugas } = await admin
          .from("assignments")
          .select("id, deadline")
          .in("teaching_id", tids);

        totalTugas = daftarTugas?.length ?? 0;
        const batas = new Map(
          (daftarTugas ?? []).map((a) => [
            a.id,
            new Date(a.deadline).getTime(),
          ])
        );
        telat = (kumpul ?? []).filter((k) => {
          const d = batas.get(k.assignment_id);
          return d !== undefined && new Date(k.submitted_at).getTime() > d;
        }).length;
      }
    }

    const nilai = (kumpul ?? [])
      .map((k) => k.nilai)
      .filter((n): n is number => n !== null);

    return NextResponse.json({
      siswa: {
        totalTugas,
        terkumpul: kumpul?.length ?? 0,
        dinilai: nilai.length,
        telat,
        rata: nilai.length
          ? Math.round(nilai.reduce((a, b) => a + b, 0) / nilai.length)
          : null,
      },
    });
  }

  if (p.role === "guru") {
    const { data: jadwal } = await admin
      .from("teaching")
      .select("id, class_id, subject_id")
      .eq("teacher_id", id);

    const { data: kelas } = await admin
      .from("classes")
      .select("id, nama_kelas");
    const { data: mapel } = await admin
      .from("subjects")
      .select("id, nama_mapel");

    const namaKelas = new Map((kelas ?? []).map((k) => [k.id, k.nama_kelas]));
    const namaMapel = new Map((mapel ?? []).map((m) => [m.id, m.nama_mapel]));
    const ids = (jadwal ?? []).map((j) => j.id);

    let jumlahTugas = 0;
    let jumlahPertemuan = 0;

    if (ids.length > 0) {
      const { count: ct } = await admin
        .from("assignments")
        .select("id", { count: "exact", head: true })
        .in("teaching_id", ids);
      jumlahTugas = ct ?? 0;

      const { count: cp } = await admin
        .from("meetings")
        .select("id", { count: "exact", head: true })
        .in("teaching_id", ids);
      jumlahPertemuan = cp ?? 0;
    }

    return NextResponse.json({
      guru: {
        jadwal: (jadwal ?? []).map((j) => ({
          mapel: namaMapel.get(j.subject_id) ?? "?",
          kelas: namaKelas.get(j.class_id) ?? "?",
        })),
        jumlahTugas,
        jumlahPertemuan,
      },
    });
  }

  return NextResponse.json({ admin: true });
}