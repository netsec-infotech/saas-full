import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Clickable design preview of the employee app (static files in public/employee-app-preview)
      { source: '/employee-app-preview', destination: '/employee-app-preview/index.html', permanent: false },
    ];
  },
  async rewrites() {
    const rawApiUrl = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || '';
    const backendUrl = rawApiUrl.startsWith('http') ? rawApiUrl : 'http://localhost:5000/api';
    const backendBase = backendUrl.replace(/\/api\/?$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${backendBase}/api/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendBase}/uploads/:path*`,
      },
      {
        source: '/:filename((?!_next|assets|favicon|icon).*\\.(?:jpg|jpeg|png|webp|gif|pdf|svg))',
        destination: `${backendBase}/uploads/:filename`,
      },
    ];
  },
  // Keep build file tracing inside frontend/ (a package-lock.json higher up the server confuses it)
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
