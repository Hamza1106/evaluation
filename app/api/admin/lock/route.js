import { db, isAdmin, json, fail } from '@/lib/server';

export async function POST(req) {
  if (!(await isAdmin())) return json({ error: 'Not signed in' }, 401);
  const { locked } = await req.json().catch(() => ({}));
  try {
    const { error } = await db().from('settings').upsert({ key: 'locked', value: locked === true });
    if (error) throw error;
    return json({ locked: locked === true });
  } catch (e) {
    return fail(e);
  }
}
