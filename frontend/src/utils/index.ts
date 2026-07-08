// ─────────────────────────────────────────────────────────────
// ViscQ.ai — Design Tokens & Utilities
// ─────────────────────────────────────────────────────────────

// ── COLOURS ───────────────────────────────────────────────────
export const colors = {
  orange:    '#E85D00',
  orangeLight: '#FFF3EB',
  orangeBorder: '#FFBD94',
  black:     '#0A0A0A',
  navy:      '#1A1A2E',
  white:     '#FFFFFF',
  bg:        '#F7F7F5',
  border:    '#E8E8E8',
  border2:   '#D5D5D5',
  text:      '#2C2C2C',
  muted:     '#666666',
  green:     '#1D9E75',
  greenLight:'#EAF3DE',
  greenDark: '#3B6D11',
  red:       '#E24B4A',
  redLight:  '#FCEBEB',
  redDark:   '#A32D2D',
  amber:     '#E85D00',
  amberLight:'#FFF3EB',
  blue:      '#378ADD',
  blueLight: '#E6F1FB',
  blueDark:  '#185FA5',
};

// ── STATUS HELPERS ────────────────────────────────────────────
import { HealthStatus, OilParameter, ParameterMeta, PARAMETER_META } from '../types';

export function getStatusColor(status: HealthStatus): string {
  switch (status) {
    case 'replace': return colors.red;
    case 'watch':   return colors.amber;
    case 'healthy': return colors.green;
    default:        return colors.muted;
  }
}

export function getStatusBg(status: HealthStatus): string {
  switch (status) {
    case 'replace': return colors.redLight;
    case 'watch':   return colors.amberLight;
    case 'healthy': return colors.greenLight;
    default:        return '#F5F5F5';
  }
}

export function getStatusLabel(status: HealthStatus): string {
  switch (status) {
    case 'replace': return 'Replace';
    case 'watch':   return 'Watch';
    case 'healthy': return 'Healthy';
    default:        return 'Unknown';
  }
}

// ── PARAMETER VALUE STATUS ────────────────────────────────────
export function getParamStatus(
  key: OilParameter,
  value: number | null
): 'ok' | 'warn' | 'bad' | 'unknown' {
  if (value === null) return 'unknown';
  const meta = PARAMETER_META.find(m => m.key === key);
  if (!meta) return 'unknown';

  if (meta.direction === 'up') {
    if (value >= meta.replaceThreshold) return 'bad';
    if (value >= meta.watchThreshold)   return 'warn';
    return 'ok';
  } else {
    // Lower is worse (Base Number)
    if (value <= meta.replaceThreshold) return 'bad';
    if (value <= meta.watchThreshold)   return 'warn';
    return 'ok';
  }
}

export function getParamColor(status: 'ok' | 'warn' | 'bad' | 'unknown'): string {
  switch (status) {
    case 'bad':     return colors.red;
    case 'warn':    return colors.amber;
    case 'ok':      return colors.green;
    default:        return colors.muted;
  }
}

// ── FORMATTERS ────────────────────────────────────────────────
export function formatParamValue(key: OilParameter, value: number | null): string {
  if (value === null) return '—';
  const meta = PARAMETER_META.find(m => m.key === key);
  const unit = meta?.unit || '';

  switch (key) {
    case 'viscosity_cst': return `${value.toFixed(1)} ${unit}`;
    case 'temperature_c': return `${value.toFixed(1)}${unit}`;
    case 'tan':           return value.toFixed(2);
    case 'fe_ppm':        return `${value.toFixed(0)} ${unit}`;
    case 'cu_ppm':        return `${value.toFixed(0)} ${unit}`;
    case 'water_pct':     return `${(value * 100).toFixed(2)}%`;
    case 'base_number':   return value.toFixed(1);
    case 'engine_hours':  return `${value.toFixed(0)} ${unit}`;
    default:              return `${value}`;
  }
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60)   return `${mins} minutes ago`;
  if (mins < 1440) return `${Math.floor(mins / 60)} hours ago`;
  return `${Math.floor(mins / 1440)} days ago`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024)       return `${bytes} B`;
  if (bytes < 1048576)    return `${(bytes/1024).toFixed(0)} KB`;
  return `${(bytes/1048576).toFixed(1)} MB`;
}

// ── CSS CLASS HELPER ──────────────────────────────────────────
export function cx(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

// ── TREND DATA GENERATOR (for charts) ─────────────────────────
export function generateTrendData(
  currentValue: number,
  days = 14,
  direction: 'up' | 'down' | 'stable' = 'up'
) {
  const data = [];
  const now = new Date();
  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const factor = direction === 'up' ? 1 - (i / days) * 0.25
                 : direction === 'down' ? (i / days) * 0.25 + 0.75 : 1;
    const noise = (Math.random() - 0.5) * currentValue * 0.03;
    data.push({
      date: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      value: Math.max(0, currentValue * factor + noise),
      timestamp: date.toISOString(),
    });
  }
  // Add 3-point forecast
  for (let i = 1; i <= 3; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i * 2);
    const factor = direction === 'up' ? 1 + i * 0.05 : direction === 'down' ? 1 - i * 0.05 : 1;
    data.push({
      date: date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      value: currentValue * factor,
      timestamp: date.toISOString(),
      forecast: true,
    });
  }
  return data;
}
