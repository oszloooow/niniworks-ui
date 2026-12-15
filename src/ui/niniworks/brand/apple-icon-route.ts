// Dipasang sebagai src/app/apple-icon.png/route.ts: melayani /apple-icon.png.
import { APPLE_ICON_PNG } from "@/ui/niniworks/brand/assets";

export function GET() {
  return new Response(Buffer.from(APPLE_ICON_PNG, "base64"), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
