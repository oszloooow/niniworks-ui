import { LegalScreen, TERMS_TEMPLATE } from "@/ui/niniworks/pages/legal-screen";

// Templat: aplikasi nyata mengganti setiap [ISI ...] dan mengisi `updated`.
export default function SyaratPage() {
  return <LegalScreen appName="Niniworks UI" title="Syarat dan ketentuan" sections={TERMS_TEMPLATE} />;
}
