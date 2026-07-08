import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store';
import { authApi } from '../../services/api';

export default function Login() {
  const [email, setEmail]       = useState('vijay.r@globallogic.com');
  const [password, setPassword] = useState('demo1234');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const { login } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { token, user } = await authApi.login(email, password);
      login(user, token);
      navigate('/dashboard');
    } catch {
      setError('Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#F7F7F5', padding: 20 }}>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <div style={{ background: '#fff', border: '1px solid #E8E8E8', borderRadius: 16, padding: '44px 40px', boxShadow: '0 4px 12px rgba(0,0,0,.08)' }}>

          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 36 }}>
            <div style={{ width: 42, height: 42, background: '#E85D00', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg viewBox="0 0 22 22" fill="none" width={22} height={22}>
                <path d="M11 2L4 6v9l7 4 7-4V6L11 2z" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"/>
                <circle cx="11" cy="11" r="2.8" fill="#fff"/>
                <circle cx="11" cy="11" r="1.2" fill="#E85D00"/>
              </svg>
            </div>
            <div>
              <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 20, fontWeight: 700, color: '#0A0A0A', letterSpacing: -0.3 }}>
                ViscQ<span style={{ color: '#E85D00' }}>.ai</span>
              </div>
              <div style={{ fontSize: 11, color: '#999', letterSpacing: 0.6, textTransform: 'uppercase' }}>Predictive Oil Maintenance</div>
            </div>
          </div>

          <h2 style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 24, fontWeight: 700, color: '#0A0A0A', marginBottom: 6, letterSpacing: -0.3 }}>Welcome back</h2>
          <p style={{ fontSize: 13, color: '#888', marginBottom: 28 }}>Sign in to your experience centre dashboard</p>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email address</label>
              <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" required />
            </div>
            <div className="form-group">
              <label className="form-label">Password</label>
              <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Your password" required />
            </div>

            {error && (
              <div style={{ background: '#FCEBEB', border: '1px solid #F7C1C1', borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#A32D2D', marginBottom: 14 }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} disabled={loading}>
              {loading ? 'Signing in…' : 'Sign in to ViscQ.ai'}
            </button>
          </form>

          <div style={{ fontSize: 12, color: '#BBB', textAlign: 'center', marginTop: 16 }}>
            Demo credentials pre-filled — click to continue
          </div>

          {/* GlobalLogic footer */}
          <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid #E8E8E8', textAlign: 'center' }}>
            <div style={{ fontSize: 10, color: '#BBB', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>A product built with</div>
            <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 24, fontWeight: 700, color: '#E85D00', letterSpacing: -0.5, lineHeight: 1.1 }}>
              Global<span style={{ fontWeight: 400 }}>Logic</span>
            </div>
            <div style={{ fontSize: 11, color: '#E85D00', opacity: 0.75, marginTop: 2 }}>A Hitachi Group Company</div>
          </div>
        </div>
      </div>
    </div>
  );
}
