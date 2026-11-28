import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: `npm run dev:lan` sets LAN_HOST so a phone on the same Wi-Fi can load
  // dev assets and HMR. Ignored by `next build` / production.
  allowedDevOrigins: process.env.LAN_HOST ? [process.env.LAN_HOST] : [],
};

export default nextConfig;
