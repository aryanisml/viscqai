import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from 'recharts';
import { TopBar } from '../../components/layout/TopBar';
import { useScenarioStore } from '../../store';
import { VesselSummary, OilParameter, PARAMETER_META } from '../../types';
import { getStatusColor, getStatusBg, getStatusLabel, getParamStatus, getParamColor, formatParamValue, formatCurrency, generateTrendData } from '../../utils';

// ── COST TICKER with animation ────────────────────────────────
function CostTicker({ target, scenarioLabel, scenarioColor }: { target: number; scenarioLabel: string; scenarioColor: string }) {
  const [current, setCurrent] = useState(0);
  const rafRef = useRef<number>();

  useEffect(() => {
    setCurrent(0);
    const start = performance.now();
    const duration = 1800;
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCurrent(Math.round(target * eased));
      if (progress < 1) rafRef.current = requestAnimationFrame(animate);
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target]);

  return (
    <div style={{ background: '#0A0A0A', borderRadius: 12, padding: '20px 24px', marginBottom: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
      <div>
        <div style={{ fontSize: 11, color: '#666', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600, marginBottom: 4 }}>Estimated cost avoidance to date</div>
        <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 30, fontWeight: 700, color: '#E85D00', letterSpacing: -0.5 }}>{formatCurrency(current)}</div>
        <div style={{ fontSize: 11, color: '#555', marginTop: 3 }}>Based on 3 predictive interventions × $42,000 per event</div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 11, color: '#666', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600, marginBottom: 4 }}>Active scenario</div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600, padding: '5px 12px', borderRadius: 99, border: `1px solid ${scenarioColor}40`, background: `${scenarioColor}18` }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: scenarioColor, flexShrink: 0 }} />
          <span style={{ color: scenarioColor }}>{scenarioLabel}</span>
        </div>
      </div>
    </div>
  );
}

// ── STAT CARD ─────────────────────────────────────────────────
function StatCard({ label, value, sub, subColor }: { label: string; value: string | number; sub: string; subColor?: string }) {
  return (
    <div className="card" style={{ flex: '1 1 150px' }}>
      <div style={{ fontSize: 11, color: '#999', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600, marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 26, fontWeight: 700, color: '#0A0A0A', letterSpacing: -0.5 }}>{value}</div>
      <div style={{ fontSize: 11, marginTop: 4, fontWeight: 500, color: subColor || '#888' }}>{sub}</div>
    </div>
  );
}

