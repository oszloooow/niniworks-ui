import {
  ADMIN_ROLE,
  assertCanAssignRole,
  assertCanDeactivate,
  type ManagedUser,
  type RoleRank,
} from "../../pages/permissions";

export interface AdminActionDeps {
  /** Id pengguna dari sesi. Hanya id; peran dan status dibaca ulang dari database. */
  sessionUserId(): Promise<string | null>;
  /** Semua pengguna dari database (bukan dari cache sesi). */
  loadUsers(): Promise<ManagedUser[]>;
  create(data: { name: string; email?: string; username?: string; role: string }): Promise<{ inviteUrl: string; emailSent?: boolean }>;
  setActive(userId: string, active: boolean): Promise<void>;
  roleRank: RoleRank;
  /** Jalankan penonaktifan satu per satu dalam proses ini (bawaan true). */
  serialize?: boolean;
}

const LAST_ADMIN = "Admin aktif terakhir tidak bisa dinonaktifkan. Jadikan akun lain admin dulu.";

/**
 * Aksi admin yang menjaga pelaku dan aturan. Pelaku dibaca ulang dari database pada setiap
 * panggilan: `session.user.role` bisa tertinggal (cache cookie) setelah admin diturunkan.
 */
export function createAdminActions(deps: AdminActionDeps) {
  let queue: Promise<unknown> = Promise.resolve();
  const serial = <T>(job: () => Promise<T>): Promise<T> => {
    if (deps.serialize === false) return job();
    const run = queue.then(job, job);
    queue = run.catch(() => undefined);
    return run;
  };

  async function actingAdmin(): Promise<ManagedUser> {
    const id = await deps.sessionUserId();
    const actor = id ? (await deps.loadUsers()).find((u) => u.id === id) : undefined;
    if (!actor || !actor.active) throw new Error("Sesi berakhir. Masuk lagi.");
    return actor;
  }

  return {
    async inviteUser(data: { name: string; email?: string; username?: string; role: string }) {
      const actor = await actingAdmin();
      if (actor.role !== ADMIN_ROLE) throw new Error("Hanya admin aktif yang bisa mengundang pengguna.");
      assertCanAssignRole(deps.roleRank, actor.role, data.role);
      const { inviteUrl, emailSent } = await deps.create(data);
      return { inviteUrl, emailSent };
    },

    /**
     * Batas: antrean ini hanya melindungi satu proses. Dengan banyak proses atau server,
     * dua admin bisa saling menonaktifkan bersamaan. Pemeriksaan ulang sesudah menulis
     * (lalu mengaktifkan kembali) menutup sebagian besar celahnya, tetapi yang tuntas hanya
     * transaksi database dengan kunci baris (SELECT ... FOR UPDATE pada admin aktif).
     */
    setAccountActive(userId: string, active: boolean): Promise<void> {
      return serial(async () => {
        const actor = await actingAdmin();
        if (actor.role !== ADMIN_ROLE) throw new Error("Hanya admin aktif yang bisa mengubah status akun.");
        if (active) return deps.setActive(userId, true);
        assertCanDeactivate(await deps.loadUsers(), actor.id, userId);
        await deps.setActive(userId, false);
        const after = await deps.loadUsers();
        if (!after.some((u) => u.role === ADMIN_ROLE && u.active)) {
          await deps.setActive(userId, true);
          throw new Error(LAST_ADMIN);
        }
      });
    },
  };
}
