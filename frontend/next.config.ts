/**
 * Next.js build configuration.
 */
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
 // "standalone" bundles only the files the server actually needs into
 // .next/standalone, which keeps the docker image (frontend/Dockerfile) small.
 // It has no effect on `npm run dev`.
 output: "standalone",
};

export default nextConfig;
