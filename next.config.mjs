/** @type {import('next').NextConfig} */
const nextConfig = {
  // Playwright y better-sqlite3 no deben bundlearse: se cargan en runtime (nativo).
  serverExternalPackages: ['playwright', 'playwright-core', 'better-sqlite3'],
  // Hay otro package-lock.json en el home del usuario; fijamos la raiz a este proyecto.
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
