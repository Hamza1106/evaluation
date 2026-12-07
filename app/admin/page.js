'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CRITERIA, JUDGE_CODES, RECOMMENDATIONS, STARTUPS, TOTAL_PAIRS, judgeName } from '@/lib/data';
import { computeResults, f1 } from '@/lib/results';

async function api(path, options) {
  const res = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json' }, cache: 'no-store' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return body;
}

export default function AdminPage() {
  const [state, setState] = useState('loading'); // loading | gate | ok
  const [data, setData] = useState({ evaluations: [], locked: false });
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const d = await api('/api/admin/data');
      setData(d);
      setErr('');
      setState('ok');
    } catch (e) {
      if (e.status === 401) setState('gate');
      else { setErr(e.message); setState((s) => (s === 'loading' ? 'ok' : s)); }
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (state !== 'ok') return;
    const t = setInterval(load, 5000); // live refresh
    return () => clearInterval(t);
  }, [state, load]);

  if (state === 'loading') return <div className="gate" aria-busy="true" />;
  if (state === 'gate') return <Gate onOk={load} />;
  return <Dashboard data={data} err={err} reload={load} onLogout={() => setState('gate')} />;
}

function Gate({ onOk }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="gate">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: pw }) });
            onOk();
          } catch (x) {
            setErr(x.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <img src="/logo.jpg" alt="Venture Bazaar logo" width="72" height="72" className="logo" />
        <h1>Admin sign in</h1>
        <label className="field strong">Password
          <input className="input" type="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} autoFocus />
        </label>
        {err && <span className="err">{err}</span>}
        <button className="btn-green" type="submit" disabled={busy}>{busy ? 'Checking…' : 'Open dashboard'}</button>
      </form>
    </div>
  );
}

