import React, { useState, useRef, useEffect } from 'react';
import { useUIStore, useScenarioStore } from '../store';

interface Message { role: 'ai' | 'user'; text: string; time: string; }

const SUGGESTIONS = [
  'Why is VSL-001 flagged?',
  'Fleet status summary',
  'What should I prioritise today?',
];

const REPLIES: Record<string, string> = {
  'vsl-001': 'VSL-001 MV Horizon Star is flagged because three parameters have simultaneously breached critical thresholds: viscosity is at 98 cSt (threshold: 90), TAN is 3.8 (threshold: 3.0), and iron particle count is 62 ppm (threshold: 50 ppm). The model predicts oil failure within 7 days with 94% confidence. Viscosity is the dominant driver at a SHAP value of 0.88.',
  'fleet': 'Current fleet status: VSL-001 MV Horizon Star — Replace, all parameters critical, 7 days estimated. VSL-002 MV Pacific Endurance — Watch, viscosity trending at 1.2 cSt/day, 21 days estimated. VSL-003 MV Southern Cross — Healthy, all parameters well within range, 47 days estimated. Overall fleet health score: 68/100, down from 74 last week.',
  'prioriti': 'Today\'s recommended priorities: (1) Urgent — schedule oil replacement for VSL-001 immediately. Contact Chief Engineer Rajan Subramaniam and arrange a docking slot. (2) Monitor — set a daily check on VSL-002. At the current degradation rate it will reach Replace status within 2–3 weeks. (3) Routine — no action needed for VSL-003.',
  'false alarm': 'The false alarm on VSL-002 was detected on April 11. Viscosity spiked to 96 cSt, but the anomaly model cross-checked all other parameters — temperature held at 77.8°C, TAN held at 1.9, Fe particles unchanged. Genuine degradation creates correlated signals across all parameters. A single-parameter spike with all others stable is a sensor fault signature. Alert suppressed with 89% confidence.',
  'cost': 'Current estimated cost avoidance is $126,000 — based on 3 predictive interventions preventing unplanned breakdowns at $42,000 per event. This includes avoided vessel downtime, emergency repair costs, and crew overtime.',
  'viscosity': 'Viscosity measures the resistance of the oil to flow — how thick or syrupy it is. Watch threshold: 80 cSt. Replace threshold: 90 cSt. VSL-001 is currently at 98 cSt — well into Replace territory. As oil oxidises and accumulates contaminants, viscosity rises, reducing lubrication effectiveness.',
  'tan': 'TAN stands for Total Acid Number. It measures the acidity of the oil — as oil ages and oxidises, acidic compounds accumulate. A TAN above 3.0 indicates oil that can cause corrosive damage to engine bearings and liners. VSL-001 is at 3.8, above the critical threshold of 3.0.',
  'shap': 'SHAP stands for Shapley Additive Explanations. It shows why the model made a specific prediction by assigning each parameter an importance score for that reading. For VSL-001, viscosity has a SHAP value of 0.88 — the strongest driver of the Replace classification. A value near zero means the parameter had little influence on this specific prediction.',
  'scenario a': 'Flow A simulates gradual oil degradation on VSL-001. Parameters degrade realistically over the timeline until the model raises a Replace within 14 days alert. Use this for opening demo walkthroughs — it shows the complete predictive maintenance loop end-to-end.',
  'scenario b': 'Flow B demonstrates false alarm suppression. VSL-002 viscosity spikes sharply but the anomaly model identifies it as a sensor glitch. No replacement alert is raised. This is the most differentiating feature of ViscQ.ai.',
  'scenario c': 'Flow C shows what happens without predictive maintenance — all three vessels arrive in advanced degradation with urgent alerts active. Use this first as a contrast, then switch to Flow A to demonstrate the value of prediction.',
  'vsl-002': 'VSL-002 MV Pacific Endurance is on Watch status. Viscosity is 84 cSt and trending upward at 1.2 cSt/day. TAN is at 2.1, approaching the watch threshold. Estimated 21 days of remaining oil life at the current degradation rate.',
  'vsl-003': 'VSL-003 MV Southern Cross is healthy. Viscosity is 72 cSt, TAN is 0.8, Fe particles at 11 ppm — all well within safe ranges. Oil health score: 87/100. Estimated 47 days before any action is needed.',
  'hello': 'Hello! I\'m ViscQ AI, your fleet diagnostics assistant. I can explain alerts, analyse vessel health, interpret model predictions, or guide you through demo scenarios. What would you like to explore?',
  'help': 'I can help with: vessel health analysis, alert explanations, model interpretation (SHAP values, thresholds), scenario guidance, oil parameter definitions, and cost avoidance calculations. Try asking "Why is VSL-001 flagged?" or "What should I prioritise today?"',
  'default': 'I can help with fleet diagnostics, alert explanations, model insights, and scenario guidance. Try asking: "Why is VSL-001 flagged?", "Fleet status summary", "Explain the false alarm", or "What is SHAP?"',
};

function getReply(msg: string): string {
  const m = msg.toLowerCase();
  for (const [key, reply] of Object.entries(REPLIES)) {
    if (key !== 'default' && m.includes(key)) return reply;
  }
  return REPLIES['default'];
}

