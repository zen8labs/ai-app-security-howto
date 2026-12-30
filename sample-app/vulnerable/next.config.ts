import type { NextConfig } from "next";

// This copy has security holes on purpose. It refuses to be built by a hosting service.
if (process.env.VERCEL || process.env.NETLIFY || process.env.CF_PAGES) {
  throw new Error("Do not put the vulnerable version online. Run it only on your own computer.");
}

const config: NextConfig = {
  experimental: {
    // Booking sends up to three design photos.
    serverActions: { bodySizeLimit: "50mb" },
    proxyClientMaxBodySize: "50mb",
  },
  images: {
    // 90 keeps the smooth pinks of the hero photo free of banding.
    qualities: [75, 90],
    // Photos uploaded to the "photos" bucket of a hosted Supabase project.
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/photos/**" },
    ],
  },
};

export default config;
