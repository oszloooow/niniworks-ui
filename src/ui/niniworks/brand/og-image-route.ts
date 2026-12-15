// Dipasang sebagai src/app/brand/og-image.png/route.ts: melayani /brand/og-image.png (pratinjau 1200x630).
import { OG_IMAGE_PNG } from "@/ui/niniworks/brand/assets";

export function GET() {
  return new Response(Buffer.from(OG_IMAGE_PNG, "base64"), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
