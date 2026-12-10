'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Trash2, Calculator, ShieldCheck } from 'lucide-react';

type Contributor = { id: number; name: string; role: string; share: number };
type SplitSet = { track: string; effectiveDate: string; status: 'Draft' | 'Validated'; contributors: Contributor[] };

const initial: SplitSet[] = [
  { track: 'Midnight in Lagos', effectiveDate: '2026-01-01', status: 'Validated', contributors: [
    { id: 1, name: 'Nia Sol', role: 'Primary artist', share: 50 },
    { id: 2, name: 'Dami Keys', role: 'Producer', share: 30 },
    { id: 3, name: 'Tola James', role: 'Songwriter', share: 20 },
  ]},
  { track: 'Golden Hour', effectiveDate: '2026-03-15', status: 'Validated', contributors: [
    { id: 4, name: 'The Coastline', role: 'Artist', share: 60 },
    { id: 5, name: 'Coastline Records', role: 'Label', share: 40 },
  ]},
  { track: 'Open Roads', effectiveDate: '2026-06-01', status: 'Draft', contributors: [
    { id: 6, name: 'K.O. Miles', role: 'Artist', share: 70 },
    { id: 7, name: 'Northstar Publishing', role: 'Publisher', share: 20 },
  ]},
];
const currency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);

