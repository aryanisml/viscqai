import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TopBar } from '../../components/layout/TopBar';
import { useAuthStore } from '../../store';
import { authApi } from '../../services/api';

export default function Profile() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [costPerEvent, setCostPerEvent] = useState('42000');
  const [defaultScenario, setDefaultScenario] = useState('Flow A — gradual degradation');

  const handleSave = () => { setSaved(true); setTimeout(() => setSaved(false), 2500); };
  const handleLogout = async () => { await authApi.logout(); logout(); navigate('/login'); };

  const SectionTitle = ({ text }: { text: string }) => (
    <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#1A1A2E', marginBottom: 14, paddingBottom: 9, borderBottom: '1px solid #E8E8E8', letterSpacing: -.2 }}>{text}</div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <TopBar title="Profile & settings" badge="Account" />
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>
        <div style={{ maxWidth: 520 }}>

          {/* Avatar + name */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
            <div style={{ width: 64, height: 64, background: '#0A0A0A', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Space Grotesk',sans-serif", fontSize: 22, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
              {user?.name?.split(' ').map(n => n[0]).join('') || 'VR'}
            </div>
            <div>
              <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 18, fontWeight: 700, color: '#0A0A0A', letterSpacing: -.3 }}>{user?.name || 'Vijay R.'}</div>
              <div style={{ fontSize: 13, color: '#AAA', marginTop: 3 }}>{user?.role || 'Product Manager'} · {user?.organisation || 'GlobalLogic'}</div>
            </div>
          </div>

          {saved && <div className="info-box info-box-green" style={{ marginBottom: 18 }}>✓ Changes saved successfully.</div>}

          {/* Account details */}
          <SectionTitle text="Account details" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
            <div className="form-group">
              <label className="form-label">Full name</label>
              <input className="form-input" defaultValue={user?.name || 'Vijay R.'} />
            </div>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input className="form-input" type="email" defaultValue={user?.email || 'vijay.r@globallogic.com'} />
            </div>
            <div className="form-group">
              <label className="form-label">Role</label>
              <input className="form-input" defaultValue={user?.role || 'Product Manager'} />
            </div>
            <div className="form-group">
              <label className="form-label">Organisation</label>
              <input className="form-input" defaultValue={user?.organisation || 'GlobalLogic'} />
            </div>
          </div>

          {/* Demo configuration */}
          <SectionTitle text="Demo configuration" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
            <div className="form-group">
              <label className="form-label">Cost per unplanned replacement event ($)</label>
              <input className="form-input" type="number" value={costPerEvent} onChange={e => setCostPerEvent(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Default scenario on login</label>
              <select className="form-select" value={defaultScenario} onChange={e => setDefaultScenario(e.target.value)}>
                <option>Flow A — gradual degradation</option>
                <option>Flow B — false alarm</option>
                <option>Flow C — late detection</option>
              </select>
            </div>
          </div>

          {/* API status */}
          <SectionTitle text="API connection status" />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
            {[
              { label: 'Node.js API', status: 'Phase 3 — not yet built', color: '#E85D00', bg: '#FFF3EB' },
              { label: 'Python ML service', status: 'Phase 4 — not yet built', color: '#E85D00', bg: '#FFF3EB' },
              { label: 'PostgreSQL database', status: 'Phase 3 — not yet built', color: '#E85D00', bg: '#FFF3EB' },
              { label: 'Mock data layer', status: 'Active — Phase 2', color: '#1D9E75', bg: '#EAF3DE' },
            ].map(item => (
              <div key={item.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: item.bg, borderRadius: 8 }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: '#0A0A0A' }}>{item.label}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: item.color }}>{item.status}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={handleSave}>Save changes</button>
            <button className="btn btn-danger" onClick={handleLogout}>Sign out</button>
          </div>
        </div>
      </div>
    </div>
  );
}
