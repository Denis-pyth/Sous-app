import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './hooks/useAuth';
import { Layout } from './components/Layout';
import { HomeOverview } from './pages/HomeOverview';
import { Home as JournalPage } from './pages/Home';
import { Capture } from './pages/Capture';
import { Reports } from './pages/Reports';
import { Reminders } from './pages/Reminders';
import { Settings } from './pages/Settings';
import { Auth } from './pages/Auth';
import { Privacy } from './pages/Privacy';
import { Terms } from './pages/Terms';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Dedicated Split-Layout Auth Route */}
          <Route path="/auth" element={<Auth />} />
          <Route path="/login" element={<Navigate to="/auth" replace />} />

          {/* Public Legal Routes (Unauthenticated for OAuth Verification) */}
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />

          {/* Main SEKH Application Shell */}
          <Route element={<Layout />}>
            <Route index element={<HomeOverview />} />
            <Route path="capture" element={<Capture />} />
            <Route path="journal" element={<JournalPage />} />
            <Route path="reports" element={<Reports />} />
            <Route path="reminders" element={<Reminders />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
