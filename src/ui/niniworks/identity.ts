import type { Metadata } from "next";

/** Metadata standar Niniworks: judul, favicon oranye, gambar pratinjau 1200x630. */
export function ninimetadata({
  appName,
  baseUrl,
}: {
  appName: string;
  baseUrl: string;
}): Metadata {
  const description = `${appName} — dibuat oleh Niniworks.`;
  const image = {
    url: "/brand/og-image.png",
    width: 1200,
    height: 630,
    alt: appName,
  };
  return {
    metadataBase: new URL(baseUrl),
    title: appName,
    description,
    icons: { icon: "/icon.png", apple: "/apple-icon.png" },
    openGraph: {
      type: "website",
      url: baseUrl,
      siteName: appName,
      title: appName,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: appName,
      description,
      images: [image.url],
    },
  };
}