export default function RightsSplits({ isDemo = false }: { isDemo?: boolean }) {
  const [sets, setSets] = useState<SplitSet[]>(initial);
  const [selected, setSelected] = useState(initial[0].track);
  const [storageReady, setStorageReady] = useState(false);
  useEffect(() => {
    if (isDemo) { setStorageReady(true); return; }
    try {
      const saved = localStorage.getItem('reidar-rights-splits');
      if (saved) setSets(JSON.parse(saved) as SplitSet[]);
      const savedTrack = localStorage.getItem('reidar-selected-track');
      if (savedTrack) setSelected(savedTrack);
    } catch { /* use the initial rights schedule */ }
    setStorageReady(true);
  }, [isDemo]);
  useEffect(() => { if (storageReady && !isDemo) { localStorage.setItem('reidar-rights-splits', JSON.stringify(sets)); localStorage.setItem('reidar-selected-track', selected); } }, [sets, selected, storageReady, isDemo]);
  const [royalty, setRoyalty] = useState('10000');
  const [notice, setNotice] = useState('');
  const active = sets.find(s => s.track === selected) ?? sets[0];
  const total = active.contributors.reduce((sum, c) => sum + (Number(c.share) || 0), 0);
  const valid = active.contributors.length > 0 && active.contributors.every(c => c.name.trim() && Number.isFinite(c.share) && c.share >= 0) && Math.abs(total - 100) < 0.000001;
  const royaltyAmount = Math.max(0, Number(royalty) || 0);
  const allocations = useMemo(() => {
    const cents = Math.round(royaltyAmount * 100);
    let used = 0;
    return active.contributors.map((c, i) => {
      const amount = i === active.contributors.length - 1 ? cents - used : Math.round(cents * c.share / 100);
      used += amount;
      return { ...c, amount: amount / 100 };
    });
  }, [active.contributors, royaltyAmount]);

  function updateContributor(id: number, field: 'name' | 'role' | 'share', value: string) {
    if (isDemo) return;
    setSets(prev => prev.map(s => s.track !== selected ? s : ({ ...s, status: 'Draft', contributors: s.contributors.map(c => c.id !== id ? c : ({ ...c, [field]: field === 'share' ? Number(value) : value })) })));
  }
  function addContributor() {
    if (isDemo) return;
    setSets(prev => prev.map(s => s.track !== selected ? s : ({ ...s, status: 'Draft', contributors: [...s.contributors, { id: Date.now(), name: '', role: 'Contributor', share: 0 }] })));
  }
  function removeContributor(id: number) {
    if (isDemo) return;
    setSets(prev => prev.map(s => s.track !== selected ? s : ({ ...s, status: 'Draft', contributors: s.contributors.filter(c => c.id !== id) })));
  }
  function saveSplit() {
    if (isDemo) return;
    if (!valid) { setNotice('Cannot validate: contributor shares must total exactly 100%, and each contributor needs a name.'); return; }
    setSets(prev => prev.map(s => s.track !== selected ? s : ({ ...s, status: 'Validated' })));
    try { const existing = JSON.parse(localStorage.getItem('reidar-audit-trail') || '[]'); localStorage.setItem('reidar-audit-trail', JSON.stringify([{ id: `AUD-${Date.now()}`, action: 'Rights split validated', detail: `${selected} · ${active.contributors.length} contributors · 100% allocated · effective ${active.effectiveDate}`, actor: 'Alex Smith', time: new Date().toLocaleString() }, ...existing])); } catch { /* split validation remains available in the current session */ }
    setNotice('Split validated successfully. The action has been added to the workspace activity trail.');
  }
  function createSplit() {
    if (isDemo) return;
    const name = `New track ${sets.length + 1}`;
    setSets(prev => [...prev, { track: name, effectiveDate: new Date().toISOString().slice(0, 10), status: 'Draft', contributors: [{ id: Date.now(), name: '', role: 'Artist', share: 100 }] }]);
    setSelected(name); setNotice('New draft created. Add contributors and validate the 100% allocation.');
  }

  return <div className="split-stack">
    <div className="panel">
      <div className="row split-header"><div><div className="panel-title">Rights ownership & revenue splits</div><div className="panel-note">Define who earns what for each recording. Shares must reconcile to 100%.</div></div>{!isDemo?<button className="btn primary" onClick={createSplit}><Plus size={14} style={{display:'inline',verticalAlign:'middle'}}/> Create split</button>:<span className="pill warn">Sample · Read only</span>}</div>
      <div className="split-toolbar"><div><label className="metric-label" htmlFor="split-track">TRACK / RECORDING</label><select id="split-track" className="input" disabled={isDemo} value={selected} onChange={e=>{setSelected(e.target.value);setNotice('')}}>{sets.map(s=><option key={s.track} value={s.track}>{s.track}</option>)}</select></div><div><label className="metric-label" htmlFor="split-date">EFFECTIVE FROM</label><input id="split-date" className="input" type="date" disabled={isDemo} value={active.effectiveDate} onChange={e=>setSets(prev=>prev.map(s=>s.track!==selected?s:{...s,effectiveDate:e.target.value,status:'Draft'}))}/></div><div className="split-total"><span className="metric-label">ALLOCATED</span><strong className={valid?'good':'bad'}>{total.toFixed(2)}%</strong><span className="panel-note">{valid?'Balanced':'Must equal 100%'}</span></div></div>
      <div className="table-wrap"><table><thead><tr><th>CONTRIBUTOR / RIGHTS HOLDER</th><th>ROLE</th><th>SHARE (%)</th><th>ESTIMATED ALLOCATION</th><th></th></tr></thead><tbody>{allocations.map(c=><tr key={c.id}><td><input className="input split-cell" disabled={isDemo} aria-label="Contributor name" value={c.name} placeholder="Contributor name" onChange={e=>updateContributor(c.id,'name',e.target.value)}/></td><td><select className="input split-cell" disabled={isDemo} aria-label="Contributor role" value={c.role} onChange={e=>updateContributor(c.id,'role',e.target.value)}>{['Artist','Primary artist','Featured artist','Producer','Songwriter','Composer','Publisher','Label','Contributor','Rights holder'].map(role=><option key={role}>{role}</option>)}</select></td><td><input className="input split-percent" disabled={isDemo} aria-label="Share percentage" type="number" min="0" max="100" step="0.01" value={c.share} onChange={e=>updateContributor(c.id,'share',e.target.value)}/></td><td>{currency(c.amount)}</td><td>{!isDemo?<button className="icon-btn" aria-label={`Remove ${c.name || 'contributor'}`} onClick={()=>removeContributor(c.id)}><Trash2 size={14}/></button>:null}</td></tr>)}</tbody></table></div>
      <div className="row split-footer">{!isDemo?<button className="btn" onClick={addContributor}><Plus size={13} style={{display:'inline',verticalAlign:'middle'}}/> Add contributor</button>:<span className="panel-note">Sample ownership schedule · edits disabled</span>}<div className="row split-actions"><span className={active.status==='Validated'?'pill':'pill warn'}>{active.status==='Validated'?'Validated':'Draft · Review required'}</span>{!isDemo?<button className="btn primary" onClick={saveSplit} disabled={!valid}><Save size={13} style={{display:'inline',verticalAlign:'middle'}}/> Validate split</button>:<span className="pill">Sample schedule</span>}</div></div>
      {notice?<p className="split-notice" role="status">{notice}</p>:null}
      <div className="split-guard"><ShieldCheck size={15}/><span>Split changes are financially consequential. AI may flag inconsistencies, but only an authorized rights manager can approve a split. Effective dates and versions must be retained for auditability.</span></div>
    </div>
    <div className="panel">
      <div className="row split-header"><div><div className="panel-title">Royalty allocation preview</div><div className="panel-note">Preview how a validated royalty amount is divided across contributors.</div></div><Calculator size={17} color="#39d6bd"/></div>
      <div className="split-calc"><div><label className="metric-label" htmlFor="royalty-amount">ROYALTY AMOUNT (USD)</label><input id="royalty-amount" className="input" type="number" min="0" step="0.01" disabled={isDemo} value={royalty} onChange={e=>setRoyalty(e.target.value)}/></div><div className="calc-result"><span className="metric-label">TOTAL TO ALLOCATE</span><strong>{currency(royaltyAmount)}</strong></div></div>
      {!valid?<p className="panel-note" style={{color:'#f0c17b'}}>Allocation preview is provisional until the split totals exactly 100%.</p>:null}
      <div className="allocation-list">{allocations.map(c=><div className="allocation-row" key={c.id}><div className="allocation-name"><b>{c.name || 'Unnamed contributor'}</b><span>{c.role}</span></div><div className="allocation-bar"><i style={{width:`${Math.max(0,Math.min(100,c.share))}%`}}/></div><b>{c.share.toFixed(2)}%</b><strong>{currency(c.amount)}</strong></div>)}</div>
      <p className="panel-note">Rounding is handled in cents; any residual cent is assigned to the final contributor so the allocation total matches the source royalty amount.</p>
    </div>
  </div>;
}
