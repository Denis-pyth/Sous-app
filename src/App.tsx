import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Capture } from './pages/Capture';
import { Settings } from './pages/Settings';
import { FindNearby } from './pages/FindNearby';
import { AuthGate } from './components/AuthGate';

export default function App() {
  const { user, loading, signInAnonymously } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <AuthGate onGetStarted={signInAnonymously} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="capture" element={<Capture />} />
          <Route path="nearby" element={<FindNearby />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
