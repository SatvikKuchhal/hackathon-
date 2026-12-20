import React, { useCallback, useEffect, useState } from 'react';
import BrandMark from './components/BrandMark.jsx';
import LandingPage from './components/LandingPage.jsx';
import DemoShowcase from './components/DemoShowcase.jsx';
import VisitorPortal from './components/VisitorPortal.jsx';
import ManagerPortal from './components/ManagerPortal.jsx';
import { api, clearToken, getToken, setToken } from './lib/api.js';

export default function App() {
  const isDemoRoute =
    typeof window !== 'undefined' &&
    window.location.pathname.replace(/\/+$/, '') === '/demo';

  if (isDemoRoute) {
    return <DemoShowcase />;
  }

  return <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      const token = getToken();
      if (!token) {
        setCheckingSession(false);
        return;
      }
      try {
        const res = await api.me();
        if (!cancelled && res?.user) {
          setUser(res.user);
        } else {
          clearToken();
        }
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          clearToken();
        }
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setCheckingSession(false);
      }
    }
    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuthSuccess = useCallback(({ token, user: nextUser }) => {
    if (token) setToken(token);
    setUser(nextUser || null);
  }, []);

  const handleLogout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] flex flex-col items-center justify-center gap-3">
        <BrandMark size="lg" />
        <p className="text-xs font-medium text-ink-500">Opening FieldNote AI...</p>
      </div>
    );
  }

  if (!user) {
    return <LandingPage onAuthSuccess={handleAuthSuccess} />;
  }

  if (user.role === 'manager') {
    return <ManagerPortal user={user} onLogout={handleLogout} />;
  }

  return <VisitorPortal user={user} onLogout={handleLogout} />;
}
