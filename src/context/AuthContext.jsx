import React, { createContext, useContext, useState, useEffect } from 'react';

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
    return saved ? JSON.parse(saved) : DEFAULT_USERS.customer; // Logged in as customer by default for smooth demo
  });

  const [toastMessage, setToastMessage] = useState(null);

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

  const login = (role = 'customer', customData = {}) => {
    const base = DEFAULT_USERS[role] || DEFAULT_USERS.customer;
    const loggedUser = { ...base, ...customData };
    setUser(loggedUser);
    showToast(`Signed in successfully as ${loggedUser.name} (${role})`);
    return loggedUser;
  };

  const register = (userData) => {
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
    showToast(`Account created! Welcome to PartsBondhu, ${newUser.name}`);
    return newUser;
  };

  const logout = () => {
    setUser(null);
    showToast('You have been logged out.');
  };

  const switchRole = (role) => {
    if (DEFAULT_USERS[role]) {
      setUser(DEFAULT_USERS[role]);
      showToast(`Switched view to ${role.replace('_', ' ').toUpperCase()}`);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        switchRole,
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
