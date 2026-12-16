import { describe, expect, it } from "vitest";
import { createAdminActions } from "../src/ui/niniworks/auth/server/admin-actions";
import type { ManagedUser } from "../src/ui/niniworks/auth/permissions";

const tick = () => new Promise((r) => setTimeout(r, 0));

function fake(users: ManagedUser[], session: string | null, serialize = true) {
  const db = users.map((u) => ({ ...u }));
  const created: unknown[] = [];
  const actions = createAdminActions({
    sessionUserId: async () => session,
    loadUsers: async () => {
      await tick();
      return db.map((u) => ({ ...u }));
    },
    create: async (d) => {
      created.push(d);
      return { inviteUrl: "https://x/buat-password#token=t", emailSent: false };
    },
    setActive: async (id, active) => {
      await tick();
      db.find((u) => u.id === id)!.active = active;
    },
    roleRank: ["kasir", "admin"],
    serialize,
  });
  return { db, created, actions };
}

const u = (id: string, role: string, active = true): ManagedUser => ({ id, role, active });

describe("pelaku dibaca dari database", () => {
  it("admin yang sudah diturunkan menjadi kasir ditolak walau sesinya masih ingat peran lama", async () => {
    const s = fake([u("a", "kasir"), u("b", "admin")], "a");
    await expect(s.actions.inviteUser({ name: "X", email: "x@toko.id", role: "kasir" })).rejects.toThrow("Hanya admin aktif");
    await expect(s.actions.setAccountActive("b", false)).rejects.toThrow("Hanya admin aktif");
    expect(s.created).toHaveLength(0);
  });
  it("pelaku nonaktif atau tanpa sesi ditolak", async () => {
    await expect(fake([u("a", "admin", false)], "a").actions.inviteUser({ name: "X", email: "x@toko.id", role: "kasir" })).rejects.toThrow("Sesi berakhir");
    await expect(fake([u("a", "admin")], null).actions.setAccountActive("a", true)).rejects.toThrow("Sesi berakhir");
  });
  it("inviteUser mengembalikan emailSent dan menolak peran di atas pelaku", async () => {
    const s = fake([u("a", "admin")], "a");
    expect(await s.actions.inviteUser({ name: "X", email: "x@toko.id", role: "kasir" })).toEqual({
      inviteUrl: "https://x/buat-password#token=t",
      emailSent: false,
    });
  });
});

describe("dua admin saling menonaktifkan bersamaan", () => {
  const settle = (ps: Promise<void>[]) => Promise.allSettled(ps);

  it("dengan antrean: satu berhasil, satu ditolak, admin aktif tersisa", async () => {
    const s = fake([u("a", "admin"), u("b", "admin")], "a");
    const r = await settle([s.actions.setAccountActive("b", false), s.actions.setAccountActive("b", false)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(s.db.some((x) => x.role === "admin" && x.active)).toBe(true);
  });

  it("tanpa antrean: pemeriksaan ulang sesudah menulis mengaktifkan kembali dan memberi pesan aman", async () => {
    // Pelaku berbeda per panggilan: sesi dibuat terpisah tetapi berbagi satu database.
    const db = [u("a", "admin"), u("b", "admin")];
    const make = (session: string) =>
      createAdminActions({
        sessionUserId: async () => session,
        loadUsers: async () => {
          await tick();
          return db.map((x) => ({ ...x }));
        },
        create: async () => ({ inviteUrl: "" }),
        setActive: async (id, active) => {
          await tick();
          db.find((x) => x.id === id)!.active = active;
        },
        roleRank: ["kasir", "admin"],
        serialize: false,
      });
    const r = await settle([make("a").setAccountActive("b", false), make("b").setAccountActive("a", false)]);
    expect(db.some((x) => x.role === "admin" && x.active)).toBe(true);
    const failed = r.filter((x): x is PromiseRejectedResult => x.status === "rejected");
    expect(failed.length).toBeGreaterThanOrEqual(1);
    expect(String(failed[0].reason.message)).toContain("Admin aktif terakhir");
  });
});

describe("penonaktifan bersamaan: antrean, kunci antarproses, dan pemulihan gagal", () => {
  const settle = (ps: Promise<void>[]) => Promise.allSettled(ps);

  it("antrean satu proses: dua admin saling menonaktifkan, satu berhasil", async () => {
    const db = [u("a", "admin"), u("b", "admin")];
    let call = 0;
    const actors = ["a", "b"];
    const actions = createAdminActions({
      // Tiap permintaan membawa sesinya sendiri: panggilan pertama a, kedua b.
      sessionUserId: async () => actors[call++ % 2],
      loadUsers: async () => {
        await tick();
        return db.map((x) => ({ ...x }));
      },
      create: async () => ({ inviteUrl: "" }),
      setActive: async (id, active) => {
        await tick();
        db.find((x) => x.id === id)!.active = active;
      },
      roleRank: ["kasir", "admin"],
    });
    const r = await settle([actions.setAccountActive("b", false), actions.setAccountActive("a", false)]);
    expect(r.map((x) => x.status)).toEqual(["fulfilled", "rejected"]);
    expect(db).toEqual([u("a", "admin"), u("b", "admin", false)]);
  });

  it("kunci antarproses (mis. pg_advisory_xact_lock): tidak perlu menulis lalu memulihkan", async () => {
    const db = [u("a", "admin"), u("b", "admin")];
    const writes: [string, boolean][] = [];
    // Satu kunci bersama, dua instans terpisah (dua proses PM2).
    let chain: Promise<unknown> = Promise.resolve();
    const lock = <T,>(job: () => Promise<T>): Promise<T> => {
      const run = chain.then(job, job);
      chain = run.catch(() => undefined);
      return run;
    };
    const make = (session: string) =>
      createAdminActions({
        sessionUserId: async () => session,
        loadUsers: async () => {
          await tick();
          return db.map((x) => ({ ...x }));
        },
        create: async () => ({ inviteUrl: "" }),
        setActive: async (id, active) => {
          await tick();
          writes.push([id, active]);
          db.find((x) => x.id === id)!.active = active;
        },
        roleRank: ["kasir", "admin"],
        serialize: false,
        lock,
      });
    const r = await settle([make("a").setAccountActive("b", false), make("b").setAccountActive("a", false)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    expect(writes).toEqual([["b", false]]);
    expect(db.some((x) => x.role === "admin" && x.active)).toBe(true);
  });

  it("pemulihan yang gagal memberi pesan yang bisa ditindaklanjuti, bukan galat mentah", async () => {
    const db = [u("a", "admin"), u("b", "admin")];
    const actions = createAdminActions({
      sessionUserId: async () => "a",
      // Proses lain menonaktifkan a tepat sesudah pemeriksaan: setelah menulis, tak ada admin aktif.
      loadUsers: async () => db.map((x) => ({ ...x })),
      create: async () => ({ inviteUrl: "" }),
      setActive: async (id, active) => {
        if (active) throw new Error("connect ECONNREFUSED 10.0.0.5:5432");
        db.find((x) => x.id === id)!.active = false;
        db[0].active = false;
      },
      roleRank: ["kasir", "admin"],
    });
    const err = await actions.setAccountActive("b", false).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toContain("Admin aktif terakhir");
    expect((err as Error).message).toContain("aktifkan");
    expect((err as Error).message).not.toContain("ECONNREFUSED");
  });
});
