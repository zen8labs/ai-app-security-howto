import type { NextConfig } from "next";

const config: NextConfig = {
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
