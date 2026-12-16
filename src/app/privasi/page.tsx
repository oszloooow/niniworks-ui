import { LegalScreen, PRIVACY_TEMPLATE } from "@/ui/niniworks/pages/legal-screen";

// Templat: aplikasi nyata mengganti setiap [ISI ...] dan mengisi `updated`.
export default function PrivasiPage() {
  return <LegalScreen appName="Niniworks UI" title="Kebijakan privasi" sections={PRIVACY_TEMPLATE} />;
}
