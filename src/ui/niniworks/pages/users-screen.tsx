"use client";

import { copy, userMessage } from "../copy";
import { useMemo, useState } from "react";
import { UserPlus } from "lucide-react";
import { Badge } from "../badge";
import { Button } from "../button";
import { PageHeader } from "../card";
import { ConfirmDialog } from "../confirm-dialog";
import { DataTable, type ColumnDef } from "../data-table";
import { Input, Select } from "../form";
import { FormOverlay } from "../form-overlay";
import { Modal } from "../overlay";
import { useToast } from "../toast";
import { assignableRoles, canDeactivate, isLastActiveAdmin, type ManagedUser, type RoleRank } from "../auth/permissions";

export interface UserRow extends ManagedUser {
  name: string;
  email: string;
}

export interface RoleOption {
  value: string;
  label: string;
}

/**
 * Pengguna dan peran.
 *
 * `canManage` dan daftar peran yang tampil hanya menyembunyikan pilihan di layar. Server action
 * aplikasi WAJIB memeriksa ulang dengan `assertCanAssignRole` dan `assertCanDeactivate`
 * (permissions.ts) memakai data dari database dan sesi. `createAccount` dan `setActive` di
 * auth/server/flows.ts sendiri tidak memeriksa pelaku; lihat pembungkus di actions.template.ts.
 *
 * Catatan: demo ini hanya menetapkan peran saat mengundang. Mengubah peran pengguna yang sudah
 * ada belum ada layarnya; bila ditambahkan, wajib lewat `assertCanAssignRole` juga, dan tidak
 * boleh menurunkan admin aktif terakhir.
 */
