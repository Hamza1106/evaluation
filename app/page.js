'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CRITERIA, RECOMMENDATIONS, STARTUPS, band } from '@/lib/data';

const EMPTY = () => CRITERIA.map(() => 0);
const WELCOME_MS = 1200;

async function api(path, options) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || 'Something went wrong. Check your internet and try again.');
    err.status = res.status;
    throw err;
  }
  return body;
}

export default function JuryApp() {
  const [screen, setScreen] = useState('loading'); // loading | pin | welcome | who | list | score | done
  const [judge, setJudge] = useState(null); // { code, name, members? }
  const [evaluator, setEvaluator] = useState('');
  const [mine, setMine] = useState({}); // startupId -> evaluation
  const [locked, setLocked] = useState(false);
  const [loadErr, setLoadErr] = useState('');
  const [current, setCurrent] = useState(null);
  const [lastTotal, setLastTotal] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const { evaluations, locked } = await api('/api/jury/evaluations');
      const m = {};
      evaluations.forEach((e) => (m[e.startupId] = e));
      setMine(m);
      setLocked(locked);
      setLoadErr('');
    } catch (e) {
      if (e.status === 401) return backToPin();
      setLoadErr(e.message);
    }
  }, []);

  function backToPin() {
    setJudge(null);
    setMine({});
    setScreen('pin');
  }

  function storedEvaluator(j) {
    try {
      const v = localStorage.getItem(`vb_evaluator_${j.code}`);
      return j.members?.includes(v) ? v : '';
    } catch {
      return '';
    }
  }

  // restore session on refresh (no welcome screen the second time)
  useEffect(() => {
    api('/api/jury/me')
      .then((j) => {
        setJudge(j);
        const ev = j.members ? storedEvaluator(j) : j.name;
        setEvaluator(ev);
        setScreen(j.members && !ev ? 'who' : 'list');
        refresh();
      })
      .catch(() => setScreen('pin'));
  }, [refresh]);

  // keep the list fresh (shared code 105 has two phones on it)
  useEffect(() => {
    if (screen !== 'list') return;
    refresh();
    const t = setInterval(refresh, 15000);
    return () => clearInterval(t);
  }, [screen, refresh]);

  function onSignedIn(j) {
    setJudge(j);
    const ev = j.members ? storedEvaluator(j) : j.name;
    setEvaluator(ev);
    setScreen('welcome');
    refresh();
    setTimeout(() => setScreen(j.members && !ev ? 'who' : 'list'), WELCOME_MS);
  }

  function pickEvaluator(name) {
    setEvaluator(name);
    try { localStorage.setItem(`vb_evaluator_${judge.code}`, name); } catch {}
    setScreen('list');
  }

  async function signOut() {
    await api('/api/jury/logout', { method: 'POST' }).catch(() => {});
    backToPin();
  }

  const doneCount = Object.keys(mine).length;

  return (
    <main className="phone">
      {screen === 'loading' && <div className="pin" aria-busy="true" />}
      {screen === 'pin' && <PinScreen onSuccess={onSignedIn} />}
      {screen === 'welcome' && judge && (
        <section className="welcome" aria-live="polite">
          <img src="/logo.jpg" alt="Venture Bazaar logo" width="120" height="120" className="logo" />
          <span className="welcome-small">Welcome</span>
          <h1>{judge.name}</h1>
          <span className="welcome-sub">Venture Bazaar 2026 · Jury code {judge.code}</span>
        </section>
      )}
      {screen === 'who' && judge && (
        <section className="pin">
          <div className="pin-head">
            <img src="/logo.jpg" alt="" width="88" height="88" className="logo" />
            <h1>Who is scoring on this phone?</h1>
            <p>Code {judge.code} is shared. Your name is saved with every score you submit.</p>
          </div>
          <div className="who-list">
            {judge.members.map((m) => (
              <button key={m} className="who-btn" onClick={() => pickEvaluator(m)}>{m}</button>
            ))}
          </div>
        </section>
      )}
      {screen === 'list' && judge && (
        <ListScreen
          judge={judge}
          evaluator={evaluator}
          mine={mine}
          doneCount={doneCount}
          loadErr={loadErr}
          onOpen={(s) => { setCurrent(s); setScreen('score'); }}
          onSwitch={judge.members ? () => setScreen('who') : null}
          onSignOut={signOut}
        />
      )}
      {screen === 'score' && current && (
        <ScoreScreen
          key={current.id}
          judge={judge}
          evaluator={evaluator}
          startup={current}
          prev={mine[current.id] || null}
          locked={locked}
          onBack={() => setScreen('list')}
          onExpired={backToPin}
          onSaved={(ev) => {
            setMine((m) => ({ ...m, [ev.startupId]: ev }));
            setLastTotal(ev.total);
            setScreen('done');
          }}
        />
      )}
      {screen === 'done' && current && (
        <div className="done">
          <div className="done-icon">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </div>
          <h2>Score saved</h2>
          <p>
            {current.name} received <strong style={{ color: 'var(--ink)' }}>{lastTotal} / 100</strong>. You can still edit it until the admin locks scoring.
          </p>
          <button className="btn-green" onClick={() => setScreen('list')}>Next startup</button>
          <span className="band">{doneCount} of {STARTUPS.length} scored</span>
        </div>
      )}
    </main>
  );
}

