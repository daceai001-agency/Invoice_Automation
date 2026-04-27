import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve(__dirname),
  },
  // Allow the app to fetch invoice images directly from the backend.
  // The <img> tags use the backend URL directly, so no Next.js Image
  // optimization proxy is needed — but we allowlist the domain just in case.
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "8001",
        pathname: "/api/file/**",
      },
    ],
  },

  // Proxy /api/* to the FastAPI backend during development so that
  // server components calling fetch("http://localhost:8001/...") work,
  // and the browser can also hit /api/* without CORS issues.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:8001/api/:path*",
      },
    ];
  },
};

export default nextConfig;
