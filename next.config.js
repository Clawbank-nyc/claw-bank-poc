/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  /** Enables `output: 'standalone'` for Docker / Cloud Run (see deploy/docker/frontend). */
  output: "standalone",
};

module.exports = nextConfig;
