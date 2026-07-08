import React, { useState } from 'react';
import { TopBar } from '../../components/layout/TopBar';
import { MOCK } from '../../services/mockData';

const MN_S = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MN_F = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function StatCard({ label, value, sub, col }: { label:string; value:string|number; sub?:string; col?:string }) {
  return (
    <div className="card" style={{ flex:'1 1 120px', padding:13 }}>
      <div style={{ fontSize:11, color:'#AAA', textTransform:'uppercase', letterSpacing:.5, fontWeight:700, marginBottom:5 }}>{label}</div>
      <div style={{ fontFamily:"'Space Grotesk',sans-serif", fontSize:20, fontWeight:700, color: col||'#0A0A0A' }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'#888', marginTop:2 }}>{sub}</div>}
    </div>
  );
}

export default function Historical() {
  const [tab, setTab]         = useState<'day'|'month'|'year'>('day');
  const [selDay, setSelDay]   = useState<{d:number,m:number,y:number}|null>(null);
  const [selMon, setSelMon]   = useState<{m:number,y:number}|null>(null);
  const [selYear, setSelYear] = useState<number|null>(null);
  const [calM, setCalM]       = useState(3); const [calY, setCalY] = useState(2026);
  const [mCalY, setMCalY]     = useState(2026);
  const [vFilter, setVFilter] = useState<string[]>(['VSL-001','VSL-002','VSL-003']);

  const vessels = ['VSL-001','VSL-002','VSL-003'];
  const now = new Date();
  const daysWithData = new Set([1,2,3,4,5,6,7,8,9,10,11,12,13,14]);
  const monthsWithData = new Set([0,1,2,3]);
  const yearsWithData = new Set([2024,2025,2026]);

  const toggleV = (v:string) => setVFilter(prev => prev.includes(v)?prev.filter(x=>x!==v):[...prev,v]);

  const stats = MOCK.historicalStats;

  const VesselCheckboxes = () => (
    <div style={{ flex:'0 0 200px', minWidth:180 }}>
      <div style={{ fontSize:11, fontWeight:700, color:'#AAA', textTransform:'uppercase', letterSpacing:.7, marginBottom:12 }}>Filter by vessel</div>
      <div style={{ display:'flex', flexDirection:'column', gap:9 }}>
        {['VSL-001 · MV Horizon Star','VSL-002 · MV Pacific Endurance','VSL-003 · MV Southern Cross'].map((v,i) => {
          const id = vessels[i];
          return <label key={id} style={{ display:'flex', alignItems:'center', gap:9, fontSize:13, cursor:'pointer', fontWeight:500 }}>
            <input type="checkbox" checked={vFilter.includes(id)} onChange={() => toggleV(id)} style={{ accentColor:'#E85D00' }} />
            {v}
          </label>;
        })}
      </div>
    </div>
  );

  const StatsAndTable = ({ label }: { label:string }) => (
    <>
      <div style={{ background:'#FFF3EB', border:'1px solid #FFBD94', borderRadius:10, padding:'11px 15px', marginBottom:16, display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:8 }}>
        <div style={{ fontSize:13, color:'#854F0B', fontWeight:600 }}>Showing data for <strong style={{ color:'#E85D00' }}>{label}</strong> · {stats.total_readings} readings</div>
        <button className="btn btn-outline btn-sm">Download CSV</button>
      </div>
      <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
        <StatCard label="Total readings" value={stats.total_readings} />
        <StatCard label="Avg viscosity" value={`${stats.avg_viscosity} cSt`} />
        <StatCard label="Avg TAN" value={stats.avg_tan} />
        <StatCard label="Replace readings" value={stats.replace_count} sub={`${stats.replace_pct}%`} col="#E24B4A" />
        <StatCard label="Watch readings"   value={stats.watch_count}   sub={`${stats.watch_pct}%`}   col="#E85D00" />
        <StatCard label="Healthy readings" value={stats.healthy_count} sub={`${stats.healthy_pct}%`} col="#1D9E75" />
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Vessel ID</th><th>Vessel name</th><th>Viscosity</th><th>Temp °C</th><th>TAN</th><th>Fe ppm</th><th>Eng hrs</th><th>Status</th></tr></thead>
          <tbody>
            {MOCK.readings.filter(r => vFilter.includes(r.vessel_id)).map(r => (
              <tr key={r.reading_id}>
                <td style={{ color:'#888' }}>{r.recorded_at.slice(0,10)}</td>
                <td style={{ fontWeight:700, color:'#E85D00' }}>{r.vessel_id}</td>
                <td>{r.vessel_name}</td>
                <td className={r.viscosity_cst&&r.viscosity_cst>=90?'val-bad':r.viscosity_cst&&r.viscosity_cst>=80?'val-warn':'val-ok'}>{r.viscosity_cst??'—'}</td>
                <td>{r.temperature_c??'—'}</td>
                <td className={r.tan&&r.tan>=3?'val-bad':r.tan&&r.tan>=1.8?'val-warn':'val-ok'}>{r.tan??'—'}</td>
                <td className={r.fe_ppm&&r.fe_ppm>=50?'val-bad':r.fe_ppm&&r.fe_ppm>=30?'val-warn':'val-ok'}>{r.fe_ppm??'—'}</td>
                <td>{r.engine_hours}</td>
                <td><span className={`badge badge-${r.health_status}`}>{r.health_status.charAt(0).toUpperCase()+r.health_status.slice(1)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ padding:'9px 18px', fontSize:11, color:'#BBB' }}>{MOCK.readings.filter(r=>vFilter.includes(r.vessel_id)).length} records shown.</div>
      </div>
    </>
  );

  const CalCard = ({ children }: { children: React.ReactNode }) => (
    <div className="card" style={{ flex:'0 0 220px', minWidth:200 }}>{children}</div>
  );

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      <TopBar title="Sensor data — historical" badge="90 days of history" />
      <div style={{ flex:1, padding:24, overflowY:'auto' }}>

        {/* Tabs */}
        <div style={{ display:'flex', border:'1px solid #E8E8E8', borderRadius:10, overflow:'hidden', marginBottom:20, background:'#FAFAFA' }}>
          {(['day','month','year'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex:1, padding:11, textAlign:'center', fontSize:13, fontWeight:600, cursor:'pointer', border:'none', background: tab===t?'#0A0A0A':'transparent', color: tab===t?'#fff':'#888', fontFamily:"'Space Grotesk',sans-serif", transition:'all .12s' }}>
              {t.charAt(0).toUpperCase()+t.slice(1)} view
            </button>
          ))}
        </div>

        {/* DAY */}
        {tab === 'day' && (
          <>
            <div style={{ display:'flex', gap:16, marginBottom:20, flexWrap:'wrap', alignItems:'flex-start' }}>
              <CalCard>
                <div style={{ fontSize:11, fontWeight:700, color:'#AAA', textTransform:'uppercase', letterSpacing:.7, marginBottom:12 }}>Select a day</div>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:10 }}>
                  <button onClick={() => { let m=calM-1; let y=calY; if(m<0){m=11;y--;} setCalM(m);setCalY(y); }} style={{ background:'transparent',border:'1px solid #E8E8E8',borderRadius:5,width:24,height:24,cursor:'pointer',fontSize:13 }}>‹</button>
                  <span style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:13,fontWeight:700 }}>{MN_F[calM]} {calY}</span>
                  <button onClick={() => { let m=calM+1; let y=calY; if(m>11){m=0;y++;} setCalM(m);setCalY(y); }} style={{ background:'transparent',border:'1px solid #E8E8E8',borderRadius:5,width:24,height:24,cursor:'pointer',fontSize:13 }}>›</button>
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2,marginBottom:4 }}>
                  {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=><div key={d} style={{ fontSize:10,color:'#CCC',textAlign:'center',fontWeight:700 }}>{d}</div>)}
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2 }}>
                  {Array.from({length:new Date(calY,calM,1).getDay()}).map((_,i)=><div key={`e${i}`}/>)}
                  {Array.from({length:new Date(calY,calM+1,0).getDate()}).map((_,i)=>{
                    const d=i+1; const hasData=daysWithData.has(d); const isSel=selDay?.d===d&&selDay?.m===calM&&selDay?.y===calY;
                    return <div key={d} onClick={() => hasData&&setSelDay({d,m:calM,y:calY})} style={{ height:26,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,borderRadius:5,cursor:hasData?'pointer':'default',fontWeight:isSel?700:hasData?600:400,background:isSel?'#0A0A0A':'transparent',color:isSel?'#fff':hasData?'#0A0A0A':'#CCC',transition:'all .1s' }}
                      onMouseEnter={e=>{if(hasData&&!isSel)(e.currentTarget as HTMLElement).style.background='#FFF3EB';}}
                      onMouseLeave={e=>{if(!isSel)(e.currentTarget as HTMLElement).style.background='transparent';}}>
                      {d}
                    </div>;
                  })}
                </div>
                <div style={{ marginTop:8,fontSize:11,color:'#888' }}>Bold = has data</div>
              </CalCard>
              <VesselCheckboxes />
            </div>
            {selDay ? <StatsAndTable label={`${MN_F[selDay.m]} ${selDay.d}, ${selDay.y}`} />
              : <div style={{ display:'flex',alignItems:'center',justifyContent:'center',background:'#FAFAFA',border:'1px dashed #D5D5D5',borderRadius:10,padding:32,marginBottom:16,fontSize:13,color:'#CCC' }}>Select a day on the calendar to view readings</div>}
          </>
        )}

        {/* MONTH */}
        {tab === 'month' && (
          <>
            <div style={{ display:'flex', gap:16, marginBottom:20, flexWrap:'wrap', alignItems:'flex-start' }}>
              <CalCard>
                <div style={{ fontSize:11, fontWeight:700, color:'#AAA', textTransform:'uppercase', letterSpacing:.7, marginBottom:12 }}>Select a month</div>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                  <button onClick={() => setMCalY(y=>y-1)} style={{ background:'transparent',border:'1px solid #E8E8E8',borderRadius:5,width:24,height:24,cursor:'pointer',fontSize:13 }}>‹</button>
                  <span style={{ fontFamily:"'Space Grotesk',sans-serif",fontSize:13,fontWeight:700 }}>{mCalY}</span>
                  <button onClick={() => setMCalY(y=>y+1)} style={{ background:'transparent',border:'1px solid #E8E8E8',borderRadius:5,width:24,height:24,cursor:'pointer',fontSize:13 }}>›</button>
                </div>
                <div style={{ display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:6 }}>
                  {MN_S.map((mn,i)=>{
                    const hasData=monthsWithData.has(i); const isSel=selMon?.m===i&&selMon?.y===mCalY;
                    return <div key={mn} onClick={()=>hasData&&setSelMon({m:i,y:mCalY})} style={{ padding:'9px 6px',textAlign:'center',fontSize:12,fontWeight:isSel?700:hasData?600:400,borderRadius:7,cursor:hasData?'pointer':'default',border:`1px solid ${isSel?'#0A0A0A':hasData?'#CCC':'#E8E8E8'}`,background:isSel?'#0A0A0A':'#fff',color:isSel?'#fff':hasData?'#0A0A0A':'#CCC',transition:'all .12s' }}>{mn}</div>;
                  })}
                </div>
                <div style={{ marginTop:8,fontSize:11,color:'#AAA' }}>Bold = months with data</div>
              </CalCard>
              <VesselCheckboxes />
            </div>
            {selMon ? <StatsAndTable label={`${MN_F[selMon.m]} ${selMon.y}`} />
              : <div style={{ display:'flex',alignItems:'center',justifyContent:'center',background:'#FAFAFA',border:'1px dashed #D5D5D5',borderRadius:10,padding:32,marginBottom:16,fontSize:13,color:'#CCC' }}>Select a month to view aggregated daily readings</div>}
          </>
        )}

        {/* YEAR */}
        {tab === 'year' && (
          <>
            <div style={{ display:'flex', gap:16, marginBottom:20, flexWrap:'wrap', alignItems:'flex-start' }}>
              <CalCard>
                <div style={{ fontSize:11, fontWeight:700, color:'#AAA', textTransform:'uppercase', letterSpacing:.7, marginBottom:12 }}>Select a year</div>
                <div style={{ display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:6 }}>
                  {[2023,2024,2025,2026,2027,2028,2029,2030].map(y=>{
                    const hasData=yearsWithData.has(y); const isSel=selYear===y;
                    return <div key={y} onClick={()=>hasData&&setSelYear(y)} style={{ padding:'10px 6px',textAlign:'center',fontSize:13,fontWeight:isSel?700:hasData?600:400,borderRadius:7,cursor:hasData?'pointer':'default',border:`1px solid ${isSel?'#0A0A0A':hasData?'#CCC':'#E8E8E8'}`,background:isSel?'#0A0A0A':'#fff',color:isSel?'#fff':hasData?'#0A0A0A':'#CCC',transition:'all .12s' }}>{y}</div>;
                  })}
                </div>
                <div style={{ marginTop:8,fontSize:11,color:'#AAA' }}>Bold = years with data</div>
              </CalCard>
              <VesselCheckboxes />
            </div>
            {selYear ? <StatsAndTable label={`${selYear}`} />
              : <div style={{ display:'flex',alignItems:'center',justifyContent:'center',background:'#FAFAFA',border:'1px dashed #D5D5D5',borderRadius:10,padding:32,marginBottom:16,fontSize:13,color:'#CCC' }}>Select a year to view monthly aggregated data</div>}
          </>
        )}
      </div>
    </div>
  );
}
