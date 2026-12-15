// Dipasang sebagai src/app/brand/og-image.png/route.ts: melayani /brand/og-image.png (pratinjau 1200x630).
import { OG_IMAGE_PNG } from "@/ui/niniworks/brand/assets";

const BODY = Buffer.from(OG_IMAGE_PNG, "base64");

export function GET() {
  return new Response(BODY, {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
