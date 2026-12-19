import { NextResponse, type NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import { logEvent, withRequestId } from './lib/logger.server';

export function proxy(request: NextRequest) {
  const requestId = randomUUID();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('x-request-id', requestId);
  withRequestId(requestId, () => {
    logEvent('info', 'http.request', { method: request.method, path: request.nextUrl.pathname });
  });
  return response;
}

export const config = {
  matcher: ['/((?!_next/|fonts/|motion/|editorial/|icon\\.svg|favicon\\.ico).*)'],
};
