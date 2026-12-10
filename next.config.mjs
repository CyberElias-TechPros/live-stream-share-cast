/** @type {import('next').NextConfig} */
const apiTarget = (process.env.API_TARGET || 'http://127.0.0.1:8787').replace(/\/$/, '');
const nextConfig = {
  // Arena preview hosts are generated per session; this only affects dev.
  allowedDevOrigins: ['*.e2b.app'],
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiTarget}/api/:path*` }];
  },
};
export default nextConfig;
