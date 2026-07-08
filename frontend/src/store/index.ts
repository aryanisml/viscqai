// ─────────────────────────────────────────────────────────────
// ViscQ.ai — Global State (Zustand)
// ─────────────────────────────────────────────────────────────

import { create } from 'zustand';
import { User, ScenarioId, VesselSummary, DashboardStats } from '../types';
import { SCENARIOS_DATA } from '../services/mockData';

// ── AUTH STORE ────────────────────────────────────────────────
interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  token: localStorage.getItem('viscqai_token'),
  isAuthenticated: !!localStorage.getItem('viscqai_token'),

  login: (user, token) => {
    localStorage.setItem('viscqai_token', token);
    set({ user, token, isAuthenticated: true });
  },

  logout: () => {
    localStorage.removeItem('viscqai_token');
    set({ user: null, token: null, isAuthenticated: false });
  },
}));

// ── SCENARIO STORE ─────────────────────────────────────────────
interface ScenarioStore {
  activeScenario: ScenarioId;
  pendingScenario: ScenarioId;
  replaySpeed: number;
  dashboardStats: DashboardStats;
  vessels: VesselSummary[];
  costAvoidance: number;

  selectScenario: (id: ScenarioId) => void;
  applyScenario: () => void;
  resetScenario: () => void;
  setReplaySpeed: (speed: number) => void;
}

// Per-scenario dashboard stats
const SCENARIO_STATS: Record<ScenarioId, Partial<DashboardStats>> = {
  a: { active_alerts: 2, alert_breakdown: '1 urgent · 1 watch', false_alarms_suppressed: 1, false_alarm_note: 'Model correctly filtered', avg_health_score: 68, health_score_note: '↓ Down from 74', active_scenario_label: SCENARIOS_DATA.a.label, active_scenario_id: 'a' },
  b: { active_alerts: 0, alert_breakdown: 'All alerts suppressed', false_alarms_suppressed: 2, false_alarm_note: '2 false alarms caught', avg_health_score: 74, health_score_note: '↑ All vessels stable', active_scenario_label: SCENARIOS_DATA.b.label, active_scenario_id: 'b' },
  c: { active_alerts: 3, alert_breakdown: '2 urgent · 1 watch', false_alarms_suppressed: 0, false_alarm_note: 'No suppression this run', avg_health_score: 41, health_score_note: '↓ Critical — all vessels degraded', active_scenario_label: SCENARIOS_DATA.c.label, active_scenario_id: 'c' },
};

const BASE_STATS: DashboardStats = {
  vessels_monitored: 3,
  active_alerts: 2,
  alert_breakdown: '1 urgent · 1 watch',
  false_alarms_suppressed: 1,
  false_alarm_note: 'Model correctly filtered',
  avg_health_score: 68,
  health_score_note: '↓ Down from 74',
  cost_avoidance: 126000,
  active_scenario_label: SCENARIOS_DATA.a.label,
  active_scenario_id: 'a',
};

// Per-scenario vessel data
import { MOCK_VESSELS_A } from '../services/mockData';

const SCENARIO_VESSELS: Record<ScenarioId, VesselSummary[]> = {
  a: MOCK_VESSELS_A,
  b: MOCK_VESSELS_A.map((v, i) => ({
    ...v,
    health_status: i === 0 ? 'healthy' : i === 1 ? 'watch' : 'healthy',
    health_score: i === 0 ? 79 : i === 1 ? 68 : 91,
    days_to_replacement: i === 0 ? 32 : i === 1 ? 21 : 54,
    replacement_within_14d: false,
  })),
  c: MOCK_VESSELS_A.map((v, i) => ({
    ...v,
    health_status: i === 2 ? 'watch' : 'replace',
    health_score: i === 0 ? 18 : i === 1 ? 29 : 55,
    days_to_replacement: i === 0 ? 2 : i === 1 ? 3 : 14,
    replacement_within_14d: true,
  })),
};

export const useScenarioStore = create<ScenarioStore>((set, get) => ({
  activeScenario: 'a',
  pendingScenario: 'a',
  replaySpeed: 1,
  dashboardStats: BASE_STATS,
  vessels: MOCK_VESSELS_A,
  costAvoidance: 126000,

  selectScenario: (id) => set({ pendingScenario: id }),

  applyScenario: () => {
    const { pendingScenario } = get();
    const stats = { ...BASE_STATS, ...SCENARIO_STATS[pendingScenario] };
    set({
      activeScenario: pendingScenario,
      dashboardStats: stats,
      vessels: SCENARIO_VESSELS[pendingScenario],
    });
  },

  resetScenario: () => {
    set({
      activeScenario: 'a',
      pendingScenario: 'a',
      dashboardStats: BASE_STATS,
      vessels: MOCK_VESSELS_A,
    });
  },

  setReplaySpeed: (speed) => set({ replaySpeed: speed }),
}));

// ── UI STORE ───────────────────────────────────────────────────
interface UIStore {
  sidebarCollapsed: boolean;
  chatOpen: boolean;
  chatHasNew: boolean;
  toggleSidebar: () => void;
  toggleChat: () => void;
  markChatRead: () => void;
  notifyChat: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarCollapsed: false,
  chatOpen: false,
  chatHasNew: false,

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen, chatHasNew: false })),
  markChatRead: () => set({ chatHasNew: false }),
  notifyChat: () => set({ chatHasNew: true }),
}));