function PinScreen({ onSuccess }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function press(k) {
    if (busy) return;
    setErr('');
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    if (k === 'clr') return setPin('');
    const next = (pin + k).slice(0, 3);
    setPin(next);
    if (next.length < 3) return;
    setBusy(true);
    try {
      const j = await api('/api/jury/login', { method: 'POST', body: JSON.stringify({ code: next }) });
      onSuccess(j);
    } catch (e) {
      setPin('');
      setErr(e.status === 401 ? 'That code is not on the jury list. Try again.' : e.message);
    } finally {
      setBusy(false);
    }
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'clr', '0', 'del'];
  return (
    <section className="pin">
      <div className="pin-head">
        <img src="/logo.jpg" alt="Venture Bazaar logo" width="116" height="116" className="logo" />
        <h1>Jury sign in</h1>
        <p>Enter the 3 digit jury code you were given at the desk.</p>
      </div>
      <div className="dots" aria-live="polite">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`dot ${pin[i] ? 'on' : ''}`}>{pin[i] || ''}</div>
        ))}
      </div>
      <div className="pin-err" role="alert">{busy ? 'Checking…' : err}</div>
      <div className="keypad">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            className={`key ${k === 'clr' || k === 'del' ? 'ghost' : ''}`}
            aria-label={k === 'del' ? 'Delete digit' : k === 'clr' ? 'Clear code' : `Digit ${k}`}
            onClick={() => press(k)}
          >
            {k === 'del' ? '⌫' : k === 'clr' ? 'Clear' : k}
          </button>
        ))}
      </div>
      <p className="pin-foot">Sukkur IBA University · Technology Entrepreneurship</p>
    </section>
  );
}

function ListScreen({ judge, evaluator, mine, doneCount, loadErr, onOpen, onSwitch, onSignOut }) {
  const [tab, setTab] = useState('All');
  const [q, setQ] = useState('');

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return STARTUPS.filter(
      (x) => (tab === 'All' || x.section === tab) && (!s || `${x.name} ${x.members}`.toLowerCase().includes(s))
    );
  }, [tab, q]);

  return (
    <>
      <header className="topbar">
        <div className="who">
          <img src="/logo.jpg" alt="" width="40" height="40" className="logo" />
          <div className="who-text">
            <small>Code {judge.code}{onSwitch ? ` · ${judge.name}` : ''}</small>
            <strong>{evaluator || judge.name}</strong>
          </div>
          {onSwitch && <button className="btn-outline" onClick={onSwitch}>Switch</button>}
          <button className="btn-outline" onClick={onSignOut}>Sign out</button>
        </div>
        <div>
          <div className="progress-row"><span>{onSwitch ? 'Code progress' : 'Your progress'}</span><strong>{doneCount} of {STARTUPS.length} scored</strong></div>
          <div className="track" style={{ marginTop: 8 }}><div style={{ width: `${(doneCount / STARTUPS.length) * 100}%` }} /></div>
        </div>
      </header>
      <div className="filters">
        {loadErr && <div className="locked-note">{loadErr}</div>}
        <input className="search" type="search" placeholder="Search startup or member" aria-label="Search startups" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="tabs">
          {['All', 'E', 'F'].map((t) => (
            <button key={t} className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>
              {t === 'All' ? `All ${STARTUPS.length}` : `Section ${t}`}
            </button>
          ))}
        </div>
      </div>
      <div className="scroll list">
        {list.map((s) => {
          const ev = mine[s.id];
          const by = ev && onSwitch && ev.evaluator && ev.evaluator !== evaluator ? ` · ${ev.evaluator.replace('Jury Member ', 'JM ')}` : '';
          return (
            <button key={s.id} className="item" onClick={() => onOpen(s)}>
              <span className="badge">{s.section}<br />G{s.group}</span>
              <span className="item-text"><strong>{s.name}</strong><span>{s.members}</span></span>
              <span className={`chip ${ev ? 'done' : ''}`}>{ev ? `${ev.total} pts${by}` : 'Pending'}</span>
            </button>
          );
        })}
        {list.length === 0 && <p className="empty">No startup matches that search.</p>}
      </div>
    </>
  );
}

