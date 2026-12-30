import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    viewTransition: true,
    // Reopening a recent screen is instant. Saving anything clears this straight away;
    // changes made on another device show within a minute.
    staleTimes: { dynamic: 30, static: 60 },
  },
};

export default nextConfig;
