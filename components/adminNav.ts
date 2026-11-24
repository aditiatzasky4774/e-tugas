import type { NavItem } from "@/components/Shell";

export const NAV_ADMIN: NavItem[] = [
  { label: "Beranda", href: "/admin", icon: "beranda" },
  { label: "Kelas", href: "/admin/kelas", icon: "kelas" },
  { label: "Mata pelajaran", href: "/admin/mapel", icon: "mapel" },
  { label: "Pengguna", href: "/admin/pengguna", icon: "pengguna" },
  { label: "Atur pengajar", href: "/admin/pengajar", icon: "pengajar" },
  { label: "Email guru", href: "/admin/guru-email", icon: "pengajar" },
];