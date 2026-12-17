"use client";

// Dipakai bila layout akar sendiri gagal, jadi tanpa DemoShell dan tanpa gaya aplikasi.
// Tidak bisa dijalankan di situs statis ini; ada untuk disalin ke aplikasi server.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="id">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <h1>Terjadi kesalahan</h1>
        <p>Halaman gagal dimuat. Coba lagi, atau muat ulang halaman ini.</p>
        {error.digest && <p>Kode rujukan: {error.digest}</p>}
        {/* nini-ignore: global-error menggantikan layout akar, CSS kit tidak termuat */}
        <button type="button" onClick={reset} style={{ minHeight: 44, padding: "0 1rem" }}>
          Coba lagi
        </button>
      </body>
    </html>
  );
}
