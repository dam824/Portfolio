// Exécuté une fois au démarrage du serveur Next.js.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { installClientIpGuard } = await import('./lib/client-ip-guard.cjs');
    installClientIpGuard();
  }
}
