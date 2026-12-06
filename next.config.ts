import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["postgres"],
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "alnd.ai" }],
        destination: "https://www.alnd.ai/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
