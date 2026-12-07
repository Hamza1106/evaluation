import { JUDGES } from '@/lib/data';
import { currentJury, json } from '@/lib/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  const code = await currentJury();
  if (!code) return json({ error: 'Not signed in' }, 401);
  return json({ code, ...JUDGES[code] });
}
