import { CRITERIA, JUDGES, STARTUPS } from '@/lib/data';
import { db, currentJury, getLocked, rowToEval, json, fail } from '@/lib/server';

export const dynamic = 'force-dynamic';

// This jury code's own evaluations + lock status
export async function GET() {
  const code = await currentJury();
  if (!code) return json({ error: 'Not signed in' }, 401);
  try {
    const { data, error } = await db().from('evaluations').select('*').eq('judge_code', code);
    if (error) throw error;
    return json({ evaluations: data.map(rowToEval), locked: await getLocked() });
  } catch (e) {
    return fail(e);
  }
}

const text = (v, max = 1000) => String(v ?? '').trim().slice(0, max);

// Create or update one evaluation
export async function POST(req) {
  const code = await currentJury();
  if (!code) return json({ error: 'Your session expired. Sign in again.' }, 401);
  const b = await req.json().catch(() => null);
  if (!b) return json({ error: 'Bad request' }, 400);

  if (!STARTUPS.some((s) => s.id === b.startupId)) return json({ error: 'Unknown startup' }, 400);
  if (!Array.isArray(b.scores) || b.scores.length !== CRITERIA.length) return json({ error: 'Scores are incomplete' }, 400);
  const scores = b.scores.map(Number);
  if (scores.some((v, i) => !Number.isInteger(v) || v < 0 || v > CRITERIA[i].max)) return json({ error: 'A score is out of range' }, 400);
  const total = scores.reduce((a, v) => a + v, 0);
  if (total === 0) return json({ error: 'Give marks for at least one criterion.' }, 400);
  if (![0, 1, 2].includes(b.recommendation)) return json({ error: 'Pick an overall recommendation.' }, 400);
  if (b.declared !== true) return json({ error: 'Tick the jury declaration to submit.' }, 400);

  const members = JUDGES[code].members;
  const evaluator = members ? (members.includes(b.evaluator) ? b.evaluator : null) : JUDGES[code].name;
  if (members && !evaluator) return json({ error: 'Choose who is scoring on this phone.' }, 400);

  try {
    if (await getLocked()) return json({ error: 'Scoring is locked by the admin.' }, 409);
    const row = {
      judge_code: code,
      startup_id: b.startupId,
      evaluator,
      ...Object.fromEntries(CRITERIA.map((c, i) => [c.key, scores[i]])),
      total,
      comments: (Array.isArray(b.comments) ? b.comments : []).slice(0, CRITERIA.length).map((c) => text(c, 500)),
      booth: text(b.booth, 20),
      members_present: text(b.membersPresent, 20),
      strengths: text(b.strengths),
      improvements: text(b.improvements),
      advice: text(b.advice),
      recommendation: b.recommendation,
      declared: true,
      updated_at: new Date().toISOString(),
    };
    const { data, error } = await db()
      .from('evaluations')
      .upsert(row, { onConflict: 'judge_code,startup_id' })
      .select()
      .single();
    if (error) throw error;
    return json({ evaluation: rowToEval(data) });
  } catch (e) {
    return fail(e);
  }
}
