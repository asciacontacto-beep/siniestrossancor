/** @type {import('next').NextConfig} */
const nextConfig = {
  // Playwright no debe ser bundleado por webpack/turbopack: se carga en runtime.
  serverExternalPackages: ['playwright', 'playwright-core'],
  // Hay otro package-lock.json en el home del usuario; fijamos la raiz a este proyecto.
  outputFileTracingRoot: import.meta.dirname,
};

export default nextConfig;
