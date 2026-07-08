import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore, useUIStore } from '../../store';
import { authApi } from '../../services/api';

const NAV = [
  { section: 'Main', items: [
    { to: '/dashboard', label: 'Dashboard', icon: <DashIcon /> },
    { to: '/alerts',    label: 'Alerts & recommendations', icon: <BellIcon />, badge: true },
  ]},
  { section: 'Data', items: [
    { to: '/sensor',     label: 'Sensor data',             icon: <ClockIcon /> },
    { to: '/historical', label: 'Sensor data — historical',icon: <HistIcon /> },
    { to: '/csv-files',  label: 'Data — CSV files',        icon: <FileIcon /> },
    { to: '/upload',     label: 'Upload / inject data',    icon: <UploadIcon /> },
  ]},
  { section: 'Models', items: [
    { to: '/models',    label: 'Models',         icon: <ModelIcon /> },
    { to: '/scenarios', label: 'Demo scenarios', icon: <ScenIcon /> },
  ]},
];

export const Sidebar: React.FC = () => {
  const { sidebarCollapsed, toggleSidebar } = useUIStore();
  const { logout, user } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await authApi.logout();
    logout();
    navigate('/login');
  };

  const w = sidebarCollapsed ? '58px' : '232px';

  return (
    <aside style={{
      width: w, minWidth: w, background: '#fff',
      borderRight: '1px solid #E8E8E8',
      display: 'flex', flexDirection: 'column',
      transition: 'width 0.22s cubic-bezier(.4,0,.2,1)',
      overflow: 'hidden', flexShrink: 0,
    }}>
      {/* Top / brand */}
      <div style={{ padding: '16px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #E8E8E8', minHeight: 62 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
          <div style={{ width: 30, height: 30, background: '#E85D00', borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <LogoMark />
          </div>
          {!sidebarCollapsed && (
            <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 14, fontWeight: 700, color: '#0A0A0A', whiteSpace: 'nowrap' }}>
              ViscQ<span style={{ color: '#E85D00' }}>.ai</span>
            </span>
          )}
        </div>
        <button onClick={toggleSidebar} style={{ width: 28, height: 28, border: '1px solid #E8E8E8', borderRadius: 6, background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
          <ChevronIcon collapsed={sidebarCollapsed} />
        </button>
      </div>

      {/* Nav sections */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        {NAV.map(({ section, items }) => (
          <React.Fragment key={section}>
            <div style={{ padding: '14px 14px 3px', fontSize: 10, fontWeight: 700, color: '#C0C0C0', letterSpacing: 1, textTransform: 'uppercase', whiteSpace: 'nowrap', opacity: sidebarCollapsed ? 0 : 1, transition: 'opacity 0.15s' }}>
              {section}
            </div>
            {items.map(item => (
              <NavLink key={item.to} to={item.to} style={({ isActive }) => ({
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 14px', textDecoration: 'none',
                borderLeft: isActive ? '3px solid #E85D00' : '3px solid transparent',
                background: isActive ? '#FFF3EB' : 'transparent',
                transition: 'all 0.12s', whiteSpace: 'nowrap',
              })}>
                {({ isActive }) => (
                  <>
                    <div style={{ width: 32, height: 32, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: isActive ? 'rgba(232,93,0,.12)' : 'transparent' }}>
                      <span style={{ color: isActive ? '#E85D00' : '#999', display: 'flex' }}>{item.icon}</span>
                    </div>
                    {!sidebarCollapsed && (
                      <span style={{ fontSize: 13, color: isActive ? '#E85D00' : '#555', fontWeight: isActive ? 600 : 500, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </React.Fragment>
        ))}
      </div>

      {/* Bottom */}
      <div style={{ borderTop: '1px solid #E8E8E8', paddingTop: 8 }}>
        <NavLink to="/profile" style={({ isActive }) => ({ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', textDecoration: 'none', borderLeft: isActive ? '3px solid #E85D00' : '3px solid transparent', background: isActive ? '#FFF3EB' : 'transparent' })}>
          {({ isActive }) => (
            <>
              <div style={{ width: 32, height: 32, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, background: isActive ? 'rgba(232,93,0,.12)' : 'transparent' }}>
                <span style={{ color: isActive ? '#E85D00' : '#999' }}><ProfileIcon /></span>
              </div>
              {!sidebarCollapsed && <span style={{ fontSize: 13, color: isActive ? '#E85D00' : '#555', fontWeight: isActive ? 600 : 500 }}>Profile & settings</span>}
            </>
          )}
        </NavLink>

        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', border: 'none', background: 'transparent', width: '100%', cursor: 'pointer', whiteSpace: 'nowrap' }}
          onMouseEnter={e => (e.currentTarget.style.background = '#FFF5F5')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
          <div style={{ width: 32, height: 32, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <span style={{ color: '#E24B4A' }}><SignOutIcon /></span>
          </div>
          {!sidebarCollapsed && <span style={{ fontSize: 13, color: '#E24B4A', fontWeight: 500 }}>Sign out</span>}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 14px', cursor: 'pointer', whiteSpace: 'nowrap' }}
          onClick={() => navigate('/profile')}>
          <div style={{ width: 30, height: 30, background: '#0A0A0A', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: '#fff', flexShrink: 0, fontFamily: "'Space Grotesk', sans-serif" }}>
            {user?.name?.split(' ').map(n => n[0]).join('') || 'VR'}
          </div>
          {!sidebarCollapsed && (
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#0A0A0A' }}>{user?.name || 'Vijay R.'}</div>
              <div style={{ fontSize: 11, color: '#AAA' }}>{user?.role || 'Product Manager'}</div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

// ── ICONS ────────────────────────────────────────────────────
const iconProps = { width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };

function LogoMark() {
  return <svg viewBox="0 0 22 22" fill="none" width={16} height={16}><path d="M11 2L4 6v9l7 4 7-4V6L11 2z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"/><circle cx="11" cy="11" r="2.8" fill="#fff"/><circle cx="11" cy="11" r="1.2" fill="#E85D00"/></svg>;
}
function ChevronIcon({ collapsed }: { collapsed: boolean }) {
  return <svg viewBox="0 0 14 14" fill="none" stroke="#888" strokeWidth="1.5" strokeLinecap="round" width={13} height={13} style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 0.22s' }}><path d="M9 2L4 7l5 5"/></svg>;
}
function DashIcon()    { return <svg {...iconProps} viewBox="0 0 18 18"><rect x="1" y="1" width="7" height="7" rx="1.5"/><rect x="10" y="1" width="7" height="7" rx="1.5"/><rect x="1" y="10" width="7" height="7" rx="1.5"/><rect x="10" y="10" width="7" height="7" rx="1.5"/></svg>; }
function BellIcon()    { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M9 2a5 5 0 015 5c0 3 1 4 1.5 5H2.5C3 11 4 10 4 7a5 5 0 015-5z"/><path d="M7.5 15.5a1.5 1.5 0 003 0"/></svg>; }
function ClockIcon()   { return <svg {...iconProps} viewBox="0 0 18 18"><circle cx="9" cy="9" r="7"/><path d="M9 5v4l3 2"/></svg>; }
function HistIcon()    { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M9 2a7 7 0 100 14A7 7 0 009 2z"/><path d="M9 5v4l2.5 2.5"/><path d="M2.5 9H1"/></svg>; }
function FileIcon()    { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M4 2h7l4 4v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z"/><path d="M11 2v4h4"/><path d="M6 9h6M6 12h4"/></svg>; }
function UploadIcon()  { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M9 12V4M5 8l4-4 4 4"/><path d="M3 14h12"/></svg>; }
function ModelIcon()   { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M3 9h12M9 3v12M5 5l8 8M13 5l-8 8"/></svg>; }
function ScenIcon()    { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M2 4h14M2 9h10M2 14h6"/></svg>; }
function ProfileIcon() { return <svg {...iconProps} viewBox="0 0 18 18"><circle cx="9" cy="6" r="3"/><path d="M3 15c0-3.3 2.7-6 6-6s6 2.7 6 6"/></svg>; }
function SignOutIcon()  { return <svg {...iconProps} viewBox="0 0 18 18"><path d="M7 3H4a1 1 0 00-1 1v10a1 1 0 001 1h3M12 12l3-3-3-3M15 9H7"/></svg>; }
