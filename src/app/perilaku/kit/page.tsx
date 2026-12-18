"use client";

import { useState } from "react";
import { DemoShell } from "@/components/DemoShell";
import { Button, Input, Modal, PageHeader, useToast } from "@/ui/niniworks";

/** Halaman uji: isian tanpa label yang baru mendapat error, dan toast saat dialog dilepas. */
export default function KitPage() {
  const { toast } = useToast();
  const [kode, setKode] = useState("");
  const [tambah, setTambah] = useState(false);
  return (
    <DemoShell pageTitle="Uji kit">
      <PageHeader title="Uji kit" description="Isian tanpa label dan toast dari dialog yang ditutup." />
      <div className="space-y-4">
        <Input
          aria-label="Kode tanpa label"
          value={kode}
          onChange={(e) => {
            e.target.setCustomValidity(e.target.value.includes("x") ? "Kode tidak boleh memakai x." : "");
            setKode(e.target.value);
          }}
          error={kode.includes("x") ? "Kode tidak boleh memakai x." : undefined}
        />
        <Button onClick={() => setTambah(true)}>Tambah cepat</Button>
      </div>
      {/* Dialog dilepas dari halaman di render yang sama dengan munculnya toast. */}
      {tambah && (
        <Modal open onClose={() => setTambah(false)} title="Tambah cepat">
          <Button
            onClick={() => {
              toast({ title: "Tersimpan dari dialog" });
              setTambah(false);
            }}
          >
            Simpan dan tutup
          </Button>
        </Modal>
      )}
    </DemoShell>
  );
}