// ── VESSEL CARD ───────────────────────────────────────────────
function VesselCard({ vessel, onClick }: { vessel: VesselSummary; onClick: () => void }) {
  const r = vessel.latest_reading;
  const statusColor = getStatusColor(vessel.health_status);
  const statusBg    = getStatusBg(vessel.health_status);

  return (
    <div className="card" onClick={onClick} style={{ cursor: 'pointer', transition: 'all 0.15s' }}
      onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = '#E85D00'; (e.currentTarget as HTMLElement).style.boxShadow = '0 4px 16px rgba(232,93,0,.12)'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = '#E8E8E8'; (e.currentTarget as HTMLElement).style.boxShadow = '0 1px 3px rgba(0,0,0,.06)'; }}>

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12, gap: 8 }}>
        <div>
          <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 14, fontWeight: 700, color: '#0A0A0A', letterSpacing: -0.2 }}>{vessel.vessel_name}</div>
          <div style={{ fontSize: 11, color: '#AAA', marginTop: 2, fontWeight: 500 }}>{vessel.vessel_id} · {vessel.engine_model}</div>
        </div>
        <span className={`badge badge-${vessel.health_status}`}>{getStatusLabel(vessel.health_status)}</span>
      </div>

      {/* Health bar */}
      <div style={{ background: '#F0F0F0', borderRadius: 99, height: 6, marginBottom: 12, overflow: 'hidden' }}>
        <div style={{ height: 6, borderRadius: 99, width: `${vessel.health_score}%`, background: statusColor, transition: 'width 0.4s' }} />
      </div>

      {/* Parameters grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 10 }}>
        {[
          { key: 'viscosity_cst' as OilParameter, val: r?.viscosity_cst ?? null },
          { key: 'temperature_c' as OilParameter, val: r?.temperature_c ?? null },
          { key: 'tan'           as OilParameter, val: r?.tan ?? null },
          { key: 'fe_ppm'        as OilParameter, val: r?.fe_ppm ?? null },
        ].map(({ key, val }) => {
          const meta = PARAMETER_META.find(m => m.key === key)!;
          const st   = getParamStatus(key, val);
          return (
            <div key={key} style={{ fontSize: 12, color: '#888', fontWeight: 500 }}>
              {meta.label}{' '}
              <span style={{ color: getParamColor(st), fontWeight: 700 }}>
                {formatParamValue(key, val)}
              </span>
            </div>
          );
        })}
      </div>

      <span style={{ fontSize: 11, borderRadius: 6, padding: '4px 10px', fontWeight: 600, display: 'inline-block', border: '1px solid', background: statusBg, color: statusColor, borderColor: statusColor + '50' }}>
        {vessel.health_status === 'replace'
          ? `⚠ Replace within ${vessel.days_to_replacement} days`
          : vessel.health_status === 'watch'
          ? `Monitor — est. ${vessel.days_to_replacement} days remaining`
          : `Healthy — ${vessel.days_to_replacement} days remaining`}
      </span>
    </div>
  );
}

// ── VESSEL DETAIL ─────────────────────────────────────────────
function VesselDetail({ vessel, onBack }: { vessel: VesselSummary; onBack: () => void }) {
  const r = vessel.latest_reading;
  const allParams = PARAMETER_META.filter(m => m.key !== 'engine_hours');

  return (
    <div>
      <button onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'transparent', border: 'none', cursor: 'pointer', fontSize: 13, color: '#E85D00', fontWeight: 600, marginBottom: 16, padding: 0 }}>
        ← Back to all vessels
      </button>

      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 18, fontWeight: 700, color: '#0A0A0A', letterSpacing: -0.3 }}>{vessel.vessel_name}</div>
            <div style={{ fontSize: 12, color: '#AAA', marginTop: 3, fontWeight: 500 }}>{vessel.vessel_id} · {vessel.vessel_type} · {vessel.engine_model}</div>
          </div>
          <span className={`badge badge-${vessel.health_status}`} style={{ fontSize: 13 }}>{getStatusLabel(vessel.health_status)}</span>
        </div>

        <div style={{ background: '#F0F0F0', borderRadius: 99, height: 7, marginBottom: 10, overflow: 'hidden' }}>
          <div style={{ height: 7, borderRadius: 99, width: `${vessel.health_score}%`, background: getStatusColor(vessel.health_status) }} />
        </div>
        <div style={{ fontSize: 12, color: '#888', marginBottom: 16, fontWeight: 500 }}>
          Oil health score: <strong style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 16, color: getStatusColor(vessel.health_status) }}>{vessel.health_score} / 100</strong>
          &nbsp;·&nbsp; Estimated <strong>{vessel.days_to_replacement} days</strong> remaining
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
          {allParams.map(meta => {
            const val = r ? (r as any)[meta.key] as number | null : null;
            const st  = getParamStatus(meta.key, val);
            return (
              <div key={meta.key} style={{ background: '#FAFAFA', border: '1px solid #E8E8E8', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, color: '#AAA', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, marginBottom: 5 }}>{meta.label}</div>
                <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 20, fontWeight: 700, color: getParamColor(st) }}>{formatParamValue(meta.key, val)}</div>
                <div style={{ fontSize: 11, color: '#BBB', marginTop: 3 }}>
                  {meta.direction === 'up' ? `Threshold: ${meta.replaceThreshold} ${meta.unit}` : `Threshold: < ${meta.replaceThreshold}`}
                </div>
              </div>
            );
          })}
          {r && (
            <div style={{ background: '#FAFAFA', border: '1px solid #E8E8E8', borderRadius: 10, padding: '12px 14px' }}>
              <div style={{ fontSize: 11, color: '#AAA', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700, marginBottom: 5 }}>Engine hours</div>
              <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 20, fontWeight: 700, color: '#0A0A0A' }}>{r.engine_hours.toLocaleString()}</div>
              <div style={{ fontSize: 11, color: '#BBB', marginTop: 3 }}>Since last oil change</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── SHAP PANEL ────────────────────────────────────────────────
function ShapPanel({ vessel }: { vessel: VesselSummary | null }) {
  if (!vessel) return null;
  return (
    <div className="card">
      <div className="card-title">Why is {vessel.vessel_id} flagged? — model explanation</div>
      {vessel.shap_values.map(sv => (
        <div key={sv.feature} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
          <div style={{ fontSize: 12, color: '#555', width: 130, flexShrink: 0, fontWeight: 500 }}>{sv.label}</div>
          <div style={{ flex: 1, background: '#F0F0F0', borderRadius: 99, height: 6 }}>
            <div style={{ height: 6, borderRadius: 99, background: '#E85D00', width: `${sv.value * 100}%` }} />
          </div>
          <div style={{ fontSize: 11, color: '#AAA', width: 32, textAlign: 'right', fontWeight: 600 }}>{sv.value.toFixed(2)}</div>
        </div>
      ))}
    </div>
  );
}

// ── MULTI-METRIC CHART ────────────────────────────────────────
const METRIC_OPTIONS: { key: OilParameter; label: string }[] = [
  { key: 'viscosity_cst', label: 'Viscosity' },
  { key: 'tan',           label: 'Total Acid No.' },
  { key: 'fe_ppm',        label: 'Fe particles' },
  { key: 'temperature_c', label: 'Temperature' },
  { key: 'cu_ppm',        label: 'Cu particles' },
  { key: 'base_number',   label: 'Base Number' },
];

function MultiMetricChart({ vessel }: { vessel: VesselSummary | null }) {
  const [selectedMetric, setSelectedMetric] = useState<OilParameter>('viscosity_cst');
  if (!vessel || !vessel.latest_reading) return null;

  const r    = vessel.latest_reading;
  const val  = (r as any)[selectedMetric] as number | null;
  const meta = PARAMETER_META.find(m => m.key === selectedMetric)!;
  const data = generateTrendData(val ?? 75, 14, meta.direction === 'up' ? 'up' : 'down');

  return (
    <div className="card" style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
        <div className="card-title" style={{ marginBottom: 0 }}>Parameter trend — {vessel.vessel_name}</div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {METRIC_OPTIONS.map(m => (
            <button key={m.key} onClick={() => setSelectedMetric(m.key)}
              style={{ padding: '5px 12px', borderRadius: 99, fontSize: 11, fontWeight: 600, border: '1px solid', cursor: 'pointer', transition: 'all 0.12s',
                background: selectedMetric === m.key ? '#0A0A0A' : '#fff',
                color:      selectedMetric === m.key ? '#fff' : '#666',
                borderColor:selectedMetric === m.key ? '#0A0A0A' : '#D5D5D5',
              }}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: 11, color: '#AAA', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Current {meta.label}</div>
          <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 24, fontWeight: 700, color: getParamColor(getParamStatus(selectedMetric, val)) }}>
            {formatParamValue(selectedMetric, val)}
          </div>
        </div>
        <div style={{ borderLeft: '1px solid #E8E8E8', paddingLeft: 16 }}>
          <div style={{ fontSize: 11, color: '#AAA', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Watch threshold</div>
          <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 16, fontWeight: 700, color: '#E85D00' }}>
            {meta.direction === 'up' ? '>' : '<'} {meta.watchThreshold} {meta.unit}
          </div>
        </div>
        <div style={{ borderLeft: '1px solid #E8E8E8', paddingLeft: 16 }}>
          <div style={{ fontSize: 11, color: '#AAA', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>Replace threshold</div>
          <div style={{ fontFamily: "'Space Grotesk',sans-serif", fontSize: 16, fontWeight: 700, color: '#E24B4A' }}>
            {meta.direction === 'up' ? '>' : '<'} {meta.replaceThreshold} {meta.unit}
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%"  stopColor="#E85D00" stopOpacity={0.15}/>
              <stop offset="95%" stopColor="#E85D00" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#BBB' }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fontSize: 10, fill: '#BBB' }} axisLine={false} tickLine={false} width={40} />
          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E8E8E8', boxShadow: '0 4px 12px rgba(0,0,0,.08)' }} />
          <ReferenceLine y={meta.watchThreshold}   stroke="#E85D00" strokeDasharray="4 3" strokeWidth={1} label={{ value: 'Watch', position: 'right', fontSize: 9, fill: '#E85D00' }} />
          <ReferenceLine y={meta.replaceThreshold} stroke="#E24B4A" strokeDasharray="4 3" strokeWidth={1} label={{ value: 'Replace', position: 'right', fontSize: 9, fill: '#E24B4A' }} />
          <Area type="monotone" dataKey="value" stroke="#E85D00" strokeWidth={2} fill="url(#chartGrad)" dot={false}
            strokeDasharray={((d: any) => d.forecast ? '5 3' : '0') as any} />
        </AreaChart>
      </ResponsiveContainer>

      <div style={{ display: 'flex', gap: 14, marginTop: 6 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#666' }}>
          <div style={{ width: 20, height: 2, background: '#E85D00', borderRadius: 1 }} /> Actual
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#666' }}>
          <div style={{ width: 20, height: 2, background: '#E85D00', borderRadius: 1, opacity: 0.5, backgroundImage: 'repeating-linear-gradient(90deg, #E85D00 0,#E85D00 5px,transparent 5px,transparent 8px)' }} /> Forecast
        </div>
      </div>
    </div>
  );
}

// ── SCENARIO COLOR MAP ─────────────────────────────────────────
const SC_COLORS: Record<string, string> = { a: '#1D9E75', b: '#378ADD', c: '#E24B4A' };

// ── DASHBOARD PAGE ────────────────────────────────────────────
export default function Dashboard() {
  const { dashboardStats, vessels } = useScenarioStore();
  const [selectedVessel, setSelectedVessel] = useState<VesselSummary | null>(null);
  const scColor = SC_COLORS[dashboardStats.active_scenario_id] || '#1D9E75';
  const primaryVessel = selectedVessel || vessels.find(v => v.health_status === 'replace') || vessels[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <TopBar title="Dashboard" badge={`Live — ${dashboardStats.vessels_monitored} vessels`} />
      <div style={{ flex: 1, padding: 24, overflowY: 'auto' }}>

        <CostTicker target={dashboardStats.cost_avoidance} scenarioLabel={dashboardStats.active_scenario_label} scenarioColor={scColor} />

        {/* Stat cards */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <StatCard label="Vessels monitored" value={dashboardStats.vessels_monitored} sub="All online" subColor="#1D9E75" />
          <StatCard label="Active alerts" value={dashboardStats.active_alerts} sub={dashboardStats.alert_breakdown} subColor="#E85D00" />
          <StatCard label="False alarms suppressed" value={dashboardStats.false_alarms_suppressed} sub={dashboardStats.false_alarm_note} subColor="#378ADD" />
          <StatCard label="Avg oil health score" value={dashboardStats.avg_health_score} sub={dashboardStats.health_score_note} subColor="#E85D00" />
        </div>

        {/* Vessel cards or detail */}
        {selectedVessel ? (
          <VesselDetail vessel={selectedVessel} onBack={() => setSelectedVessel(null)} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: 14, marginBottom: 20 }}>
            {vessels.map(v => <VesselCard key={v.vessel_id} vessel={v} onClick={() => setSelectedVessel(v)} />)}
          </div>
        )}

        {/* Multi-metric chart */}
        <MultiMetricChart vessel={primaryVessel} />

        {/* SHAP panel */}
        <ShapPanel vessel={primaryVessel} />
      </div>
    </div>
  );
}
