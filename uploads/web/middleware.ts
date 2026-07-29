import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { resolveApiOrigin } from './lib/runtime-env';

const isDev = process.env.NODE_ENV === 'development';

export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());

  // API origin from server-side env at request time (self-hosted Next reads
  // process.env in middleware at runtime), not from a build-time NEXT_PUBLIC var.
  const apiOrigin = resolveApiOrigin(process.env.API_URL, isDev);

  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    // eval needed only in dev for HMR
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(' ');

  const csp = [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    // Media is served from the API origin (signed /api/uploads URLs). Include it
    // explicitly so previews load when the API is a different origin/scheme than
    // the web app (e.g. http://127.0.0.1:4000 in CI/dev, or a separate api. host).
    `img-src 'self' data: blob: https: ${apiOrigin}`.trim(),
    `media-src 'self' blob: https: ${apiOrigin}`.trim(),
    `connect-src 'self' https: wss:${isDev ? ' http: ws:' : ''} ${apiOrigin}`.trim(),
    "frame-ancestors 'self'",
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set('content-security-policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!_next/static|_next/image|favicon\\.ico|icon-|manifest\\.json|sw\\.js).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
