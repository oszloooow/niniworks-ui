// Dipasang sebagai src/app/icon.png/route.ts: melayani /icon.png (ikon tab).
import { ICON_PNG } from "@/ui/niniworks/brand/assets";

export function GET() {
  return new Response(Buffer.from(ICON_PNG, "base64"), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
  });
}
