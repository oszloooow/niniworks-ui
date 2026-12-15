import type { ReactNode } from "react";
import Link from "next/link";
import { FileQuestion, RotateCw, ShieldAlert, TriangleAlert } from "lucide-react";
import { Button, buttonClass } from "../button";
import { EmptyState } from "../states";

function Page({
  icon,
  code,
  title,
  description,
  children,
  reference,
}: {
  icon: ReactNode;
  code: string;
  reference?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center">
      <EmptyState
        icon={icon}
        title={title}
        headingLevel={1}
        description={description}
        action={
          <div className="flex flex-col items-center gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-subtle">Kode {code}</p>
            {reference && <p className="text-xs text-ink-subtle">Kode rujukan: <span className="font-mono">{reference}</span></p>}
            <div className="flex flex-col gap-2 sm:flex-row">{children}</div>
          </div>
        }
      />
    </div>
  );
}

/** 403: sudah login, tetapi tidak berhak. Server tetap yang menolak; layar ini hanya penjelasan. */
export function ForbiddenScreen({ homeHref = "/" }: { homeHref?: string }) {
  return (
    <Page
      icon={<ShieldAlert />}
      code="403"
      title="Anda tidak punya akses"
      description="Akun Anda belum diizinkan membuka halaman ini. Minta admin menambahkan izin, lalu coba lagi."
    >
      <Link href={homeHref} className={buttonClass("primary")}>
        Kembali ke beranda
      </Link>
    </Page>
  );
}

/** 404: alamat tidak ada. */
export function NotFoundScreen({ homeHref = "/" }: { homeHref?: string }) {
  return (
    <Page
      icon={<FileQuestion />}
      code="404"
      title="Halaman tidak ditemukan"
      description="Alamatnya mungkin salah ketik atau halamannya sudah dipindah. Periksa alamatnya, atau mulai dari beranda."
    >
      <Link href={homeHref} className={buttonClass("primary")}>
        Kembali ke beranda
      </Link>
    </Page>
  );
}

/** Error tak terduga. `onRetry` biasanya `reset` dari error.tsx. Jangan tampilkan detail teknis ke pengguna. */
export function ErrorScreen({
  onRetry,
  homeHref = "/",
  digest,
}: {
  onRetry?: () => void;
  homeHref?: string;
  /** `error.digest` dari Next.js, untuk dicocokkan dengan log server. Jangan pernah tampilkan `error.message`. */
  digest?: string;
}) {
  return (
    <Page
      icon={<TriangleAlert />}
      code="500"
      reference={digest}
      title="Terjadi kesalahan"
      description="Halaman ini gagal dimuat. Data Anda aman. Coba lagi, atau kembali ke beranda kalau masih gagal."
    >
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} leftIcon={<RotateCw className="h-4 w-4" />}>
          Coba lagi
        </Button>
      )}
      <Link href={homeHref} className={buttonClass("primary")}>
        Kembali ke beranda
      </Link>
    </Page>
  );
}
