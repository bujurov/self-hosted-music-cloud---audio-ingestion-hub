import { useEffect, useState } from 'react';
import { User } from '../types';

export function useAuthSession() {
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('auracloud_token'));
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthChecking, setIsAuthChecking] = useState(() => Boolean(localStorage.getItem('auracloud_token')));

  useEffect(() => {
    if (!authToken) {
      setIsAuthChecking(false);
      return;
    }
    let isActive = true;
    const loadCurrentUser = async () => {
      try {
        const response = await fetch('/api/v1/auth/me', { headers: { Authorization: `Bearer ${authToken}` } });
        if (!isActive) return;
        if (response.ok) {
          const data = await response.json();
          setCurrentUser(data.user);
          localStorage.setItem('auracloud_user', JSON.stringify(data.user));
        } else {
          localStorage.removeItem('auracloud_token');
          setAuthToken(null);
          setCurrentUser(null);
        }
      } catch {
        const cachedUser = localStorage.getItem('auracloud_user');
        if (cachedUser) {
          try { setCurrentUser(JSON.parse(cachedUser) as User); }
          catch {
            localStorage.removeItem('auracloud_user');
            localStorage.removeItem('auracloud_token');
            setAuthToken(null);
            setCurrentUser(null);
          }
        } else {
          localStorage.removeItem('auracloud_token');
          setAuthToken(null);
          setCurrentUser(null);
        }
      } finally {
        if (isActive) setIsAuthChecking(false);
      }
    };
    void loadCurrentUser();
    return () => { isActive = false; };
  }, [authToken]);

  return { authToken, setAuthToken, currentUser, setCurrentUser, isAuthChecking };
}
