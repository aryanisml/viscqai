import React, { useState } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from 'recharts';
import { TopBar } from '../../components/layout/TopBar';
import { useScenarioStore } from '../../store';
import { Alert } from '../../types';
import { MOCK } from '../../services/mockData';
import { formatRelative, generateTrendData } from '../../utils';

// ── SCHEDULER MODAL ───────────────────────────────────────────
function SchedulerModal({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const crew = MOCK.crew;
  const [selCrew, setSelCrew] = useState<string[]>([crew[0].crew_id]);
  const [selDay, setSelDay]   = useState<number | null>(null);
  const [prio, setPrio]       = useState<'urgent'|'high'|'normal'>('urgent');
  const [timeSlot, setTimeSlot] = useState('08:00 – 10:00 (Morning)');
  const [port, setPort]       = useState('');
  const [note, setNote]       = useState('');
  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calYear,  setCalYear]  = useState(now.getFullYear());
  const MN = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  const daysInMonth = new Date(calYear, calMonth+1, 0).getDate();
  const firstDay    = new Date(calYear, calMonth, 1).getDay();
  const prioColors = { urgent: { bg:'#FCEBEB', col:'#A32D2D', border:'#F7C1C1' }, high: { bg:'#FFF3EB', col:'#854F0B', border:'#FFBD94' }, normal: { bg:'#EAF3DE', col:'#3B6D11', border:'#A8D885' } };
  const pc = prioColors[prio];

  const toggleCrew = (id: string) => setSelCrew(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 600 }}>
        <div className="modal-header"><h3 className="modal-title">Schedule oil replacement — {alert.vessel_name}</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          {/* Vessel banner */}
          <div style={{ background: '#FFF3EB', border: '1px solid #FFBD94', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 38, height: 38, background: '#E85D00', borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg viewBox="0 0 20 20" fill="none" stroke="#fff" strokeWidth="1.5" width={18} height={18}><path d="M3 14l5-9 3 5 2-3 4 7H3z"/></svg>
            </div>
            <div>
              <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#0A0A0A' }}>{alert.vessel_name}</div>
              <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{alert.vessel_id} · Replace within 7 days</div>
            </div>
          </div>

          {/* Priority */}
          <div className="modal-section-title">Priority</div>
          <div style={{ display: 'flex', gap: 7, marginBottom: 16 }}>
            {(['urgent','high','normal'] as const).map(p => {
              const c = prioColors[p]; const isA = prio===p;
              return <button key={p} onClick={() => setPrio(p)} style={{ padding: '5px 14px', borderRadius: 99, fontSize: 12, fontWeight: 600, cursor: 'pointer', border: `1px solid ${isA ? c.border : '#E8E8E8'}`, background: isA ? c.bg : '#fff', color: isA ? c.col : '#666' }}>{p.charAt(0).toUpperCase()+p.slice(1)}</button>;
            })}
          </div>

          {/* Calendar + slots */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
            <div>
              <div className="modal-section-title" style={{ marginTop: 0 }}>Select date</div>
              <div style={{ background: '#FAFAFA', border: '1px solid #E8E8E8', borderRadius: 10, padding: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <button onClick={() => { let m=calMonth-1; let y=calYear; if(m<0){m=11;y--;} setCalMonth(m);setCalYear(y); }} style={{ background:'transparent', border:'1px solid #E8E8E8', borderRadius:5, width:24, height:24, cursor:'pointer', fontSize:14, color:'#666' }}>‹</button>
                  <span style={{ fontFamily:"'Space Grotesk',sans-serif", fontSize:13, fontWeight:700 }}>{MN[calMonth]} {calYear}</span>
                  <button onClick={() => { let m=calMonth+1; let y=calYear; if(m>11){m=0;y++;} setCalMonth(m);setCalYear(y); }} style={{ background:'transparent', border:'1px solid #E8E8E8', borderRadius:5, width:24, height:24, cursor:'pointer', fontSize:14, color:'#666' }}>›</button>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:2, marginBottom:4 }}>
                  {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <div key={d} style={{ fontSize:10, color:'#CCC', textAlign:'center', fontWeight:700 }}>{d}</div>)}
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:2 }}>
                  {Array.from({length:firstDay}).map((_,i) => <div key={`e${i}`} />)}
                  {Array.from({length:daysInMonth}).map((_,i) => {
                    const d = i+1; const isSel = selDay===d; const isToday = d===now.getDate()&&calMonth===now.getMonth()&&calYear===now.getFullYear(); const isUrgent = d>=now.getDate()&&d<=now.getDate()+7&&calMonth===now.getMonth();
                    return <div key={d} onClick={() => setSelDay(d)} style={{ height:28, display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, borderRadius:6, cursor:'pointer', fontWeight: isSel||isToday?700:500, background: isSel?'#0A0A0A':isUrgent?'#FCEBEB':'transparent', color: isSel?'#fff':isToday?'#E85D00':'#666', border: isToday&&!isSel?'1px solid #E85D00':'none', transition:'all .1s' }}
                      onMouseEnter={e => { if(!isSel)(e.currentTarget as HTMLElement).style.background='#FFF3EB'; }}
                      onMouseLeave={e => { if(!isSel)(e.currentTarget as HTMLElement).style.background=isUrgent?'#FCEBEB':'transparent'; }}>
                      {d}
                    </div>;
                  })}
                </div>
              </div>
              <div style={{ marginTop:8, fontSize:12, color:'#888' }}>Selected: <strong style={{ color:'#E85D00' }}>{selDay ? `${MN[calMonth]} ${selDay}, ${calYear}` : 'Not selected'}</strong></div>
            </div>
            <div>
              <div className="modal-section-title" style={{ marginTop: 0 }}>Time slot</div>
              <select className="form-select" value={timeSlot} onChange={e => setTimeSlot(e.target.value)} style={{ marginBottom: 12 }}>
                {['06:00 – 08:00 (Early morning)','08:00 – 10:00 (Morning)','10:00 – 12:00 (Late morning)','13:00 – 15:00 (Afternoon)','15:00 – 17:00 (Late afternoon)','Night shift (20:00 – 06:00)'].map(o => <option key={o}>{o}</option>)}
              </select>
              <div className="modal-section-title">Port / location</div>
              <input className="form-input" placeholder="e.g. Singapore — Jurong Port" value={port} onChange={e => setPort(e.target.value)} style={{ marginBottom: 12 }} />
            </div>
          </div>

          {/* Crew */}
          <div className="modal-section-title">Assign to crew</div>
          <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:14 }}>
            {crew.map(c => {
              const isSel = selCrew.includes(c.crew_id);
              return <div key={c.crew_id} onClick={() => toggleCrew(c.crew_id)} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 13px', border:`1px solid ${isSel?'#E85D00':'#E8E8E8'}`, borderRadius:10, cursor:'pointer', background: isSel?'#FFF3EB':'#fff', transition:'all .12s' }}>
                <div style={{ width:32, height:32, borderRadius:'50%', background:'#E85D00', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'#fff', flexShrink:0, fontFamily:"'Space Grotesk',sans-serif" }}>{c.name.split(' ').map((n:string)=>n[0]).join('')}</div>
                <div style={{ flex:1 }}><div style={{ fontSize:13, fontWeight:600, color:'#0A0A0A' }}>{c.name}</div><div style={{ fontSize:11, color:'#AAA' }}>{c.role}</div></div>
                <span style={{ fontSize:11, fontWeight:600, color: c.available?'#1D9E75':'#E85D00' }}>{c.available?'Available':c.availability_note}</span>
              </div>;
            })}
          </div>

          {/* Notes */}
          <div className="modal-section-title">Notes / instructions</div>
          <textarea className="form-textarea" placeholder="e.g. Ensure OEM-grade 40W marine lubricant pre-ordered…" value={note} onChange={e => setNote(e.target.value)} style={{ marginBottom: 14 }} />

          {/* Summary */}
          <div className="modal-section-title">Booking summary</div>
          <div style={{ background:'#FAFAFA', border:'1px solid #E8E8E8', borderRadius:10, padding:14, fontSize:12, color:'#555', lineHeight:1.9, marginBottom:16 }}>
            <strong>Vessel:</strong> {alert.vessel_name} ({alert.vessel_id})<br/>
            <strong>Priority:</strong> {prio.charAt(0).toUpperCase()+prio.slice(1)}<br/>
            <strong>Date:</strong> {selDay ? `${MN[calMonth]} ${selDay}, ${calYear}` : 'Not selected'}<br/>
            <strong>Time slot:</strong> {timeSlot}<br/>
            <strong>Location:</strong> {port || 'Not specified'}<br/>
            <strong>Assigned to:</strong> {crew.filter(c => selCrew.includes(c.crew_id)).map(c => c.name).join(', ') || 'None assigned'}
          </div>

          <div style={{ display:'flex', gap:8 }}>
            <button className="btn btn-primary" onClick={() => { if(!selDay){window.alert('Please select a date.');return;} onClose(); window.alert(`Replacement scheduled for ${MN[calMonth]} ${selDay}, ${calYear}. Crew notified.`); }}>Confirm &amp; schedule</button>
            <button className="btn btn-outline" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── TREND MODAL ───────────────────────────────────────────────