function ScoreScreen({ judge, evaluator, startup, prev, locked, onBack, onSaved, onExpired }) {
  const [scores, setScores] = useState(prev ? prev.scores : EMPTY());
  const [comments, setComments] = useState(prev?.comments?.length ? prev.comments : CRITERIA.map(() => ''));
  const [booth, setBooth] = useState(prev?.booth || '');
  const [present, setPresent] = useState(prev?.membersPresent || String(startup.memberCount));
  const [strengths, setStrengths] = useState(prev?.strengths || '');
  const [improvements, setImprovements] = useState(prev?.improvements || '');
  const [advice, setAdvice] = useState(prev?.advice || '');
  const [rec, setRec] = useState(prev ? prev.recommendation : null);
  const [declared, setDeclared] = useState(false);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const total = scores.reduce((a, b) => a + b, 0);
  const setScore = (i, v) => { setErr(''); setScores((s) => s.map((x, k) => (k === i ? v : x))); };
  const setComment = (i, v) => setComments((c) => c.map((x, k) => (k === i ? v : x)));
  const otherTeacher = prev && judge.members && prev.evaluator && prev.evaluator !== evaluator;

  async function submit() {
    if (locked) return setErr('Scoring is locked by the admin.');
    if (total === 0) return setErr('Give marks for at least one criterion.');
    if (rec == null) return setErr('Pick an overall recommendation.');
    if (!declared) return setErr('Tick the jury declaration to submit.');
    setSaving(true);
    try {
      const { evaluation } = await api('/api/jury/evaluations', {
        method: 'POST',
        body: JSON.stringify({
          startupId: startup.id, evaluator, scores, comments, booth, membersPresent: present,
          strengths, improvements, advice, recommendation: rec, declared: true,
        }),
      });
      onSaved(evaluation);
    } catch (e) {
      if (e.status === 401) return onExpired();
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="sheet-head">
        <button className="icon-btn" aria-label="Back to startups" onClick={onBack}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <small>Section {startup.section} · Group {startup.group}</small>
          <strong>{startup.name}</strong>
        </div>
      </header>

      <div className="scroll sheet">
        {locked && <div className="locked-note">Scoring is locked. You can view but not change scores.</div>}
        {otherTeacher && <div className="locked-note">Already scored by {prev.evaluator}. Submitting will replace their score.</div>}
        <div className="card">
          <div className="meta">
            <label className="field">Booth / stall no.
              <input className="input" inputMode="numeric" placeholder="e.g. 12" value={booth} onChange={(e) => setBooth(e.target.value)} />
            </label>
            <label className="field">Members present
              <input className="input" inputMode="numeric" value={present} onChange={(e) => setPresent(e.target.value)} />
            </label>
          </div>
          <div className="field">Team: <span style={{ color: 'var(--ink)' }}>{startup.members}</span></div>
        </div>

        {CRITERIA.map((c, i) => (
          <div className="card" key={c.key}>
            <div className="crit-top">
              <div><strong>{i + 1}. {c.title}</strong><span>{c.hint}</span></div>
              <span className="score">{scores[i]}<small> / {c.max}</small></span>
            </div>
            <input type="range" min="0" max={c.max} step="1" value={scores[i]} disabled={locked}
              aria-label={`${c.title} score`} onChange={(e) => setScore(i, Number(e.target.value))} />
            <input className="comment" placeholder="Comment (optional)" value={comments[i] || ''} onChange={(e) => setComment(i, e.target.value)} />
          </div>
        ))}

        <div className="card">
          <h3>Jury remarks</h3>
          <label className="field strong">Key strengths<textarea className="textarea" rows={2} value={strengths} onChange={(e) => setStrengths(e.target.value)} /></label>
          <label className="field strong">Areas for improvement<textarea className="textarea" rows={2} value={improvements} onChange={(e) => setImprovements(e.target.value)} /></label>
          <label className="field strong">One piece of advice for the team<textarea className="textarea" rows={2} value={advice} onChange={(e) => setAdvice(e.target.value)} /></label>
        </div>

        <div className="card">
          <h3>Overall recommendation</h3>
          {RECOMMENDATIONS.map((r, i) => (
            <button key={r} type="button" className={`rec ${rec === i ? 'on' : ''}`} aria-pressed={rec === i} onClick={() => { setRec(i); setErr(''); }}>
              <span className="radio" />{r}
            </button>
          ))}
        </div>

        <button type="button" className={`decl ${declared ? 'on' : ''}`} aria-pressed={declared} onClick={() => { setDeclared(!declared); setErr(''); }}>
          <span className="box">✓</span>
          <span>I confirm that I have scored this venture fairly, independently and without any conflict of interest.</span>
        </button>
      </div>

      <div className="bottom">
        {err && <span className="err" role="alert">{err}</span>}
        <div className="bottom-row">
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span className="total">{total}<small> / 100</small></span>
            <span className="band">{band(total)}</span>
          </div>
          <button className="btn-brass" onClick={submit} disabled={locked || saving}>
            {saving ? 'Saving…' : prev ? 'Update score' : 'Submit score'}
          </button>
        </div>
      </div>
    </>
  );
}
