import { db, isAdmin, getLocked, rowToEval, json, fail } from '@/lib/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await isAdmin())) return json({ error: 'Not signed in' }, 401);
  try {
    const { data, error } = await db().from('evaluations').select('*').order('updated_at', { ascending: false });
    if (error) throw error;
    return json({ evaluations: data.map(rowToEval), locked: await getLocked() });
  } catch (e) {
    return fail(e);
  }
}
