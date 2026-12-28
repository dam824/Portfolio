/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  async rewrites() {
    return { beforeFiles: [
      { source: '/CV/Damien.pdf', destination: '/api/cv/fullstack' },
    ] }
  },
  // Sortie autonome uniquement pour l'image Docker (NEXT_OUTPUT=standalone).
  // Vercel et `npm run start` conservent le comportement standard.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
}

module.exports = nextConfig