export function UsersScreen({
  users,
  roles,
  actorId,
  actorRole,
  roleRank,
  canManage,
  loading,
  error,
  onRetry,
  onInvite,
  onSetActive,
}: {
  users: UserRow[];
  roles: RoleOption[];
  actorId: string;
  actorRole: string;
  /** Peringkat peran, terendah ke tertinggi. Pilihan peran dibatasi sampai peran `actorRole`. */
  roleRank: RoleRank;
  canManage: boolean;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** `inviteUrl` ditampilkan untuk disalin; `emailSent: true` bila email undangan terkirim. */
  onInvite: (data: { name: string; email: string; role: string }) => Promise<{ inviteUrl?: string; emailSent?: boolean } | void>;
  onSetActive: (id: string, active: boolean) => Promise<void>;
}) {
  const { toast } = useToast();
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [fieldError, setFieldError] = useState<{ name?: string; email?: string }>({});
  const [link, setLink] = useState<string | null>(null);
  const [target, setTarget] = useState<UserRow | null>(null);
  const roleLabel = useMemo(() => Object.fromEntries(roles.map((r) => [r.value, r.label])), [roles]);
  const allowed = useMemo(() => {
    const ok = new Set(assignableRoles(roleRank, actorRole));
    return roles.filter((r) => ok.has(r.value));
  }, [roles, roleRank, actorRole]);

  function openInvite() {
    setName("");
    setEmail("");
    setRole(allowed[0]?.value ?? "");
    setFieldError({});
    setInviting(true);
  }

  async function invite() {
    const found = {
      name: name.trim() ? undefined : "Isi nama.",
      email: /^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : "Isi email yang benar, mis. nama@toko.id.",
    };
    setFieldError(found);
    if (found.name || found.email) throw new Error("Lengkapi isian yang ditandai.");
    if (!allowed.some((r) => r.value === role)) throw new Error("Pilih peran yang tersedia.");
    const result = await onInvite({ name: name.trim(), email: email.trim(), role });
    // "Terkirim" hanya bila server memastikan email keluar; selain itu undangannya baru dibuat.
    toast({
      title: "Undangan dibuat",
      description: result && result.emailSent === true ? `Link atur password dikirim ke ${email.trim()}.` : undefined,
    });
    if (result && result.inviteUrl) setLink(result.inviteUrl);
  }

  const columns: ColumnDef<UserRow>[] = [
    { key: "name", header: "Nama", priority: 1, accessor: (r) => r.name, cell: (r) => <span className="font-semibold">{r.name}</span> },
    { key: "email", header: "Email", priority: 1, accessor: (r) => r.email, cell: (r) => <span className="break-all">{r.email}</span> },
    { key: "role", header: "Peran", priority: 2, accessor: (r) => roleLabel[r.role] ?? r.role },
    {
      key: "active",
      header: "Status",
      priority: 1,
      accessor: (r) => (r.active ? "Aktif" : "Nonaktif"),
      cell: (r) => <Badge tone={r.active ? "success" : "neutral"}>{r.active ? "Aktif" : "Nonaktif"}</Badge>,
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Aksi",
            priority: 1 as const,
            sortable: false,
            searchable: false,
            cell: (r: UserRow) => {
              if (!r.active) {
                return (
                  <Button
                    variant="secondary"
                    aria-label={`Aktifkan ${r.name}`}
                    onClick={async () => {
                      try {
                        await onSetActive(r.id, true);
                        toast({ title: "Akun diaktifkan", description: r.name });
                      } catch (e) {
                        toast({ title: "Gagal mengaktifkan akun", description: userMessage(e, copy.actionFailed), tone: "danger" });
                      }
                    }}
                  >
                    Aktifkan
                  </Button>
                );
              }
              if (canDeactivate(users, actorId, r.id)) {
                return (
                  <Button variant="secondary" aria-label={`Nonaktifkan ${r.name}`} onClick={() => setTarget(r)}>
                    Nonaktifkan
                  </Button>
                );
              }
              const last = isLastActiveAdmin(users, r.id);
              const note =
                r.id === actorId ? (last ? "Akun Anda (admin aktif terakhir)" : "Akun Anda") : last ? "Admin aktif terakhir" : null;
              return note && <span className="text-sm text-ink-muted">{note}</span>;
            },
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        title="Pengguna dan Peran"
        description="Undang orang ke aplikasi dan atur siapa yang masih boleh masuk."
        actions={
          canManage && (
            <Button onClick={openInvite} leftIcon={<UserPlus className="h-4 w-4" />}>
              Undang pengguna
            </Button>
          )
        }
      />
      <DataTable
        rows={users}
        columns={columns}
        rowKey={(r) => r.id}
        searchPlaceholder="Cari nama atau email..."
        emptyTitle="Belum ada pengguna"
        emptyDescription="Pilih Undang pengguna untuk menambahkan orang pertama."
        loading={loading}
        error={error}
        onRetry={onRetry}
        urlState
        caption="Daftar pengguna"
      />

      <FormOverlay
        open={inviting}
        variant="modal"
        title="Undang pengguna"
        dirty={name !== "" || email !== ""}
        onClose={() => setInviting(false)}
        onSubmit={invite}
      >
        <Input label="Nama" value={name} onChange={(e) => setName(e.target.value)} error={fieldError.name} maxLength={100} />
        <Input
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldError.email}
        />
        <Select label="Peran" value={role} onChange={(e) => setRole(e.target.value)}>
          {allowed.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </Select>
      </FormOverlay>

      <ConfirmDialog
        open={target !== null}
        title="Nonaktifkan akun?"
        itemName={target?.name ?? ""}
        confirmLabel="Nonaktifkan"
        onClose={() => setTarget(null)}
        onConfirm={async () => {
          if (!target) return;
          await onSetActive(target.id, false);
          toast({ title: "Akun dinonaktifkan", description: target.name });
        }}
      />

      <Modal
        open={link !== null}
        onClose={() => setLink(null)}
        title="Link undangan"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                navigator.clipboard?.writeText(link ?? "").then(
                  () => toast({ title: "Link disalin", tone: "info" }),
                  () => toast({ title: "Gagal menyalin. Salin manual dari kotak link.", tone: "danger" }),
                );
              }}
            >
              Salin link
            </Button>
            <Button onClick={() => setLink(null)}>Selesai</Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">Bagikan link ini kalau email belum sampai. Berlaku 24 jam dan hanya sekali pakai.</p>
        <p className="mt-2 break-all rounded-control border border-line bg-soft p-3 text-sm">{link}</p>
      </Modal>
    </>
  );
}
