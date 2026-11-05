import { Suspense } from "react";
import PenilaianClient from "./PenilaianClient";

export default function Page() {
  return (
    <Suspense fallback={<main className="p-6">Memuat...</main>}>
      <PenilaianClient />
    </Suspense>
  );
}
