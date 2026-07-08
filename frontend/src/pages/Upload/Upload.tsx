import React, { useState } from 'react';
import { TopBar } from '../../components/layout/TopBar';

export default function Upload() {
  const [vessel, setVessel]   = useState('VSL-001 · MV Horizon Star');
  const [tag, setTag]         = useState('Degrading');
  const [visc, setVisc]       = useState('98');
  const [temp, setTemp]       = useState('94');
  const [tan, setTan]         = useState('3.8');
  const [fe, setFe]           = useState('62');
  const [injected, setInjected] = useState(false);

  const handleInject = () => {
    setInjected(true);
    setTimeout(() => setInjected(false), 3000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <TopBar title="Upload / inject data" badge="Data ingestion" />
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
        <div style={{ maxWidth: 520 }}>

          {/* Manual injection */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-title">Add a manual sensor reading</div>
            <p style={{ fontSize: 12, color: '#666', marginBottom: 16, lineHeight: 1.6 }}>Inject a single reading into the live data stream to trigger a specific event on demand during a walkthrough.</p>

            {injected && (
              <div className="info-box info-box-green" style={{ marginBottom: 14 }}>
                ✓ Reading injected into live stream. Dashboard will update within 30 seconds.
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group" style={{ gridColumn: '1/-1' }}>
                <label className="form-label">Vessel</label>
                <select className="form-select" value={vessel} onChange={e => setVessel(e.target.value)}>
                  <option>VSL-001 · MV Horizon Star</option>
                  <option>VSL-002 · MV Pacific Endurance</option>
                  <option>VSL-003 · MV Southern Cross</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Scenario tag</label>
                <select className="form-select" value={tag} onChange={e => setTag(e.target.value)}>
                  <option>Degrading</option><option>Normal</option><option>False alarm</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Reading source</label>
                <select className="form-select">
                  <option value="sensor">Sensor (automated)</option>
                  <option value="lab">Lab / manual inspection</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Viscosity (cSt)</label>
                <input className="form-input" type="number" value={visc} onChange={e => setVisc(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Temperature (°C)</label>
                <input className="form-input" type="number" value={temp} onChange={e => setTemp(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">TAN</label>
                <input className="form-input" type="number" step="0.1" value={tan} onChange={e => setTan(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Fe particles (ppm)</label>
                <input className="form-input" type="number" value={fe} onChange={e => setFe(e.target.value)} />
              </div>
            </div>

            <div style={{ background: '#E6F1FB', border: '1px solid #B5D4F4', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#185FA5', marginBottom: 14, lineHeight: 1.6 }}>
              <strong>Continuous learning:</strong> readings marked as Lab / manual inspection and verified by an SME automatically feed into the model recalibration pipeline. Every 200 verified readings trigger a model retrain.
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={handleInject}>Inject reading</button>
              <button className="btn btn-outline">Reset form</button>
            </div>
          </div>

          {/* Bulk upload */}
          <div className="card">
            <div className="card-title">Bulk CSV upload</div>
            <p style={{ fontSize: 12, color: '#666', marginBottom: 14, lineHeight: 1.6 }}>Upload a pre-built scenario CSV file to replay across the dashboard. Uploaded files also appear in Data — CSV files.</p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">Vessel scope</label>
                <select className="form-select">
                  <option>All vessels</option>
                  <option>VSL-001 only</option>
                  <option>VSL-002 only</option>
                  <option>VSL-003 only</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">File type</label>
                <select className="form-select">
                  <option>Scenario replay</option>
                  <option>Sensor data</option>
                  <option>Manual upload</option>
                </select>
              </div>
            </div>

            <input type="file" accept=".csv" style={{ fontSize: 13, marginBottom: 14, display: 'block', fontFamily: "'Inter',sans-serif", color: '#666' }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-primary" onClick={() => window.alert('File uploaded and queued for replay.')}>Upload and replay</button>
              <button className="btn btn-outline" onClick={() => {
                const blob = new Blob(['vessel_id,recorded_at,viscosity_cst,temperature_c,tan,fe_ppm,cu_ppm,water_pct,base_number,engine_hours,scenario_tag\nVSL-001,2026-04-14T09:00:00Z,98.2,94.1,3.8,62,14,0.06,16.2,4821,degrading'], { type: 'text/csv' });
                const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'viscqai_sample_upload.csv'; a.click();
              }}>Download sample CSV</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
