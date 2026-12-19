/**
 * Cloudflare Turnstile verification. Enabled only when TURNSTILE_SECRET is set,
 * so local development works without keys. The client IP is deliberately NOT
 * forwarded (it is optional for siteverify), so nothing identifying leaves the app.
 */
export async function verifyTurnstile(secret: string | undefined, token: string | undefined): Promise<boolean> {
  if (!secret) return true;
  if (!token) return false;
  const body = new FormData();
  body.set('secret', secret);
  body.set('response', token);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}
