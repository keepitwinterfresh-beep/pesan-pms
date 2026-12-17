/** @type {import('next').NextConfig} */
const desktopBuild = process.env.PESAN_PMS_DESKTOP_BUILD === '1'

const nextConfig = {
  ...(desktopBuild ? { output: 'standalone' } : {}),
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // External packages that should be bundled
  serverExternalPackages: ['better-sqlite3'],
}

export default nextConfig
