import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/apiClient';

const AuthContext = createContext();

function readInitialAuthenticatedUser() {
  try {
    const token = getStoredToken();
    if (!token) {
      // Never hydrate a cached user or demo persona without a real JWT token
      localStorage.removeItem('partsbondhu_user');
      return null;
    }
    const saved = localStorage.getItem('partsbondhu_user');
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' && parsed.id ? parsed : null;
  } catch {
    localStorage.removeItem('partsbondhu_user');
    return null;
  }
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readInitialAuthenticatedUser);
  const [authSource, setAuthSource] = useState(() => (getStoredToken() ? 'api' : 'guest'));
  const [authChecked, setAuthChecked] = useState(() => !getStoredToken());
  const [toastMessage, setToastMessage] = useState(null);

  const clearAuthState = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem('partsbondhu_user');
    setUser(null);
    setAuthSource('guest');
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      clearAuthState();
      setAuthChecked(true);
      return null;
    }
    try {
      const res = await apiRequest('/auth/me');
      if (res?.data?.user) {
        setUser(res.data.user);
        setAuthSource('api');
        return res.data.user;
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        clearAuthState();
      }
    } finally {
      setAuthChecked(true);
    }
    return null;
  }, [clearAuthState]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (user && getStoredToken()) {
      localStorage.setItem('partsbondhu_user', JSON.stringify(user));
    } else if (!user) {
      localStorage.removeItem('partsbondhu_user');
    }
  }, [user]);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type, id: Date.now() });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const login = async (_role = 'customer', customData = {}) => {
    const identifier = String(customData.identifier || customData.email || '').trim();
    const password = String(customData.password || '');

    if (!identifier || !password) {
      const err = new Error('Please enter your email/phone and password.');
      showToast(err.message, 'error');
      throw err;
    }

    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      if (res?.data?.token && res?.data?.user) {
        setStoredToken(res.data.token);
        setUser(res.data.user);
        setAuthSource('api');
        setAuthChecked(true);
        showToast(`Signed in as ${res.data.user.name} (${res.data.user.role.replace('_', ' ')})`);
        return res.data.user;
      }
      throw new Error('Unexpected login response from server.');
    } catch (err) {
      showToast(
        err.isNetworkError
          ? 'Unable to reach the authentication server. Please try again.'
          : err.message || 'Invalid credentials',
        'error'
      );
      throw err;
    }
  };

  const register = async (userData) => {
    try {
      let body;
      if (userData.avatarFile) {
        const fd = new FormData();
        fd.append('name', userData.name || '');
        fd.append('email', userData.email || '');
        if (userData.phone) fd.append('phone', userData.phone);
        fd.append('password', userData.password || '');
        if (userData.confirmPassword !== undefined) fd.append('confirmPassword', userData.confirmPassword);
        fd.append('role', userData.role || 'customer');
        if (userData.shopName) fd.append('shopName', userData.shopName);
        fd.append('location', userData.location || 'Dhaka, Bangladesh');
        if (userData.address) fd.append('address', userData.address);
        fd.append('avatar', userData.avatarFile);
        body = fd;
      } else {
        body = {
          name: userData.name,
          email: userData.email,
          phone: userData.phone,
          password: userData.password,
          confirmPassword: userData.confirmPassword,
          role: userData.role || 'customer',
          shopName: userData.shopName,
          location: userData.location || 'Dhaka, Bangladesh',
          address: userData.address || undefined,
        };
      }

      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body,
      });
      if (res?.data?.token && res?.data?.user) {
        setStoredToken(res.data.token);
        const created = res.data.user;
        setUser(created);
        setAuthSource('api');
        setAuthChecked(true);
        showToast(`Account created cleanly! Welcome to PartsBondhu, ${created.name}`);
        return created;
      }
      throw new Error('Unexpected registration response from server.');
    } catch (err) {
      showToast(
        err.isNetworkError
          ? 'Unable to reach the registration server. Please try again.'
          : err.message || 'Registration failed',
        'error'
      );
      throw err;
    }
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // always clear local session even if server logout fails
    }
    clearAuthState();
    setAuthChecked(true);
    showToast('You have been logged out.');
  };

  // Persona auto-impersonation disabled for production security.
  const switchRole = () => {
    showToast('Please sign in with valid account credentials to access a role dashboard.', 'error');
  };

  const updateUserState = (partial) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  };

  const isAuthenticated = Boolean(user && getStoredToken() && authSource === 'api');

  return (
    <AuthContext.Provider
      value={{
        user,
        authSource,
        authChecked,
        isAuthenticated,
        isLoggedIn: isAuthenticated,
        login,
        register,
        logout,
        switchRole,
        refreshUser,
        updateUserState,
        showToast,
        toastMessage,
        setToastMessage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
