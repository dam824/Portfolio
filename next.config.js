/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    return [{ source: '/cv', destination: '/CV/Damien.pdf' }]
  },
  async headers() {
    return [{
      source: '/cv',
      headers: [
        { key: 'Content-Disposition', value: 'inline; filename="CV_Damien_Dagory_FullStack.pdf"' },
        { key: 'X-Robots-Tag', value: 'noindex' },
      ],
    }]
  },
  // Sortie autonome uniquement pour l'image Docker (NEXT_OUTPUT=standalone).
  // Vercel et `npm run start` conservent le comportement standard.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
}

module.exports = nextConfig
