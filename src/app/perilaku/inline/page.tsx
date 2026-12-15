"use client";

import { Profiler, useEffect, useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { DataTable, PageHeader } from "@/ui/niniworks";

const ROWS = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, nomor: `INV-${100 + i}`, total: i * 1000 }));

export default function InlinePage() {
  // Induk dirender ulang terus (kolom inline jadi array baru) selama 3 detik.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 100);
    const stop = setTimeout(() => clearInterval(id), 3000);
    return () => {
      clearInterval(id);
      clearTimeout(stop);
    };
  }, []);
  return (
    <DemoShell pageTitle="Kolom inline">
      <PageHeader title="Kolom inline" description="Kolom ditulis langsung di JSX (array baru tiap render)." />
      <Profiler id="t" onRender={() => {
          const w = window as unknown as { __renders?: number };
          w.__renders = (w.__renders ?? 0) + 1;
        }}>
        <DataTable
          urlState
          rows={ROWS}
          rowKey={(r) => r.id}
          columns={[
            { key: "nomor", header: "Nomor", accessor: (r) => r.nomor },
            { key: "total", header: "Total", accessor: (r) => r.total },
          ]}
        />
      </Profiler>
    </DemoShell>
  );
}
