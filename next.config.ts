import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "s-maxage=300, stale-while-revalidate",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
