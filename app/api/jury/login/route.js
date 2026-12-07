import { NextResponse } from 'next/server';
import { JUDGES } from '@/lib/data';
import { sign, JURY_COOKIE, cookieOpts } from '@/lib/server';

export async function POST(req) {
  const { code } = await req.json().catch(() => ({}));
  const c = String(code || '').trim();
  if (!JUDGES[c]) return NextResponse.json({ error: 'That code is not on the jury list.' }, { status: 401 });
  const res = NextResponse.json({ code: c, ...JUDGES[c] });
  res.cookies.set(JURY_COOKIE, sign(c), cookieOpts);
  return res;
}
