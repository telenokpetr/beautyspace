import type { Instrumentation } from 'next';

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    const { logEvent } = await import('./lib/logger.server');
    const rawId = request.headers['x-request-id'];
    const requestId = Array.isArray(rawId) ? rawId[0] : rawId;
    const message = error instanceof Error ? error.message : String(error);
    const digest = typeof error === 'object' && error !== null && 'digest' in error ? String((error as { digest?: unknown }).digest) : undefined;
    const stack = error instanceof Error ? error.stack?.slice(0, 4000) : undefined;
    logEvent('error', 'request.error', {
      ...(requestId ? { requestId } : {}),
      path: request.path, method: request.method,
      routerKind: context.routerKind, routePath: context.routePath, routeType: context.routeType,
      message, digest, stack,
    });
  } catch (loggingError) {
    console.error('beautyspace request error logger failed', loggingError);
  }
};
