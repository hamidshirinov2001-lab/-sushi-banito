/** @type {import('next').NextConfig} */
const isExport = process.env.STATIC_EXPORT === '1';
const nextConfig = {
  reactStrictMode: true,
  ...(isExport ? { output: 'export', trailingSlash: true } : {}),
  // new file names for every chunk: browsers that cached a "not found" answer during the 2026-12-29 release ask again
  outputHashSalt: '2026-12-29b',
  images: { unoptimized: true },
  transpilePackages: ['three'],
  turbopack: { root: process.cwd() }, // STAGING ONLY: built outside Vercel's Next.js preset
};
export default nextConfig;
