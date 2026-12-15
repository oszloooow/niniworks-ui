import type { ReactNode } from "react";
import { BrandFooter } from "../brand-footer";

/** Dua panel: identitas di kiri, form di kanan. Di HP satu kolom. */
export function AuthLayout({
  appName,
  title,
  description,
  children,
}: {
  appName: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] bg-canvas md:grid-cols-2 md:grid-rows-none">
      <div className="flex min-w-0 flex-col justify-between gap-6 border-b-[1.5px] border-line-strong bg-[repeating-linear-gradient(0deg,transparent_0_31px,color-mix(in_srgb,var(--nw-ink)_7%,transparent)_31px_32px)] p-6 md:border-b-0 md:border-r-[1.5px] md:p-11">
        <p className="flex items-center gap-2.5 text-lg font-extrabold text-ink">
          <span aria-hidden className="h-5 w-5 shrink-0 rounded-[50%_50%_50%_3px] bg-accent" />
          <span className="min-w-0 break-words">{appName}</span>
        </p>
        <div>
          <p className="text-2xl font-extrabold leading-tight tracking-tight text-ink md:text-[34px]">
            Kerja beres, <span className="shadow-[inset_0_-0.32em_color-mix(in_srgb,var(--color-accent)_40%,transparent)]">satu tempat.</span>
          </p>
          <p className="mt-3 hidden text-sm text-ink-muted md:block">
            Catatan usaha Anda tersimpan rapi dan bisa dibuka dari HP maupun komputer.
          </p>
        </div>
        <BrandFooter className="hidden justify-start py-0 md:flex" />
      </div>
      <main className="flex min-w-0 flex-col items-center justify-start p-6 md:justify-center md:p-11">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
          <div className="mt-6 space-y-4">{children}</div>
          <BrandFooter className="mt-6 md:hidden" />
        </div>
      </main>
    </div>
  );
}