function now() {
  return new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export const AIChatbot: React.FC = () => {
  const { chatOpen, chatHasNew, toggleChat, markChatRead } = useUIStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput]       = useState('');
  const [typing, setTyping]     = useState(false);
  const msgEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatOpen && messages.length === 0) {
      setMessages([{ role: 'ai', text: 'Hello Vijay! I\'m the ViscQ AI assistant. I can explain alerts, analyse vessel health, or guide you through demo scenarios. What would you like to know?', time: now() }]);
    }
    if (chatOpen) markChatRead();
  }, [chatOpen]);

  useEffect(() => { msgEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, typing]);

  const send = (text?: string) => {
    const msg = (text || input).trim();
    if (!msg) return;
    if (!chatOpen) toggleChat();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: msg, time: now() }]);
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages(prev => [...prev, { role: 'ai', text: getReply(msg), time: now() }]);
    }, 800 + Math.random() * 600);
  };

  return (
    <>
      {/* FAB */}
      <button onClick={toggleChat} style={{ position: 'fixed', bottom: 28, right: 28, width: 54, height: 54, background: '#0A0A0A', borderRadius: '50%', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', boxShadow: '0 4px 20px rgba(0,0,0,.25)', zIndex: 900, transition: 'transform 0.2s' }}
        onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.06)')}
        onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" width={24} height={24}>
          <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
          <circle cx="9" cy="10" r="1" fill="#fff"/><circle cx="12" cy="10" r="1" fill="#fff"/><circle cx="15" cy="10" r="1" fill="#fff"/>
        </svg>
        {chatHasNew && (
          <div style={{ position: 'absolute', top: -3, right: -3, width: 18, height: 18, background: '#E85D00', borderRadius: '50%', border: '2px solid #fff', fontSize: 10, fontWeight: 700, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>1</div>
        )}
      </button>

      {/* Panel */}
      {chatOpen && (
        <div style={{ position: 'fixed', bottom: 94, right: 28, width: 360, background: '#fff', borderRadius: 16, boxShadow: '0 8px 40px rgba(0,0,0,.18)', zIndex: 900, display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid #E8E8E8', maxHeight: 520, animation: 'slideUp 0.2s ease' }}>

          {/* Header */}
          <div style={{ background: '#0A0A0A', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
            <div style={{ width: 34, height: 34, background: '#E85D00', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg viewBox="0 0 20 20" fill="none" width={18} height={18}><path d="M10 2L4 6v8l6 3.5 6-3.5V6L10 2z" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round"/><circle cx="10" cy="10" r="2.2" fill="#fff"/><circle cx="10" cy="10" r="1" fill="#E85D00"/></svg>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#fff' }}>ViscQ AI</div>
              <div style={{ fontSize: 11, color: '#666', marginTop: 1 }}>● Online — smart diagnostics assistant</div>
            </div>
            <button onClick={toggleChat} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#666', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4, borderRadius: 5 }}>
              <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" width={14} height={14}><path d="M2 2l10 10M12 2L2 12"/></svg>
            </button>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%', alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                <div style={{ padding: '10px 13px', borderRadius: m.role === 'user' ? '12px 4px 12px 12px' : '4px 12px 12px 12px', background: m.role === 'user' ? '#0A0A0A' : '#F5F5F3', color: m.role === 'user' ? '#fff' : '#0A0A0A', fontSize: 13, lineHeight: 1.6 }}>
                  {m.text}
                </div>
                <div style={{ fontSize: 10, color: '#BBB', marginTop: 4, padding: '0 4px', fontWeight: 500 }}>{m.time}</div>
              </div>
            ))}
            {typing && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '12px 14px', background: '#F5F5F3', borderRadius: '4px 12px 12px 12px', width: 'fit-content' }}>
                {[0,1,2].map(i => <span key={i} style={{ width: 6, height: 6, background: '#CCC', borderRadius: '50%', display: 'inline-block', animation: `pulse 1.2s ${i * 0.2}s infinite` }} />)}
              </div>
            )}
            <div ref={msgEndRef} />
          </div>

          {/* Suggestions */}
          <div style={{ padding: '8px 12px', borderTop: '1px solid #E8E8E8', display: 'flex', gap: 6, flexWrap: 'wrap', background: '#FAFAFA', flexShrink: 0 }}>
            {SUGGESTIONS.map(s => (
              <button key={s} onClick={() => send(s)} style={{ fontSize: 11, padding: '5px 10px', border: '1px solid #D5D5D5', borderRadius: 99, cursor: 'pointer', color: '#555', background: '#fff', fontWeight: 500, whiteSpace: 'nowrap', transition: 'all 0.12s' }}
                onMouseEnter={e => { (e.currentTarget.style.borderColor = '#E85D00'); (e.currentTarget.style.color = '#E85D00'); (e.currentTarget.style.background = '#FFF3EB'); }}
                onMouseLeave={e => { (e.currentTarget.style.borderColor = '#D5D5D5'); (e.currentTarget.style.color = '#555'); (e.currentTarget.style.background = '#fff'); }}>
                {s}
              </button>
            ))}
          </div>

          {/* Input */}
          <div style={{ display: 'flex', gap: 8, padding: '10px 12px', borderTop: '1px solid #E8E8E8', flexShrink: 0 }}>
            <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()}
              placeholder="Ask anything about your fleet…"
              style={{ flex: 1, padding: '9px 12px', border: '1px solid #D5D5D5', borderRadius: 8, fontSize: 13, color: '#0A0A0A', outline: 'none', fontFamily: "'Inter',sans-serif" }} />
            <button onClick={() => send()} style={{ width: 36, height: 36, background: '#E85D00', border: 'none', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
              <svg viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" width={16} height={16}><path d="M14 8H2M9 3l5 5-5 5"/></svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
