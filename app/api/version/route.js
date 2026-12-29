export const dynamic = 'force-dynamic'

export function GET() {
  const revision = process.env.PORTFOLIO_REVISION
  const deployment = process.env.PORTFOLIO_DEPLOYMENT
  return Response.json({
    revision: /^[a-f0-9]{40}$/.test(revision || '') ? revision : null,
    deployment: /^[0-9]{1,20}$/.test(deployment || '') ? deployment : null,
  }, {
    headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  })
}
