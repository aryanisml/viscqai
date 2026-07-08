// ────────────────────────────────────────────────────────────
// SENSOR DATA PAGE
// ────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { TopBar } from '../../components/layout/TopBar';
import { MOCK } from '../../services/mockData';
import { SensorReading, HealthStatus } from '../../types';
import { formatDateTime } from '../../utils';

export function SensorPage() {
  const [search, setSearch]   = useState('');
  const [status, setStatus]   = useState('');
  const [from,   setFrom]     = useState('');
  const [to,     setTo]       = useState('');
  const rows = MOCK.readings.filter(r => {
    if (search && !r.vessel_id.toLowerCase().includes(search.toLowerCase()) && !r.vessel_name.toLowerCase().includes(search.toLowerCase())) return false;
    if (status && r.health_status !== status) return false;
    return true;
  });

  const downloadCSV = () => {
    const h = 'Vessel ID,Vessel Name,Timestamp,Viscosity,Temp,TAN,Fe ppm,Eng Hrs,Scenario,Status\n';
    const b = rows.map(r => [r.vessel_id,r.vessel_name,r.recorded_at,r.viscosity_cst,r.temperature_c,r.tan,r.fe_ppm,r.engine_hours,r.scenario_tag,r.health_status].join(',')).join('\n');
    const blob = new Blob([h+b], { type:'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'viscqai_sensor_data.csv'; a.click();
  };

  const colClass = (v: number|null, warn: number, bad: number) => {
    if (v === null) return ''; if (v >= bad) return 'val-bad'; if (v >= warn) return 'val-warn'; return 'val-ok';
  };

  const stbClass: Record<HealthStatus, string> = { replace:'badge-replace', watch:'badge-watch', healthy:'badge-healthy', unknown:'' };

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%' }}>
      <TopBar title="Sensor data" badge="Latest readings" />
      <div style={{ flex:1, padding:24, overflowY:'auto' }}>
        <div className="table-wrap">
          <div className="table-toolbar">
            <div><div className="table-toolbar-title">Sensor readings — all vessels</div><div style={{ fontSize:11, color:'#AAA', marginTop:2 }}>Live feed · updates every 30 seconds</div></div>
            <button className="btn btn-primary btn-sm" onClick={downloadCSV}>Download CSV</button>
          </div>
          <div className="filter-bar">
            <input className="filter-input" placeholder="Search vessel name or ID…" value={search} onChange={e => setSearch(e.target.value)} style={{ minWidth:180 }} />
            <input className="filter-input" type="date" value={from} onChange={e => setFrom(e.target.value)} />
            <input className="filter-input" type="date" value={to}   onChange={e => setTo(e.target.value)} />
            <select className="filter-input" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              <option value="replace">Replace</option>
              <option value="watch">Watch</option>
              <option value="healthy">Healthy</option>
            </select>
            <button className="btn btn-outline btn-sm" onClick={() => { setSearch(''); setStatus(''); setFrom(''); setTo(''); }}>Clear</button>
          </div>
          <div style={{ overflowX:'auto' }}>
            <table>
              <thead><tr><th>Vessel ID</th><th>Vessel name</th><th>Timestamp</th><th>Viscosity</th><th>Temp °C</th><th>TAN</th><th>Fe ppm</th><th>Eng hrs</th><th>Scenario</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.reading_id}>
                    <td style={{ fontWeight:700, color:'#E85D00' }}>{r.vessel_id}</td>
                    <td>{r.vessel_name}</td>
                    <td style={{ color:'#888' }}>{formatDateTime(r.recorded_at)}</td>
                    <td className={colClass(r.viscosity_cst, 80, 90)}>{r.viscosity_cst ?? '—'}</td>
                    <td className={colClass(r.temperature_c, 85, 95)}>{r.temperature_c ?? '—'}</td>
                    <td className={colClass(r.tan, 1.8, 3.0)}>{r.tan ?? '—'}</td>
                    <td className={colClass(r.fe_ppm, 30, 50)}>{r.fe_ppm ?? '—'}</td>
                    <td>{r.engine_hours.toLocaleString()}</td>
                    <td><span className={`badge ${r.false_alarm_flag?'badge-blue':r.scenario_tag==='degrading'?'badge-watch':'badge-healthy'}`} style={{ fontSize:10 }}>{r.scenario_tag}</span></td>
                    <td><span className={`badge ${stbClass[r.health_status]}`}>{r.health_status.charAt(0).toUpperCase()+r.health_status.slice(1)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ padding:'9px 18px', fontSize:11, color:'#BBB', fontWeight:500 }}>Showing {rows.length} of {MOCK.readings.length} records</div>
        </div>
      </div>
    </div>
  );
}
export default SensorPage;
