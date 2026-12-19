import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
export const cookieName = 'bs_admin';
export function checkPassword(password: string) {
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!hash) return false;
  const [salt, expectedHex] = hash.split(':');
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
function signature(payload: string) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('Admin session secret is not configured');
  return createHmac('sha256', secret).update(payload).digest('hex');
}
export function createSession() {
  const payload = `admin:${Math.floor(Date.now()/1000) + 60*60*8}:${randomBytes(16).toString('hex')}`;
  return `${payload}.${signature(payload)}`;
}
export async function isAdmin() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !process.env.ADMIN_SESSION_SECRET) return false;
  try {
    const [payload, supplied, extra] = token.split('.');
    if (!payload || !supplied || extra) return false;
    const expected = Buffer.from(signature(payload), 'hex'), actual = Buffer.from(supplied, 'hex');
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
    const [role, expiry, nonce] = payload.split(':');
    return role === 'admin' && !!nonce && Number(expiry) > Date.now()/1000;
  } catch { return false; }
}
export function sameOrigin(request: Request) {
  const allowed = (process.env.ADMIN_ALLOWED_ORIGINS || 'http://127.0.0.1:3000,http://localhost:3000').split(',').map(s=>s.trim());
  const origin = request.headers.get('origin');
  return !!origin && allowed.includes(origin);
}
export function secureCookie(request: Request) {
  // Remote deployments require HTTPS. HTTP cookies are allowed only on local loopback.
  const url = new URL(request.headers.get('origin') || request.url);
  return !['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.protocol === 'https:';
}
