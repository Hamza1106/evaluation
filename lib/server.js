// Server-only helpers: database client, signed session cookies, row mapping.
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { createClient } from '@supabase/supabase-js';
import { CRITERIA, JUDGES } from './data';

let client;
export function db() {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set');
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}

// ---------- sessions (HMAC-signed httpOnly cookies) ----------
export const JURY_COOKIE = 'vb_jury';
export const ADMIN_COOKIE = 'vb_admin';
export const cookieOpts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 60 * 60 * 24 * 2, // 2 days
};

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s && process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is not set');
  return s || 'local-dev-secret';
};
const mac = (v) => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export const sign = (v) => `${v}.${mac(v)}`;
export function verify(token) {
  if (!token) return null;
  const i = token.lastIndexOf('.');
  if (i < 1) return null;
  const v = token.slice(0, i);
  return same(token.slice(i + 1), mac(v)) ? v : null;
}

export async function currentJury() {
  const code = verify((await cookies()).get(JURY_COOKIE)?.value);
  return code && JUDGES[code] ? code : null;
}
export async function isAdmin() {
  return verify((await cookies()).get(ADMIN_COOKIE)?.value) === 'admin';
}
export function passwordMatches(input) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real) throw new Error('ADMIN_PASSWORD is not set');
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
  return same(h(input), h(real));
}

// ---------- data ----------
export async function getLocked() {
  const { data, error } = await db().from('settings').select('value').eq('key', 'locked').maybeSingle();
  if (error) throw error;
  return data?.value === true;
}

export function rowToEval(r) {
  return {
    judgeCode: r.judge_code,
    startupId: r.startup_id,
    evaluator: r.evaluator || '',
    scores: CRITERIA.map((c) => r[c.key]),
    total: r.total,
    comments: Array.isArray(r.comments) ? r.comments : [],
    booth: r.booth || '',
    membersPresent: r.members_present || '',
    strengths: r.strengths || '',
    improvements: r.improvements || '',
    advice: r.advice || '',
    recommendation: r.recommendation,
    updatedAt: r.updated_at,
  };
}

export const json = (body, status = 200) => Response.json(body, { status });
export const fail = (err) => {
  console.error(err);
  return json({ error: 'Server error. Check the database settings.' }, 500);
};
