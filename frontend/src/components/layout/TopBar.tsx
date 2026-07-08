// ── TopBar ────────────────────────────────────────────────────
import React from 'react';
import { useNavigate } from 'react-router-dom';

interface TopBarProps {
  title: string;
  badge?: string;
  badgeVariant?: 'orange' | 'green' | 'red';
}

export const TopBar: React.FC<TopBarProps> = ({ title, badge, badgeVariant = 'orange' }) => {
  const navigate = useNavigate();
  const badgeStyle: React.CSSProperties = {
    fontSize: 11, padding: '3px 10px', borderRadius: 99, fontWeight: 600,
    border: '1px solid',
    background: badgeVariant === 'green' ? '#EAF3DE' : badgeVariant === 'red' ? '#FCEBEB' : '#FFF3EB',
    color:      badgeVariant === 'green' ? '#3B6D11' : badgeVariant === 'red' ? '#A32D2D' : '#E85D00',
    borderColor:badgeVariant === 'green' ? '#A8D885' : badgeVariant === 'red' ? '#F7C1C1' : '#FFBD94',
  };

  return (
    <header style={{ height: 62, background: '#fff', borderBottom: '1px solid #E8E8E8', display: 'flex', alignItems: 'center', padding: '0 24px', gap: 14, flexShrink: 0 }}>
      <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 16, fontWeight: 700, color: '#1A1A2E', flex: 1, letterSpacing: -0.2 }}>
        {title}
      </h1>
      {badge && <span style={badgeStyle}>{badge}</span>}
      <button className="btn btn-outline btn-sm" onClick={() => navigate('/upload')}>+ Add data</button>
      <button className="btn btn-primary btn-sm" onClick={() => navigate('/scenarios')}>Run scenario</button>
    </header>
  );
};
