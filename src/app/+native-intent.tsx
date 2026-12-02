/**
 * OAuth return links (mobileapplication://integrations?provider=…).
 * While the app is running, the in-app auth session (services/integrations.ts
 * openOAuth) consumes the link — the router must not also navigate, so it stays
 * on the current screen. On a cold start (app was closed while the browser was
 * open) the link opens that provider's integration screen, which re-reads the
 * status; a Shopify completion id is passed along so it can be finished there.
 * Every other link is left unchanged.
 */
const PROVIDER_SCREENS: Record<string, string> = {
  email: '/integrations/email',
  instagram: '/integrations/instagram',
  meta: '/integrations/meta',
  shopify: '/integrations/shopify',
  whatsapp: '/integrations/whatsapp',
};

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    const [base, query = ''] = path.split('?');
    if (!/^(mobileapplication:\/\/\/?)?\/?integrations\/?$/.test(base)) return path;
    const params = new URLSearchParams(query.split('#')[0]);
    const screen = PROVIDER_SCREENS[params.get('provider') ?? ''];
    if (!screen) return path;
    if (!initial) return null;
    const complete = params.get('provider') === 'shopify' ? params.get('complete') : null;
    return complete && /^[a-f0-9]{48}$/.test(complete) ? `${screen}?complete=${complete}` : screen;
  } catch {
    return path;
  }
}
