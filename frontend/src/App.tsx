import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';
import { useAuthStore, useUIStore } from './store';
import { Sidebar } from './components/layout/Sidebar';
import { AIChatbot } from './components/AIChatbot';
import './styles/global.css';

// Lazy load all pages
const Login      = lazy(() => import('./pages/Login/Login'));
const Dashboard  = lazy(() => import('./pages/Dashboard/Dashboard'));
const Alerts     = lazy(() => import('./pages/Alerts/Alerts'));
const Sensor     = lazy(() => import('./pages/Sensor/Sensor'));
const Historical = lazy(() => import('./pages/Historical/Historical'));
const CSVFiles   = lazy(() => import('./pages/CSVFiles/CSVFiles'));
const Upload     = lazy(() => import('./pages/Upload/Upload'));
const Models     = lazy(() => import('./pages/Models/Models'));
const Scenarios  = lazy(() => import('./pages/Scenarios/Scenarios'));
const Profile    = lazy(() => import('./pages/Profile/Profile'));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30000, refetchOnWindowFocus: false } }
});

// ── Protected layout ──────────────────────────────────────────
const AppLayout: React.FC = () => {
  const { sidebarCollapsed } = useUIStore();
  const { notifyChat } = useUIStore();

  // Proactive AI notification after 3s
  useEffect(() => {
    const t = setTimeout(() => notifyChat(), 3000);
    return () => clearTimeout(t);
  }, []);

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar />
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <AIChatbot />
    </div>
  );
};

// ── Auth guard ────────────────────────────────────────────────
const RequireAuth: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <AppLayout />;
};

function PageLoader() {
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 32, height: 32, border: '3px solid #E8E8E8', borderTopColor: '#E85D00', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
    </div>
  );
}

// ── App ────────────────────────────────────────────────────────
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Suspense fallback={null}><Login /></Suspense>} />
          <Route element={<RequireAuth />}>
            <Route path="/"           element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard"  element={<Dashboard />} />
            <Route path="/alerts"     element={<Alerts />} />
            <Route path="/sensor"     element={<Sensor />} />
            <Route path="/historical" element={<Historical />} />
            <Route path="/csv-files"  element={<CSVFiles />} />
            <Route path="/upload"     element={<Upload />} />
            <Route path="/models"     element={<Models />} />
            <Route path="/scenarios"  element={<Scenarios />} />
            <Route path="/profile"    element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
