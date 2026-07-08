import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TopBar } from '../../components/layout/TopBar';
import { useScenarioStore } from '../../store';
import { SCENARIOS_DATA } from '../../services/mockData';
import { ScenarioId } from '../../types';

const SC_COLORS: Record<ScenarioId, string> = { a: '#1D9E75', b: '#378ADD', c: '#E24B4A' };

export default function Scenarios() {
  const { activeScenario, pendingScenario, replaySpeed, selectScenario, applyScenario, resetScenario, setReplaySpeed } = useScenarioStore();
  const [applied, setApplied] = useState(false);
  const navigate = useNavigate();
  const speeds = [0.5, 1, 2, 5, 10];
  const speedIdx = Math.max(0, speeds.indexOf(replaySpeed) !== -1 ? speeds.indexOf(replaySpeed) : 1);

  const handleApply = () => { applyScenario(); setApplied(true); };
  const handleReset = () => { resetScenario(); setApplied(false); };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <TopBar title="Demo scenarios" badge="Scenario control" />
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>

        {applied && (
          <div style={{ background: '#EAF3DE', border: '1px solid #A8D885', borderRadius: 10, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#27500A', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span><strong>Applied:</strong> {SCENARIOS_DATA[activeScenario].label} — dashboard updated.</span>
            <button onClick={() => navigate('/dashboard')} style={{ fontSize: 12, fontWeight: 700, color: '#1D9E75', background: 'transparent', border: 'none', cursor: 'pointer' }}>Go to dashboard →</button>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14, marginBottom: 18 }}>
          {(['a','b','c'] as ScenarioId[]).map(id => {
            const s = SCENARIOS_DATA[id];
            const isSelected = pendingScenario === id;
            const col = SC_COLORS[id];
            return (
              <div key={id} onClick={() => selectScenario(id)}
                style={{ border: isSelected ? `2px solid ${col}` : '1.5px solid #E8E8E8', borderRadius: 12, padding: 18, cursor: 'pointer', background: isSelected ? col + '12' : '#fff', boxShadow: '0 1px 3px rgba(0,0,0,.06)', transition: 'all 0.15s' }}
                onMouseEnter={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.borderColor = col; }}
                onMouseLeave={e => { if (!isSelected) (e.currentTarget as HTMLElement).style.borderColor = '#E8E8E8'; }}>
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 8, color: col }}>
                  Flow {id.toUpperCase()}{isSelected ? ' · Selected' : ''}
                </div>
                <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, marginBottom: 7, color: '#1A1A2E' }}>{s.title}</div>
                <div style={{ fontSize: 12, color: '#666', lineHeight: 1.6 }}>{s.description}</div>
                <div style={{ fontSize: 11, fontWeight: 700, marginTop: 9, color: col }}>{s.narrative}</div>
              </div>
            );
          })}
        </div>

        <div style={{ background: '#FAFAFA', border: '1px solid #E8E8E8', borderRadius: 10, padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
          <div style={{ fontSize: 13, color: '#555', fontWeight: 500 }}>Selected: <strong style={{ color: '#1A1A2E' }}>{SCENARIOS_DATA[pendingScenario].label}</strong></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-primary btn-sm" onClick={handleApply}>Apply to dashboard</button>
            <button className="btn btn-outline btn-sm" onClick={handleReset}>Reset to Flow A</button>
          </div>
        </div>

        <div className="card">
          <div className="card-title">Replay speed</div>
          <p style={{ fontSize: 12, color: '#666', marginBottom: 14, lineHeight: 1.6 }}>Adjust how fast synthetic data streams into the dashboard. Slow is best for live walkthroughs with visitors.</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 12, color: '#AAA', fontWeight: 600 }}>Slow</span>
            <input type="range" min="0" max="4" value={speedIdx} onChange={e => setReplaySpeed(speeds[+e.target.value])} style={{ flex: 1, accentColor: '#E85D00' }} />
            <span style={{ fontSize: 12, color: '#AAA', fontWeight: 600 }}>Fast</span>
            <span style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#E85D00', minWidth: 32 }}>{replaySpeed}×</span>
          </div>
        </div>
      </div>
    </div>
  );
}
