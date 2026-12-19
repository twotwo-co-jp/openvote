import { defineMiddleware } from 'astro:middleware';

/**
 * Community polls are capability-URL pages: whoever holds the link can see them, nobody else
 * should find them. So these responses must never be indexed, cached, or leak their URL
 * through Referer, and must not load anything from a third party (except Turnstile).
 */
export const onRequest = defineMiddleware(async (ctx, next) => {
  const res = await next();
  const p = ctx.url.pathname;
  if (!p.startsWith('/poll') && !p.startsWith('/_actions')) return res;

  const h = new Headers(res.headers);
  h.set('Cache-Control', 'no-store');
  h.set('Referrer-Policy', 'no-referrer');
  h.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('X-Frame-Options', 'DENY');
  h.set(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // Astro emits small inline scripts for island hydration.
      "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self'",
      'frame-src https://challenges.cloudflare.com',
      "form-action 'self'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ].join('; '),
  );
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
});
