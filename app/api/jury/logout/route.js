import { NextResponse } from 'next/server';
import { JURY_COOKIE } from '@/lib/server';

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(JURY_COOKIE, '', { path: '/', maxAge: 0 });
  return res;
}
