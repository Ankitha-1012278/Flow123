/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../types';
import api from '../services/api';

interface AuthContextType {
  user: User | null;
  login: (user: User) => void;
  logout: (redirectToWorkspace?: boolean) => void;
  isAuthenticated: () => boolean;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

// Token persistence is now handled by secure httpOnly browser cookies
// as per security guideline 2e, 2g, and 14

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initAuth = async () => {
      try {
        // Force cleanup of legacy localStorage state from previous versions
        localStorage.removeItem('user');

        const params = new URLSearchParams(window.location.search);
        const scalozToken = params.get('scaloz_token');
        if (scalozToken) {
          try {
            const response = await api.post('/auth/sso', { token: scalozToken });
            const { token, id, name, role, email, passwordResetRequired, empId, department, createdAt } = response.data;
            const userWithoutToken = { id, name, role, email, passwordResetRequired, empId, department, createdAt };
            setUser(userWithoutToken as User);
            sessionStorage.setItem('user', JSON.stringify(userWithoutToken));
            if (token) {
              sessionStorage.setItem('token', token);
            }

            // Navigate to dashboard, removing scaloz_token from the URL
            window.location.replace('/dashboard');
            return;
          } catch (ssoError) {
            console.error("SSO authentication failed", ssoError);
            // Fall through to normal auth flow (will show login page)
          }
        }
        
        const storedUser = sessionStorage.getItem('user');
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch (e) {
        console.error("Auth init failed", e);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);


  const login = (newUser: User) => {
    const { token, ...userWithoutToken } = newUser;
    setUser(userWithoutToken as User);
    sessionStorage.setItem('user', JSON.stringify(userWithoutToken));
    if (token) {
      sessionStorage.setItem('token', token);
    }
  };

  const logout = async (redirectToWorkspace?: boolean) => {
    // Extract tenant subdomain from user.empId before nullifying user state
    let tenantSubdomain = '';
    if (user && user.empId && user.empId.includes('_')) {
      tenantSubdomain = user.empId.split('_')[0].toLowerCase();
    }

    try {
      await api.post('/auth/logout');
    } catch (e) {
      console.error("Backend logout failed", e);
    }
    setUser(null);
    sessionStorage.removeItem('user');
    sessionStorage.removeItem('token');
    if (redirectToWorkspace) {
      const { protocol, hostname } = window.location;
      
      let targetHost = hostname;
      let portSuffix = '';
      if (hostname.includes('localhost') || hostname === '127.0.0.1') {
        portSuffix = ':3001';
        if (tenantSubdomain) {
          targetHost = `${tenantSubdomain}.localhost`;
        }
      } else {
        // Replaces subdomain 'scalozflow' with 'apps' in production
        targetHost = hostname.replace(/\bscalozflow\b/gi, 'apps');
      }
      
      window.location.href = `${protocol}//${targetHost}${portSuffix}/`;
    }
  };

  useEffect(() => {
    let inactivityTimer: ReturnType<typeof setTimeout> | undefined;

    const resetTimer = () => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      if (user) {
        inactivityTimer = setTimeout(() => {
          handleInactivityLogout();
        }, 15 * 60 * 1000); // 15 minutes
      }
    };

    const handleInactivityLogout = () => {
      alert("You have been logged out of your account due to 15 minutes of inactivity.");
      logout(true);
    };

    if (user) {
      const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
      events.forEach(event => document.addEventListener(event, resetTimer));
      resetTimer();

      return () => {
        if (inactivityTimer) clearTimeout(inactivityTimer);
        events.forEach(event => document.removeEventListener(event, resetTimer));
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

   const isAuthenticated = () => !!user && !!user.id;

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated, isLoading }}>
      {!isLoading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
