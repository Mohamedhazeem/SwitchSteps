import type { NextConfig } from "next";

// Judge-accessible static hosting (plan.md T007): fully client-rendered app,
// no server actions/routes — verified compatible in Phase 1.
const nextConfig: NextConfig = {
  output: "export",
};

export default nextConfig;
