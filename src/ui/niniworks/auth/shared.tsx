"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "../button";
import { OtpInput } from "../secret-input";
import type { AuthClient, AuthResult } from "./client";
import { passwordError } from "./rules";

export interface AuthScreenProps {
  client: AuthClient;
  appName: string;
  onSuccess(): void;
  /** Register publik dinyalakan: tampilkan tautan Daftar di layar masuk. */
  allowRegister?: boolean;
  demoRoles?: { label: string; onClick(): void }[];
  /** Kode contoh untuk mode demo; jangan diisi di produksi. */
  demoOtp?: string;
}

type Failure = Extract<AuthResult, { ok: false }>;

export const linkClass =
  "inline-flex min-h-11 items-center text-sm font-bold text-accent-strong underline-offset-4 hover:underline";

/**
 * Satu permintaan dalam satu waktu; ketukan kedua diabaikan. Setelah berhasil tetap terkunci
 * (layar sedang berpindah), kecuali `reusable` untuk aksi yang layarnya tetap dipakai.
 */
export function useAction({ reusable = false } = {}) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Failure | null>(null);
  const locked = useCountdown();

  function release() {
    running.current = false;
    setBusy(false);
  }

  // Sesudah berhasil, layar sengaja tetap terkunci (sedang pindah halaman). Kalau pengguna menekan
  // Back dan browser memulihkan halaman dari bfcache, kunci itu ikut pulih: buka lagi.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      running.current = false;
      setBusy(false);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  function clear() {
    setError(null);
    locked.start(0);
  }

  async function run(action: () => Promise<AuthResult>, onOk: () => void, onFail?: (f: Failure) => void) {
    // Ref, bukan state: dua kirim bisa terjadi sebelum layar sempat digambar ulang.
    if (running.current) return;
    running.current = true;
    setBusy(true);
    clear();
    let result: AuthResult;
    try {
      result = await action();
    } catch {
      result = GANGGUAN;
    }
    if (result.ok) {
      if (reusable) release();
      return onOk();
    }
    release();
    setError(result);
    if (result.code === "LOCKED" && result.retryAfterSec) locked.start(result.retryAfterSec);
    onFail?.(result);
  }

  return {
    busy,
    error,
    /** Pesan untuk layar, plus sisa waktu bila sedang ditahan. */
    message: error ? withWait(error.message, locked.left) : undefined,
    run,
    clear,
    /** Buka kunci lagi saat pengguna kembali ke form yang sudah berhasil dikirim. */
    reset() {
      release();
      clear();
    },
  };
}

export const GANGGUAN: Failure = {
  ok: false,
  code: "ERROR",
  message: "Terjadi gangguan. Periksa koneksi lalu coba lagi.",
};

function withWait(message: string, seconds: number) {
  return seconds > 0
    ? `${message} Coba lagi dalam ${Math.floor(seconds / 60)} menit ${seconds % 60} detik.`
    : message;
}

/** Hitung mundur berbasis jam, jadi tetap benar setelah tab di latar belakang. */
export function useCountdown(initialSeconds = 0) {
  const [left, setLeft] = useState(initialSeconds);
  const [until, setUntil] = useState(() => (initialSeconds ? Date.now() + initialSeconds * 1000 : 0));
  useEffect(() => {
    if (!until) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds) setUntil(0);
    };
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [until]);
  return {
    left,
    start(seconds: number) {
      setLeft(seconds);
      // 0 = tanpa timer; timer sisa bisa menimpa hitungan berikutnya dengan nol.
      setUntil(seconds ? Date.now() + seconds * 1000 : 0);
    },
  };
}

export function ErrorNote({ id, children }: { id?: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="rounded-control border-[1.5px] border-danger bg-danger-soft px-3 py-2 text-sm font-medium text-ink">
      {children}
    </p>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-control border-[1.5px] border-line-strong bg-soft px-3 py-2 text-sm text-ink">
      {children}
    </p>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <Button type="submit" loading={busy} className="w-full">
      {children}
    </Button>
  );
}

/** Form auth: kirim lewat Enter atau tombol. method="post" supaya isian tidak pernah masuk URL sebelum hidrasi. */
export function AuthForm({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      method="post"
      noValidate
      className="space-y-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}

/** Pesan salah password baru, dipasang di bawah isian yang bersangkutan. */
export function newPasswordErrors(password: string, confirm: string) {
  const own = passwordError(password);
  return own ? { password: own } : { confirm: passwordError(password, confirm) ?? undefined };
}

/** Langkah isi kode 6 angka, dengan kirim ulang setelah 60 detik. */
export function OtpStep({
  submitLabel,
  demoOtp,
  notice,
  unsentNotice,
  sendFailure,
  wait,
  onVerify,
  onResend,
  onVerified,
}: {
  submitLabel: string;
  demoOtp?: string;
  notice: string;
  /** Pengganti `notice` bila pengiriman kode pertama gagal. */
  unsentNotice?: string;
  sendFailure?: Failure | null;
  /** Sisa detik sebelum boleh kirim ulang. */
  wait: number;
  onVerify: (otp: string) => Promise<AuthResult>;
  onResend: () => Promise<AuthResult>;
  onVerified: (otp: string) => void;
}) {
  const [otp, setOtp] = useState("");
  const [incomplete, setIncomplete] = useState(false);
  const [unsent, setUnsent] = useState(sendFailure ?? null);
  const verify = useAction();

  return (
    <div className="space-y-4">
      <Notice>{unsent ? unsentNotice : notice}</Notice>
      <ErrorNote>{unsent?.message}</ErrorNote>
      {demoOtp && <DemoOtp code={demoOtp} />}
      <AuthForm
        onSubmit={() => {
          setIncomplete(otp.length < 6);
          if (otp.length < 6) return;
          verify.run(() => onVerify(otp), () => onVerified(otp));
        }}
      >
        <OtpInput
          value={otp}
          onChange={setOtp}
          error={incomplete ? "Isi 6 angka kode." : verify.message}
        />
        <SubmitButton busy={verify.busy}>{submitLabel}</SubmitButton>
      </AuthForm>
      <ResendButton
        wait={wait}
        onResend={onResend}
        onSent={() => (setOtp(""), setUnsent(null), verify.clear())}
      />
    </div>
  );
}

export function ResendButton({
  wait,
  onResend,
  onSent,
}: {
  wait: number;
  onResend: () => Promise<AuthResult>;
  onSent: () => void;
}) {
  const countdown = useCountdown(wait);
  const resend = useAction({ reusable: true });
  return (
    <div className="space-y-2">
      <ErrorNote>{resend.message}</ErrorNote>
      <Button
        variant="secondary"
        className="w-full"
        loading={resend.busy}
        disabled={countdown.left > 0}
        onClick={() =>
          resend.run(
            onResend,
            () => {
              countdown.start(RESEND_WAIT);
              onSent();
            },
            (f) => f.retryAfterSec && countdown.start(f.retryAfterSec),
          )
        }
      >
        {countdown.left > 0 ? `Kirim ulang kode (${countdown.left})` : "Kirim ulang kode"}
      </Button>
    </div>
  );
}

export const RESEND_WAIT = 60;

export function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="flex justify-center">
      <button type="button" className={linkClass} onClick={onClick}>
        Kembali
      </button>
    </div>
  );
}

export function DemoOtp({ code }: { code: string }) {
  return (
    <p className="rounded-control border-[1.5px] border-dashed border-line-strong px-3 py-2 text-sm text-ink">
      <b>Mode demo</b>: kode Anda <b className="tabular-nums">{code}</b>
    </p>
  );
}
