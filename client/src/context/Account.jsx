import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AccountContext } from './useAccount';
import { initialUser, live, request, saveUser } from '../services/session';

export default function Account({ children }) {
  const [user, setUser] = useState(initialUser);
  const [loading, setLoading] = useState(live);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    request('/auth/me', { signal: controller.signal })
      .then((result) => setUser(result.user))
      .catch((err) => {
        if (err.status === 401) saveUser(null);
        else if (!controller.signal.aborted) setError('Could not check your account. Please log in again.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  function signIn(profile) {
    saveUser(profile);
    setUser(profile);
    setError('');
    navigate('/', { replace: true });
  }

  const endSession = useCallback((message = '') => {
    saveUser(null);
    setUser(null);
    setError(message);
    navigate('/login', { replace: true });
  }, [navigate]);

  async function logout() {
    setSigningOut(true);
    try {
      if (live) await request('/auth/logout', { method: 'POST' });
      endSession();
    } catch {
      setError('Logout failed. Please check your connection and try again.');
    } finally {
      setSigningOut(false);
    }
  }

  if (loading) return <p role="status" className="loading">Opening your workspace…</p>;

  return (
    <AccountContext.Provider value={{ user, signIn, logout, endSession, signingOut }}>
      {error && <div className="error global-error" role="alert">{error}
        <button onClick={() => setError('')}>Dismiss</button></div>}
      {children}
    </AccountContext.Provider>
  );
}
