/** @type {import('next').NextConfig} */
const isExport = process.env.STATIC_EXPORT === '1';
const nextConfig = {
  reactStrictMode: true,
  ...(isExport ? { output: 'export', trailingSlash: true } : {}),
  images: { unoptimized: true },
  transpilePackages: ['three'],
  turbopack: { root: process.cwd() }, // STAGING ONLY: built outside Vercel's Next.js preset
};
export default nextConfig;
