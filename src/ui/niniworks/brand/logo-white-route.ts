// Dipasang sebagai src/app/brand/niniworks-logo-white.png/route.ts: melayani /brand/niniworks-logo-white.png.
import { LOGO_WHITE_PNG } from "@/ui/niniworks/brand/assets";

export function GET() {
  return new Response(Buffer.from(LOGO_WHITE_PNG, "base64"), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