function Dashboard({ data, err, reload, onLogout }) {
  const { evaluations, locked } = data;
  const [tab, setTab] = useState('All');
  const [sel, setSel] = useState(null);
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const results = useMemo(() => computeResults(evaluations), [evaluations]);
  const scored = results.filter((r) => r.n > 0);
  const fieldAvg = scored.length ? scored.reduce((a, r) => a + r.avg, 0) / scored.length : 0;
  const winners = scored.slice(0, 2);
  const rows = results.filter((r) => tab === 'All' || r.section === tab);
  const d = results.find((r) => r.id === sel) || results[0];

  const critAll = CRITERIA.map((c, k) => {
    const pct = scored.length ? Math.round((scored.reduce((a, r) => a + r.avgByCriterion[k], 0) / scored.length / c.max) * 100) : 0;
    return { ...c, pct };
  }).sort((a, b) => b.pct - a.pct);

  const secAvg = (sec) => {
    const l = scored.filter((r) => r.section === sec);
    return l.length ? f1(l.reduce((a, r) => a + r.avg, 0) / l.length) : '–';
  };

  async function toggleLock() {
    setBusy(true);
    try {
      await api('/api/admin/lock', { method: 'POST', body: JSON.stringify({ locked: !locked }) });
      setToast(!locked ? 'Scoring locked. Judges can no longer submit or edit.' : 'Scoring reopened.');
      reload();
    } catch (e) {
      setToast(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => {});
    onLogout();
  }

  async function exportExcel() {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const addSheet = (name, records) => {
      const ws = wb.addWorksheet(name);
      const keys = records.length ? Object.keys(records[0]) : ['No data'];
      ws.columns = keys.map((k) => ({ header: k, key: k, width: Math.min(45, Math.max(10, k.length + 4)) }));
      ws.addRows(records);
      ws.getRow(1).font = { bold: true };
      ws.views = [{ state: 'frozen', ySplit: 1 }];
    };
    addSheet('Ranking', results.map((r) => ({
      Rank: r.n ? r.rank : '', Startup: r.name, Section: r.section, Group: r.group, Members: r.members,
      'Judges scored': r.n, 'Average /100': r.n ? Number(f1(r.avg)) : '',
      ...Object.fromEntries(CRITERIA.map((c, k) => [`${c.short} (/${c.max})`, r.n ? Number(f1(r.avgByCriterion[k])) : ''])),
    })));
    addSheet('All evaluations', evaluations.map((e) => {
      const s = STARTUPS.find((x) => x.id === e.startupId);
      return {
        'Jury code': e.judgeCode, 'Scored by': e.evaluator || judgeName(e.judgeCode), Startup: s?.name, Section: s?.section, Group: s?.group,
        ...Object.fromEntries(CRITERIA.map((c, k) => [`${c.short} (/${c.max})`, e.scores[k]])),
        Total: e.total, Recommendation: RECOMMENDATIONS[e.recommendation],
        'Key strengths': e.strengths, 'Areas for improvement': e.improvements, Advice: e.advice,
        'Criterion comments': CRITERIA.map((c, k) => (e.comments[k] ? `${c.short}: ${e.comments[k]}` : '')).filter(Boolean).join(' | '),
        Booth: e.booth, 'Members present': e.membersPresent, 'Last updated': new Date(e.updatedAt).toLocaleString(),
      };
    }));
    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'venture-bazaar-2026-results.xlsx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  return (
    <div>
      <header className="admin-head">
        <div className="wrap">
          <img src="/logo.jpg" alt="Venture Bazaar logo" width="64" height="64" className="logo" />
          <div className="admin-title">
            <h1>Venture Bazaar 2026 results</h1>
            <span>Sukkur IBA University · Technology Entrepreneurship · 08 December 2026</span>
          </div>
          <div className="actions">
            <span className={`pill ${locked ? 'locked' : ''}`}>{locked ? 'Scoring locked' : 'Scoring open'}</span>
            <button className="btn-outline" onClick={toggleLock} disabled={busy}>{locked ? 'Reopen scoring' : 'Lock scoring'}</button>
            <button className="btn-sm" style={{ border: 0, background: 'var(--brass)', color: 'var(--green)' }} onClick={exportExcel}>Export to Excel</button>
            <button className="btn-outline" onClick={logout}>Sign out</button>
          </div>
        </div>
        {(toast || err) && <div className="wrap toast">{err || toast}</div>}
      </header>

      <main className="wrap admin-main">
        <p className="note">Updates live every 5 seconds.</p>

        <section className="kpis">
          <div className="kpi"><span>Evaluations submitted</span><strong>{evaluations.length}<small> / {TOTAL_PAIRS}</small></strong><em>{Math.round((evaluations.length / TOTAL_PAIRS) * 100)}% of all jury code and startup pairs</em></div>
          <div className="kpi"><span>Jury codes reporting</span><strong>{new Set(evaluations.map((e) => e.judgeCode)).size}<small> / {JUDGE_CODES.length}</small></strong><em>Codes {JUDGE_CODES[0]} to {JUDGE_CODES[JUDGE_CODES.length - 1]}</em></div>
          <div className="kpi"><span>Top average</span><strong>{scored[0] ? f1(scored[0].avg) : '–'}<small> / 100</small></strong><em>{scored[0]?.name || 'No scores yet'}</em></div>
          <div className="kpi"><span>Field average</span><strong>{scored.length ? f1(fieldAvg) : '–'}<small> / 100</small></strong><em>Across {scored.length} scored startups</em></div>
        </section>

        {winners.length > 0 ? (
          <section className="winners">
            {winners.map((w, i) => (
              <div key={w.id} className={`winner ${i === 0 ? 'first' : ''}`}>
                <span className="medal">{i + 1}</span>
                <div className="winner-text">
                  <small>{i === 0 ? 'Winner' : 'Runner up'} · Section {w.section}, Group {w.group}</small>
                  <strong>{w.name}</strong>
                  <span>{w.members}</span>
                </div>
                <div className="winner-score"><strong>{f1(w.avg)}</strong><span>avg of {w.n} {w.n === 1 ? 'code' : 'codes'}</span></div>
              </div>
            ))}
          </section>
        ) : (
          <section className="panel pad"><h2>No scores yet</h2><span className="note">Winners appear here as soon as the jury starts submitting.</span></section>
        )}

        <section className="split">
          <div className="panel wide">
            <div className="panel-head">
              <h2>Leaderboard</h2>
              <div className="tabs">
                {['All', 'E', 'F'].map((t) => (
                  <button key={t} className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)}>{t === 'All' ? 'All' : `Section ${t}`}</button>
                ))}
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th className="num">Rank</th><th>Startup</th><th>Sec · Grp</th><th className="num">Scored by</th><th className="num">Average</th><th style={{ width: '30%' }}>Score</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className={r.id === d.id ? 'sel' : r.rank <= 2 && r.n ? 'top' : ''}>
                      <td className="num" style={{ fontWeight: 700 }}>{r.n ? r.rank : '–'}</td>
                      <td><button className="linkish" onClick={() => setSel(r.id)}>{r.name}</button></td>
                      <td>{r.section} · G{r.group}</td>
                      <td className="num">{r.n} / {JUDGE_CODES.length}</td>
                      <td className="num display" style={{ fontWeight: 700, fontSize: 16 }}>{r.n ? f1(r.avg) : '–'}</td>
                      <td><div className="bar"><div className={r.rank <= 2 && r.n ? 'gold' : ''} style={{ width: `${r.avg}%` }} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="foot">Ranked by average of submitted jury scores. Ties go to the higher Executed part average, then Innovation.</p>
          </div>

          <aside className="panel side">
            <div className="detail-head" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <small>Rank {d.n ? d.rank : '–'} · Section {d.section}, Group {d.group}</small>
              <h2>{d.name}</h2>
              <span>{d.members}</span>
            </div>
            <div className="block">
              <span className="block-title">Average by criterion</span>
              {CRITERIA.map((c, k) => (
                <div className="crit-row" key={c.key}>
                  <span>{c.short}</span>
                  <span className="num" style={{ fontWeight: 600 }}>{d.n ? f1(d.avgByCriterion[k]) : '–'} / {c.max}</span>
                  <div className="bar thin"><div style={{ width: `${(d.avgByCriterion[k] / c.max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
            <div className="block">
              <span className="block-title">Scores by jury code</span>
              <div className="judge-grid five">
                {JUDGE_CODES.map((j) => {
                  const e = d.ev.find((x) => x.judgeCode === j);
                  return <div key={j} className={`judge-cell ${e ? 'on' : ''}`}><span>{j}</span><strong>{e ? e.total : '–'}</strong></div>;
                })}
              </div>
            </div>
            <div className="block" style={{ gap: 0 }}>
              <span className="block-title" style={{ marginBottom: 8 }}>Recommendations</span>
              {RECOMMENDATIONS.map((r, k) => (
                <div className="rec-row" key={r}><span>{r}</span><strong>{d.ev.filter((e) => e.recommendation === k).length}</strong></div>
              ))}
            </div>
            <div className="block">
              <span className="block-title">Jury remarks</span>
              {d.ev.length === 0 && <span className="note">No evaluations yet.</span>}
              {d.ev.map((e) => (
                <div className="remark" key={e.judgeCode}>
                  <small>{e.evaluator || judgeName(e.judgeCode)} · code {e.judgeCode} · {e.total}/100</small>
                  {e.strengths && <span><strong>Strength:</strong> {e.strengths}</span>}
                  {e.improvements && <span><strong>Improve:</strong> {e.improvements}</span>}
                  {e.advice && <span><strong>Advice:</strong> {e.advice}</span>}
                  {!e.strengths && !e.improvements && !e.advice && <span className="note">No written remarks.</span>}
                </div>
              ))}
            </div>
          </aside>
        </section>

        <section className="split stretch">
          <div className="panel wide pad">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'baseline', justifyContent: 'space-between' }}>
              <h2>Jury progress</h2>
              <span className="note">Filled = scored. Section E 1 to 13, then Section F 1 to 14.</span>
            </div>
            <div className="table-wrap">
              <div className="progress-grid">
                {JUDGE_CODES.map((j) => {
                  const done = new Set(evaluations.filter((e) => e.judgeCode === j).map((e) => e.startupId));
                  return (
                    <div className="pg-row" key={j}>
                      <span className="pg-name">{judgeName(j)} <span>({j})</span></span>
                      <div className="pg-cells">
                        {STARTUPS.map((s) => (
                          <div key={s.id} title={`${s.name}: ${done.has(s.id) ? 'scored' : 'pending'}`} className={`pg-cell ${done.has(s.id) ? 'on' : ''} ${s.section === 'F' && s.group === 1 ? 'gap' : ''}`} />
                        ))}
                      </div>
                      <span className="num" style={{ width: 56, flex: 'none', fontWeight: 700 }}>{done.size}/{STARTUPS.length}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="panel side">
            <h2>Where startups scored best</h2>
            <span className="note">Average across scored startups, as % of each criterion&apos;s max</span>
            {critAll.map((c, i) => (
              <div className="crit-row" key={c.key}>
                <span>{c.short}</span>
                <span className="num" style={{ fontWeight: 700 }}>{scored.length ? `${c.pct}%` : '–'}</span>
                <div className="bar thin"><div className={i === 0 && scored.length ? 'gold' : ''} style={{ width: `${c.pct}%` }} /></div>
              </div>
            ))}
            <div className="secs">
              <div className="sec"><span>Section E average</span><strong>{secAvg('E')}</strong></div>
              <div className="sec"><span>Section F average</span><strong>{secAvg('F')}</strong></div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
