import { NextRequest, NextResponse } from 'next/server';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

function getOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : null;
  } catch {
    return null;
  }
}

const ALLOWED_ORIGINS = [
  process.env.NEXT_PUBLIC_API_URL,
  process.env.NEXTAUTH_URL,
  ...(process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://localhost:3001']),
].filter((value): value is string => !!value).map(getOrigin);

export function proxy(req: NextRequest) {
  const method = req.method.toUpperCase();

  if (SAFE_METHODS.includes(method)) {
    return NextResponse.next();
  }

  const origin = req.headers.get('origin');
  const referer = req.headers.get('referer');

  const isAllowed = (value: string | null): boolean =>
    value !== null && (value === req.nextUrl.origin || ALLOWED_ORIGINS.includes(value));

  const requestHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(':')[0]
    .toLowerCase();
  const isSameHost = (value: string | null): boolean => {
    if (!value || !requestHost) return false;
    try {
      return new URL(value).hostname.toLowerCase() === requestHost;
    } catch {
      return false;
    }
  };

  if (origin !== null && !isAllowed(origin) && !isSameHost(origin)) {
    return NextResponse.json({ error: 'Origen no permitido' }, { status: 403 });
  }

  const refererOrigin = referer === null ? null : getOrigin(referer);
  if (referer !== null && !isAllowed(refererOrigin) && !isSameHost(referer)) {
    return NextResponse.json({ error: 'Origen no permitido' }, { status: 403 });
  }

  if (origin && refererOrigin && origin !== refererOrigin) {
    return NextResponse.json({ error: 'Origen y Referer no coinciden' }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/especialista/:path*', '/enfermero/:path*', '/auditor/:path*', '/portero/:path*'],
};
