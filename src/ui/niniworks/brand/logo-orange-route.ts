// Dipasang sebagai src/app/brand/niniworks-logo-orange.png/route.ts: melayani /brand/niniworks-logo-orange.png.
import { LOGO_ORANGE_PNG } from "@/ui/niniworks/brand/assets";

export function GET() {
  return new Response(Buffer.from(LOGO_ORANGE_PNG, "base64"), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
