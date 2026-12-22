import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../services/apiClient';

const AuthContext = createContext();

const DEFAULT_USERS = {
  customer: {
    id: 'user-001',
    name: 'Tarek Mahmud',
    email: 'tarek@partsbondhu.com',
    phone: '+880 1711-223344',
    role: 'customer',
    avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    location: 'Mirpur DOHS, Dhaka',
    ordersCount: 8,
    savedAddresses: [
      { id: 'addr-1', title: 'Home', address: 'House 14, Road 5, Mirpur DOHS, Dhaka-1216', phone: '+880 1711-223344', isDefault: true },
      { id: 'addr-2', title: 'Garage / Workshop', address: 'Plot 32, Section 10, Mirpur, Dhaka', phone: '+880 1711-223344', isDefault: false }
    ]
  },
  merchant: {
    id: 'user-002',
    name: 'Haji Rafiqul Islam',
    shopName: 'Bhai Bhai Motors & Spare Hub',
    shopId: 'shop-1',
    email: 'rafiqul@bhaibhaimotors.com',
    phone: '+880 1712-445566',
    role: 'merchant',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
    location: 'Bangshal, Dhaka',
    rating: 4.8,
    isVerified: true
  },
  individual_seller: {
    id: 'user-003',
    name: 'Shahed Ali',
    email: 'shahed.spares@gmail.com',
    phone: '+880 1918-776655',
    role: 'individual_seller',
    avatar: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=200&q=80',
    location: 'Dholairkhal, Dhaka',
    activeListings: 6,
    isVerified: true
  },
  garage_owner: {
    id: 'user-004',
    name: 'Mahmudul Hasan',
    email: 'garage@partsbondhu.com',
    phone: '+880 1720-112233',
    role: 'garage_owner',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    location: 'Mirpur 10, Dhaka',
    garageId: 'gar-dhaka-01',
    garageName: 'Apex Moto & Auto Precision Garage',
    isVerified: true,
  },
  mechanic: {
    id: 'user-005',
    name: 'Ustad Abdul Karim',
    email: 'karim.mechanic@partsbondhu.com',
    phone: '+880 1721-334455',
    role: 'mechanic',
    avatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
    location: 'Mirpur, Dhaka',
    mechanicId: 'mech-dhaka-01',
    isVerified: true,
  },
  admin: {
    id: 'admin-001',
    name: 'System Administrator',
    email: 'admin@partsbondhu.com',
    phone: '+880 1800-000000',
    role: 'admin',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    location: 'Headquarters, Gulshan 2, Dhaka'
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('partsbondhu_user');
    return saved ? JSON.parse(saved) : DEFAULT_USERS.customer;
  });

  const [authSource, setAuthSource] = useState(() => (getStoredToken() ? 'api' : 'demo'));
  const [toastMessage, setToastMessage] = useState(null);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) return null;
    try {
      const res = await apiRequest('/auth/me');
      if (res?.data?.user) {
        setUser((prev) => ({ ...(prev || {}), ...res.data.user }));
        setAuthSource('api');
        return res.data.user;
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        setStoredToken(null);
        setAuthSource('demo');
        if (err.status === 403) setUser(null);
      }
    }
    return null;
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (user) {
      localStorage.setItem('partsbondhu_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('partsbondhu_user');
    }
  }, [user]);

  const showToast = (message, type = 'success') => {
    setToastMessage({ message, type, id: Date.now() });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const login = async (role = 'customer', customData = {}) => {
    const identifier = (customData.identifier || customData.email || DEFAULT_USERS[role]?.email || '').trim();
    const password = customData.password || 'password123';

    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: { identifier, password },
      });
      if (res?.data?.token && res?.data?.user) {
        setStoredToken(res.data.token);
        const mergedUser = {
          ...(DEFAULT_USERS[res.data.user.role] || {}),
          ...res.data.user,
        };
        setUser(mergedUser);
        setAuthSource('api');
        showToast(`Signed in as ${mergedUser.name} (${mergedUser.role.replace('_', ' ')})`);
        return mergedUser;
      }
    } catch (err) {
      if (!err.isNetworkError) {
        showToast(err.message || 'Invalid credentials', 'error');
        throw err;
      }
    }

    // Offline Demo Fallback when Express API is unreachable (never simulates super_admin)
    const safeRole = role === 'super_admin' ? 'customer' : role;
    const base = DEFAULT_USERS[safeRole] || DEFAULT_USERS.customer;
    const loggedUser = { ...base, email: identifier || base.email };
    setUser(loggedUser);
    setAuthSource('demo');
    showToast(`Signed in (Offline Demo) as ${loggedUser.name}`);
    return loggedUser;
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
          password: userData.password || 'password123',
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
        showToast(`Account created cleanly! Welcome to PartsBondhu, ${created.name}`);
        return created;
      }
    } catch (err) {
      if (!err.isNetworkError) {
        showToast(err.message || 'Registration failed', 'error');
        throw err;
      }
    }

    const newUser = {
      id: `user-${Date.now()}`,
      name: userData.name || 'New Member',
      email: userData.email,
      phone: userData.phone || '+880 1700-000000',
      role: userData.role || 'customer',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
      location: userData.location || 'Dhaka, Bangladesh',
      shopName: userData.shopName || (userData.role === 'merchant' ? 'My Spare Parts Shop' : undefined),
      ordersCount: 0,
      savedAddresses: []
    };
    setUser(newUser);
    setAuthSource('demo');
    showToast(`Account created (Offline Demo)! Welcome, ${newUser.name}`);
    return newUser;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore offline logout
    }
    setStoredToken(null);
    setAuthSource('demo');
    setUser(null);
    showToast('You have been logged out.');
  };

  const switchRole = (role) => {
    if (DEFAULT_USERS[role]) {
      setStoredToken(null);
      setAuthSource('demo');
      setUser(DEFAULT_USERS[role]);
      showToast(`Switched preview persona to ${role.replace('_', ' ').toUpperCase()}`);
    }
  };

  const updateUserState = (partial) => {
    setUser((prev) => (prev ? { ...prev, ...partial } : prev));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authSource,
        isAuthenticated: !!user,
        isLoggedIn: !!user,
        login,
        register,
        logout,
        switchRole,
        refreshUser,
        updateUserState,
        showToast,
        toastMessage,
        setToastMessage
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