function TrendModal({ alert, onClose, onSchedule }: { alert: Alert; onClose: () => void; onSchedule: () => void }) {
  const [view, setView] = useState<'table'|'chart'>('table');
  const trendData = generateTrendData(84.1, 14, 'up');

  const tableRows = [
    { date: 'Apr 14', visc: 84.1, temp: 78.2, tan: 2.1, fe: 28, status: 'watch' },
    { date: 'Apr 13', visc: 82.9, temp: 77.8, tan: 2.0, fe: 27, status: 'watch' },
    { date: 'Apr 12', visc: 81.7, temp: 78.0, tan: 1.9, fe: 26, status: 'healthy' },
    { date: 'Apr 11', visc: 80.5, temp: 77.5, tan: 1.8, fe: 25, status: 'healthy' },
    { date: 'Apr 10', visc: 79.3, temp: 77.1, tan: 1.7, fe: 24, status: 'healthy' },
    { date: 'Apr 9',  visc: 78.1, temp: 76.8, tan: 1.6, fe: 23, status: 'healthy' },
    { date: 'Apr 8',  visc: 76.9, temp: 76.5, tan: 1.5, fe: 22, status: 'healthy' },
  ];

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 600 }}>
        <div className="modal-header"><h3 className="modal-title">Degradation trend — {alert.vessel_name}</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className="info-box info-box-amber">Viscosity rising 1.2 cSt/day over 14 days. TAN approaching watch threshold. Estimated 21 days before replacement at current trajectory.</div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, marginBottom:14 }}>
            {[['Current viscosity','84 cSt','#E85D00'],['7-day rate','+1.2/day','#E85D00'],['Est. days left','21 days','#E85D00']].map(([l,v,c])=>(
              <div key={l} className="card" style={{ padding:12 }}><div style={{ fontSize:11, color:'#AAA', textTransform:'uppercase', letterSpacing:.5, marginBottom:4 }}>{l}</div><div style={{ fontFamily:"'Space Grotesk',sans-serif", fontSize:20, fontWeight:700, color: c }}>{v}</div></div>
            ))}
          </div>

          <div style={{ display:'flex', gap:6, marginBottom:14 }}>
            {['table','chart'].map(v => <button key={v} onClick={() => setView(v as any)} style={{ padding:'6px 14px', borderRadius:7, fontSize:12, fontWeight:600, border:'1px solid', cursor:'pointer', background: view===v?'#0A0A0A':'#fff', color: view===v?'#fff':'#666', borderColor: view===v?'#0A0A0A':'#D5D5D5' }}>{v.charAt(0).toUpperCase()+v.slice(1)} view</button>)}
          </div>

          {view === 'table' ? (
            <div className="table-wrap" style={{ marginBottom:14 }}>
              <table><thead><tr><th>Date</th><th>Viscosity</th><th>Temp °C</th><th>TAN</th><th>Fe ppm</th><th>Status</th></tr></thead>
                <tbody>{tableRows.map(r => <tr key={r.date}><td>{r.date}</td><td className={r.visc>=80?'val-warn':r.visc>=90?'val-bad':'val-ok'}>{r.visc}</td><td className="val-ok">{r.temp}</td><td className={r.tan>=1.8?'val-warn':r.tan>=3?'val-bad':'val-ok'}>{r.tan}</td><td className="val-ok">{r.fe}</td><td><span className={`badge badge-${r.status}`}>{r.status.charAt(0).toUpperCase()+r.status.slice(1)}</span></td></tr>)}</tbody>
              </table>
            </div>
          ) : (
            <div style={{ background:'#FAFAFA', border:'1px solid #E8E8E8', borderRadius:10, padding:14, marginBottom:14 }}>
              <div style={{ fontSize:12, fontWeight:700, color:'#555', marginBottom:10 }}>Viscosity (cSt) — 14-day trend with forecast</div>
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={trendData}>
                  <defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#E85D00" stopOpacity={0.15}/><stop offset="95%" stopColor="#E85D00" stopOpacity={0}/></linearGradient></defs>
                  <XAxis dataKey="date" tick={{ fontSize:10, fill:'#BBB' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize:10, fill:'#BBB' }} axisLine={false} tickLine={false} width={35} />
                  <Tooltip contentStyle={{ fontSize:12, borderRadius:8, border:'1px solid #E8E8E8' }} />
                  <ReferenceLine y={90} stroke="#E24B4A" strokeDasharray="4 3" label={{ value:'Replace', position:'right', fontSize:9, fill:'#E24B4A' }} />
                  <ReferenceLine y={80} stroke="#E85D00" strokeDasharray="4 3" label={{ value:'Watch', position:'right', fontSize:9, fill:'#E85D00' }} />
                  <Area type="monotone" dataKey="value" stroke="#E85D00" strokeWidth={2} fill="url(#tg)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div style={{ display:'flex', gap:8 }}>
            <button className="btn btn-primary" onClick={() => { onClose(); onSchedule(); }}>Schedule maintenance</button>
            <button className="btn btn-outline" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── FALSE ALARM MODAL ─────────────────────────────────────────
function FalseAlarmModal({ alert, onClose }: { alert: Alert; onClose: () => void }) {
  const [view, setView] = useState<'table'|'chart'>('table');
  const spikeData = [
    { time:'12:10', viscosity: 83.2, temperature: 77.9, tan: 1.9, normal: true },
    { time:'13:10', viscosity: 96.0, temperature: 77.8, tan: 1.9, suppressed: true },
    { time:'14:10', viscosity: 94.1, temperature: 77.9, tan: 2.0, suppressed: true },
    { time:'15:10', viscosity: 84.0, temperature: 78.0, tan: 2.0, normal: true },
    { time:'16:10', viscosity: 83.8, temperature: 78.1, tan: 2.0, normal: true },
  ];

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 600 }}>
        <div className="modal-header"><h3 className="modal-title">False alarm detail — {alert.vessel_name}</h3><button className="modal-close" onClick={onClose}>✕</button></div>
        <div className="modal-body">
          <div className="info-box info-box-green">Viscosity spiked to 96 cSt on Apr 11. Anomaly model cross-checked all parameters — temperature and TAN both stable. Classified as sensor glitch. Alert suppressed. No action taken.</div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, marginBottom:14 }}>
            {[['Spike value','96 cSt','#E24B4A'],['Confidence','89%','#1D9E75'],['Duration','2 readings','#555']].map(([l,v,c])=>(
              <div key={l} className="card" style={{ padding:12 }}><div style={{ fontSize:11, color:'#AAA', textTransform:'uppercase', letterSpacing:.5, marginBottom:4 }}>{l}</div><div style={{ fontFamily:"'Space Grotesk',sans-serif", fontSize:20, fontWeight:700, color: c }}>{v}</div></div>
            ))}
          </div>

          <div style={{ display:'flex', gap:6, marginBottom:14 }}>
            {['table','chart'].map(v => <button key={v} onClick={() => setView(v as any)} style={{ padding:'6px 14px', borderRadius:7, fontSize:12, fontWeight:600, border:'1px solid', cursor:'pointer', background: view===v?'#0A0A0A':'#fff', color: view===v?'#fff':'#666', borderColor: view===v?'#0A0A0A':'#D5D5D5' }}>{v.charAt(0).toUpperCase()+v.slice(1)} view</button>)}
          </div>

          {view === 'table' ? (
            <>
              <div className="table-wrap" style={{ marginBottom:12 }}>
                <table><thead><tr><th>Timestamp</th><th>Viscosity</th><th>Temp °C</th><th>TAN</th><th>Anomaly score</th><th>Decision</th></tr></thead>
                  <tbody>{spikeData.map(r => <tr key={r.time}><td>Apr 11 {r.time}</td><td className={(r as any).suppressed?'val-bad':'val-ok'}>{r.viscosity}</td><td className="val-ok">{r.temperature}</td><td className="val-ok">{r.tan}</td><td style={{ fontWeight:700, color:(r as any).suppressed?'#E85D00':'#888' }}>{(r as any).suppressed?'0.81':'0.12'}</td><td><span className={(r as any).suppressed?'badge badge-blue':'badge badge-healthy'}>{(r as any).suppressed?'Suppressed':'Normal'}</span></td></tr>)}</tbody>
                </table>
              </div>
              <div className="info-box info-box-blue"><strong>Why suppressed:</strong> Viscosity spiked while temperature, TAN, and Fe particles all held steady. Genuine degradation creates correlated multi-parameter signals. A single-parameter spike is a characteristic sensor fault signature.</div>
            </>
          ) : (
            <div style={{ background:'#FAFAFA', border:'1px solid #E8E8E8', borderRadius:10, padding:14, marginBottom:14 }}>
              <div style={{ fontSize:12, fontWeight:700, color:'#555', marginBottom:10 }}>Viscosity spike — Apr 11 hourly readings</div>
              <ResponsiveContainer width="100%" height={160}>
                <LineChart data={spikeData}>
                  <XAxis dataKey="time" tick={{ fontSize:10, fill:'#BBB' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize:10, fill:'#BBB' }} axisLine={false} tickLine={false} width={35} domain={[60,105]} />
                  <Tooltip contentStyle={{ fontSize:12, borderRadius:8, border:'1px solid #E8E8E8' }} />
                  <ReferenceLine y={90} stroke="#E24B4A" strokeDasharray="4 3" label={{ value:'90 cSt threshold', position:'right', fontSize:9, fill:'#E24B4A' }} />
                  <Line type="monotone" dataKey="viscosity" stroke="#E85D00" strokeWidth={2} dot={{ r:4, fill:'#E85D00' }} name="Viscosity" />
                  <Line type="monotone" dataKey="temperature" stroke="#378ADD" strokeWidth={1.5} strokeDasharray="5 3" dot={false} name="Temperature" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <div style={{ display:'flex', gap:8 }}>
            <button className="btn btn-outline" onClick={onClose}>Close</button>
            <button className="btn btn-outline" onClick={() => { window.alert('Flagged for engineering review.'); onClose(); }}>Flag for review</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── ALERTS PAGE ───────────────────────────────────────────────
export default function Alerts() {
  const { dashboardStats } = useScenarioStore();
  const [schedAlert, setSchedAlert] = useState<Alert | null>(null);
  const [trendAlert, setTrendAlert] = useState<Alert | null>(null);
  const [faAlert,    setFaAlert]    = useState<Alert | null>(null);

  const alerts: Alert[] = [
    { alert_id:'a1', vessel_id:'VSL-001', vessel_name:'MV Horizon Star', severity:'urgent', status:'active', title:'Urgent — oil replacement required · MV Horizon Star (VSL-001)', description:'Viscosity (98 cSt), TAN (3.8), and iron particle count (62 ppm) have all breached critical thresholds. Model predicts oil failure within 7 days with 94% confidence.', triggered_by:['viscosity_cst','tan','fe_ppm'], confidence:0.94, raised_at: new Date(Date.now()-2*3600000).toISOString(), shap_values:[] },
    { alert_id:'a2', vessel_id:'VSL-002', vessel_name:'MV Pacific Endurance', severity:'watch', status:'active', title:'Watch — gradual degradation detected · MV Pacific Endurance (VSL-002)', description:'Viscosity trending upward at 1.2 cSt/day over 14 days. TAN approaching watch threshold. No immediate action required but monitor closely.', triggered_by:['viscosity_cst','tan'], confidence:0.71, raised_at: new Date(Date.now()-18*3600000).toISOString(), shap_values:[] },
    { alert_id:'a3', vessel_id:'VSL-002', vessel_name:'MV Pacific Endurance', severity:'suppressed', status:'suppressed', title:'False alarm suppressed — MV Pacific Endurance (VSL-002) · 3 days ago', description:'Viscosity spiked to 96 cSt but cross-parameter check showed temperature and TAN stable. Auto-suppressed.', triggered_by:['viscosity_cst'], confidence:0.89, raised_at: new Date(Date.now()-3*86400000).toISOString(), anomaly_confidence:0.89, shap_values:[] },
  ];

  const borderColors = { urgent:'#E24B4A', watch:'#E85D00', suppressed:'#1D9E75' };
  const dotColors    = { urgent:'#E24B4A', watch:'#E85D00', suppressed:'#1D9E75' };

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      <TopBar title="Alerts & recommendations" badge={`${dashboardStats.active_alerts} active alerts`} badgeVariant={dashboardStats.active_alerts > 0 ? 'red' : 'green'} />
      <div style={{ flex:1, padding:24, overflowY:'auto' }}>
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {alerts.map(a => (
            <div key={a.alert_id} style={{ background:'#fff', border:'1px solid #E8E8E8', borderLeft:`4px solid ${borderColors[a.severity]}`, borderRadius:10, padding:'14px 16px', display:'flex', alignItems:'flex-start', gap:12, boxShadow:'0 1px 3px rgba(0,0,0,.06)', opacity: a.severity==='suppressed'?0.85:1 }}>
              <div style={{ width:8, height:8, borderRadius:'50%', background:dotColors[a.severity], flexShrink:0, marginTop:5 }} />
              <div style={{ flex:1 }}>
                <div style={{ fontFamily:"'Space Grotesk',sans-serif", fontSize:13, fontWeight:700, color:'#0A0A0A', marginBottom:3, letterSpacing:-.2 }}>{a.title}</div>
                <div style={{ fontSize:12, color:'#666', lineHeight:1.5 }}>{a.description}</div>
                <div style={{ fontSize:11, color:'#BBB', marginTop:5, fontWeight:500 }}>{formatRelative(a.raised_at)} · Confidence: {Math.round(a.confidence*100)}%</div>
              </div>
              {a.severity === 'urgent'     && <button className="btn btn-primary btn-sm" onClick={() => setSchedAlert(a)}>Schedule replacement</button>}
              {a.severity === 'watch'      && <button className="btn btn-ghost btn-sm"   onClick={() => setTrendAlert(a)}>View trend</button>}
              {a.severity === 'suppressed' && <button className="btn btn-ghost btn-sm"   onClick={() => setFaAlert(a)}>Details</button>}
            </div>
          ))}
        </div>
      </div>

      {schedAlert && <SchedulerModal alert={schedAlert} onClose={() => setSchedAlert(null)} />}
      {trendAlert  && <TrendModal alert={trendAlert} onClose={() => setTrendAlert(null)} onSchedule={() => { setTrendAlert(null); setSchedAlert(trendAlert); }} />}
      {faAlert     && <FalseAlarmModal alert={faAlert} onClose={() => setFaAlert(null)} />}
    </div>
  );
}
