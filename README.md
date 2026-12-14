# Niniworks UI

Bahasa visual dan registry komponen bergaya shadcn untuk aplikasi bisnis Niniworks (`template.niniworks.com`).

## Karakter Utama
- **Tipografi:** Plus Jakarta Sans + `tabular-nums` untuk nominal Rupiah dan tabel.
- **Warna 2 Lapis:** Aksen default oranye Niniworks (`#ff6a00`, tombol `#c2410c` demi kontras ≥ 4,5:1), bisa diganti per klien cukup dengan 1 variabel CSS (`--nw-accent`).
- **Responsif Tanpa Scroll Horizontal:**
  - Desktop: sidebar kiri 264px yang bisa di-collapse ke rail 76px (tersimpan di cookie).
  - Tablet: rail ikon 76px dengan panel penuh sementara.
  - HP: bottom bar 4 menu utama + drawer "Lainnya", dan tabel otomatis berubah jadi kartu + accordion Detail.
- **Mandiri (Beli Putus):** Komponen disalin langsung ke folder `src/ui/niniworks/` di proyek app klien.

## Cara Pasang ke App Next.js (Tailwind v4)

Pasang semua komponen sekaligus:
```bash
npx shadcn@latest add https://template.niniworks.com/r/niniworks-all.json
```

Atau pasang per bagian:
```bash
npx shadcn@latest add https://template.niniworks.com/r/niniworks-base.json
npx shadcn@latest add https://template.niniworks.com/r/app-shell.json
npx shadcn@latest add https://template.niniworks.com/r/data-table.json
npx shadcn@latest add https://template.niniworks.com/r/form-kit.json
npx shadcn@latest add https://template.niniworks.com/r/feedback.json
```

Lalu di `src/app/globals.css`:
```css
@import "tailwindcss";
@import "../ui/niniworks/tokens.css";
```

Dan di `src/app/layout.tsx`, pasang `jakarta.variable` dari `@/ui/niniworks/fonts` pada tag `<html>`.

## Pengembangan Lokal
```bash
npm install
npm run registry:build   # membangun public/r/*.json
npm test                 # Vitest
npm run build            # static export ke out/ (Cloudflare Pages)
```
