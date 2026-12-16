"use client";

import { useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { DecimalInput, FormGrid, MoneyInput, PageHeader } from "@/ui/niniworks";

/** Halaman uji isian angka: minus, tombol ±, kursor, dan desimal panjang. */
export default function AngkaPage() {
  const [selisih, setSelisih] = useState<number | null>(null);
  const [saldo, setSaldo] = useState<number | null>(-25000);
  const [koreksi, setKoreksi] = useState<number | null>(null);
  const [berat, setBerat] = useState<number | null>(1.1234567);
  return (
    <DemoShell pageTitle="Isian angka">
      <PageHeader title="Isian angka" description="Uji minus, tombol plus/minus, posisi kursor, dan desimal panjang." />
      <FormGrid>
        <MoneyInput label="Selisih kas" allowNegative value={selisih} onValueChange={setSelisih} />
        <MoneyInput label="Saldo lama" value={saldo} onValueChange={setSaldo} />
        <DecimalInput label="Koreksi stok" allowNegative value={koreksi} onValueChange={setKoreksi} />
        <DecimalInput label="Berat presisi" value={berat} onValueChange={setBerat} />
      </FormGrid>
      <output data-testid="nilai" className="mt-4 block text-sm text-ink-muted">
        {JSON.stringify({ selisih, saldo, koreksi, berat })}
      </output>
    </DemoShell>
  );
}
