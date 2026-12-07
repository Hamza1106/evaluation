import { NextResponse } from 'next/server';
import { sign, passwordMatches, ADMIN_COOKIE, cookieOpts, fail } from '@/lib/server';

export async function POST(req) {
  const { password } = await req.json().catch(() => ({}));
  try {
    if (!passwordMatches(password || '')) return NextResponse.json({ error: 'Wrong password.' }, { status: 401 });
  } catch (e) {
    return fail(e);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, sign('admin'), { ...cookieOpts, maxAge: 60 * 60 * 12 });
  return res;
}
