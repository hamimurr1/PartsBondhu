import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search, Heart, ShoppingBag, Menu, X, ChevronDown,
  Store, ShieldCheck, Sparkles, LogOut, Package,
  MapPin, Globe, UserCheck, ArrowRight, User, Bell, CheckCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Logo from '../common/Logo';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi } from '../../services/marketplaceApi';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isRoleMenuOpen, setIsRoleMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [navSearch, setNavSearch] = useState('');

  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, authSource, logout, switchRole } = useAuth();
  const { cartCount, wishlist, language, toggleLanguage, setIsAiOpen } = useMarketplace();

  const userMenuRef = useRef(null);
  const roleMenuRef = useRef(null);
  const notifMenuRef = useRef(null);

  useEffect(() => {
    let active = true;
    marketplaceApi.getPublicSystemStatus()
      .then((res) => {
        if (active && res?.data) {
          setMaintenanceMode(Boolean(res.data.maintenanceMode));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [pathname]);

  useEffect(() => {
    if (!isAuthenticated || authSource !== 'api') {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    let mounted = true;
    const loadNotifs = () => {
      marketplaceApi
        .getNotifications({ limit: 10 })
        .then((res) => {
          if (mounted && res?.data) {
            setNotifications(res.data.notifications || []);
            setUnreadCount(Number(res.data.unreadCount || 0));
          }
        })
        .catch(() => {});
    };
    loadNotifs();
    const timer = setInterval(loadNotifs, 25000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [isAuthenticated, authSource, pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on outside click & route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsUserMenuOpen(false);
    setIsRoleMenuOpen(false);
    setIsNotifOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target)) {
        setIsRoleMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (navSearch.trim()) {
      navigate(`/marketplace?search=${encodeURIComponent(navSearch.trim())}`);
      setNavSearch('');
    }
  };

  // Main Navigation links: single-line guarantees with whitespace-nowrap and flex-shrink-0
  const navLinks = [
    { label: language === 'bn' ? 'হোম' : 'Home', path: '/' },
    { label: language === 'bn' ? 'মার্কেটপ্লেস' : 'Marketplace', path: '/marketplace' },
    { label: language === 'bn' ? 'গ্যারেজ' : 'Garages', path: '/garages' },
    { label: language === 'bn' ? 'মেকানিক' : 'Mechanics', path: '/mechanics' },
    { label: language === 'bn' ? 'ক্যাটাগরি' : 'Categories', path: '/categories' },
    { label: language === 'bn' ? 'দোকান' : 'Find a Shop', path: '/shops' },
    { label: language === 'bn' ? 'বিরল পার্টস' : 'Rare Parts', path: '/rare-parts-request' },
    { label: language === 'bn' ? 'সম্পর্কে' : 'About', path: '/about' },
  ];

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'super_admin') return '/super-admin';
    if (user.role === 'admin') return '/admin-dashboard';
    if (user.role === 'garage_owner') return '/garage-dashboard';
    if (user.role === 'mechanic') return '/mechanic-dashboard';
    if (user.role === 'merchant') return '/merchant-dashboard';
    if (user.role === 'individual_seller') return '/seller-dashboard';
    return '/customer-dashboard';
  };

  const currentRoleLabel = user?.role
    ? user.role.replace('_', ' ').toUpperCase()
    : 'GUEST';

  return (
    <header className="sticky top-0 z-50 w-full select-none font-sans">
      {maintenanceMode && (
        <div className="bg-[#C92A2A] text-white text-[11px] font-semibold px-4 py-1.5 text-center border-b border-white/15">
          Scheduled maintenance mode is currently active on PartsBondhu. Some marketplace actions may be temporarily paused.
        </div>
      )}
      
      {/* =========================================================================
          LAYER 1: ANNOUNCEMENT BAR (Midnight Navy #14213D & Racing Red #C92A2A)
         ========================================================================= */}
      <div className="h-[30px] bg-[#0E172B] border-b border-[#AEBBCB]/15 text-[#AEBBCB] text-[11px] px-4 sm:px-6 lg:px-8 hidden md:block">
        <div className="max-w-[1400px] mx-auto h-full flex items-center justify-between">
          
          {/* Left: Verified Bangladesh Network & Delivery Coverage */}
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-[#F3F5F8] font-medium tracking-tight whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C92A2A] shrink-0" />
              <span>Verified Bangladesh Spare Parts Network</span>
            </span>

            <span className="w-[1px] h-3 bg-[#252D3A]" />

            <span className="flex items-center gap-1 text-[#AEBBCB] font-normal truncate max-w-xs xl:max-w-md">
              <MapPin className="w-3 h-3 text-[#AEBBCB]/70 shrink-0" />
              <span className="truncate">Nationwide 64 Districts Express Delivery</span>
            </span>
          </div>

          {/* Right: Demo Role Switcher & Language Switcher */}
          <div className="flex items-center gap-3 shrink-0">
            
            {/* Quick Demo Persona Dropdown */}
            <div className="relative" ref={roleMenuRef}>
              <button
                onClick={() => setIsRoleMenuOpen(!isRoleMenuOpen)}
                className="h-5 px-2 rounded bg-[#252D3A]/60 hover:bg-[#252D3A] text-[#F3F5F8] border border-[#AEBBCB]/25 transition-all duration-200 flex items-center gap-1 text-[10px] font-semibold tracking-tight"
                title="Switch demo persona for testing dashboards"
              >
                <UserCheck className="w-3 h-3 text-[#C92A2A]" />
                <span className="text-[#AEBBCB]">Role:</span>
                <span className="text-[#C92A2A] font-bold">{currentRoleLabel}</span>
                <ChevronDown className="w-3 h-3 text-[#AEBBCB]" />
              </button>

              <AnimatePresence>
                {isRoleMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.96 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-1.5 w-48 bg-[#14213D] border border-[#AEBBCB]/25 rounded-xl shadow-2xl py-1.5 z-50 text-xs backdrop-blur-2xl"
                  >
                    <div className="px-3 py-1 text-[10px] font-semibold text-[#AEBBCB] uppercase tracking-wider">
                      Switch Demo View
                    </div>

                    <button
                      onClick={() => { switchRole('customer'); setIsRoleMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-[#252D3A]/60 flex items-center justify-between text-xs transition-colors ${
                        user?.role === 'customer' ? 'text-[#C92A2A] font-bold' : 'text-[#F3F5F8]'
                      }`}
                    >
                      <span>Buyer / Garage</span>
                      {user?.role === 'customer' && <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]" />}
                    </button>

                    <button
                      onClick={() => { switchRole('merchant'); setIsRoleMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-[#252D3A]/60 flex items-center justify-between text-xs transition-colors ${
                        user?.role === 'merchant' ? 'text-[#C92A2A] font-bold' : 'text-[#F3F5F8]'
                      }`}
                    >
                      <span>Shop Merchant</span>
                      {user?.role === 'merchant' && <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]" />}
                    </button>

                    <button
                      onClick={() => { switchRole('individual_seller'); setIsRoleMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-[#252D3A]/60 flex items-center justify-between text-xs transition-colors ${
                        user?.role === 'individual_seller' ? 'text-[#C92A2A] font-bold' : 'text-[#F3F5F8]'
                      }`}
                    >
                      <span>Individual Seller</span>
                      {user?.role === 'individual_seller' && <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]" />}
                    </button>

                    <button
                      onClick={() => { switchRole('garage_owner'); setIsRoleMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-[#252D3A]/60 flex items-center justify-between text-xs transition-colors ${
                        user?.role === 'garage_owner' ? 'text-[#C92A2A] font-bold' : 'text-[#F3F5F8]'
                      }`}
                    >
                      <span>Garage Owner</span>
                      {user?.role === 'garage_owner' && <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]" />}
                    </button>

                    <button
                      onClick={() => { switchRole('mechanic'); setIsRoleMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-[#252D3A]/60 flex items-center justify-between text-xs transition-colors ${
                        user?.role === 'mechanic' ? 'text-[#C92A2A] font-bold' : 'text-[#F3F5F8]'
                      }`}
                    >
                      <span>Mechanic</span>
                      {user?.role === 'mechanic' && <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]" />}
                    </button>

                    <button
                      onClick={() => { switchRole('admin'); setIsRoleMenuOpen(false); }}
                      className={`w-full text-left px-3 py-1.5 hover:bg-[#252D3A]/60 flex items-center justify-between text-xs transition-colors ${
                        user?.role === 'admin' ? 'text-[#C92A2A] font-bold' : 'text-[#F3F5F8]'
                      }`}
                    >
                      <span>Platform Admin</span>
                      {user?.role === 'admin' && <span className="w-1.5 h-1.5 rounded-full bg-[#C92A2A]" />}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <span className="w-[1px] h-3 bg-[#252D3A]" />

            {/* Language Switcher */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 text-[#F3F5F8]/80 hover:text-white active:scale-95 transition-all duration-200 cursor-pointer text-[11px] font-medium"
            >
              <Globe className="w-3 h-3 text-[#AEBBCB]" />
              <span className={language === 'en' ? 'text-[#C92A2A] font-bold' : 'text-[#AEBBCB]'}>EN</span>
              <span className="text-white/20">/</span>
              <span className={language === 'bn' ? 'text-[#C92A2A] font-bold' : 'text-[#AEBBCB]'}>বাংলা</span>
            </button>
          </div>

        </div>
      </div>

      {/* =========================================================================
          LAYER 2: MAIN NAVIGATION (Midnight Navy #14213D)
         ========================================================================= */}
      <div className={`transition-colors duration-300 border-b border-[#AEBBCB]/20 ${
        isScrolled 
          ? 'bg-[#14213D]/95 backdrop-blur-2xl shadow-panel' 
          : 'bg-[#14213D] backdrop-blur-md'
      }`}>
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[76px] gap-2 sm:gap-3 xl:gap-4 2xl:gap-6">
            
            {/* LEFT: Premium Brand Logo */}
            <div className="shrink-0 flex items-center">
              <Logo light={true} />
            </div>

            {/* CENTER: Desktop Main Navigation (STRICTLY ONE LINE, NO WRAPPING) */}
            <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1.5 2xl:gap-2.5 whitespace-nowrap shrink-0">
              {navLinks.map((link) => {
                const isActive = pathname === link.path || (link.path !== '/' && pathname.startsWith(`${link.path}/`));
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`relative px-1.5 xl:px-2 2xl:px-2.5 py-1.5 rounded-lg text-[11px] xl:text-xs font-medium tracking-wide whitespace-nowrap shrink-0 transition-all duration-200 ease-out border ${
                      isActive 
                        ? 'bg-[#252D3A]/70 text-[#F3F5F8] font-semibold border-[#C92A2A]/50 shadow-sm' 
                        : 'text-[#AEBBCB] hover:text-white bg-transparent hover:bg-[#252D3A]/40 border-transparent hover:border-[#AEBBCB]/25'
                    }`}
                  >
                    <span>{link.label}</span>
                    {/* Active Navigation Indicator: Racing Red Bottom Line */}
                    {isActive ? (
                      <motion.span
                        layoutId="activeNavIndicator"
                        className="absolute -bottom-1 left-2 right-2 h-[2px] bg-[#C92A2A] rounded-full shadow-[0_0_8px_#C92A2A]"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    ) : null}
                  </Link>
                );
              })}
            </nav>

            {/* RIGHT: Action Group */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              
              {/* 1. Compact Search Field */}
              <form onSubmit={handleSearchSubmit} className="hidden md:flex relative items-center group">
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'পার্টস খুঁজুন...' : 'Search parts...'}
                  value={navSearch}
                  onChange={(e) => setNavSearch(e.target.value)}
                  className="w-24 lg:w-28 xl:w-32 2xl:w-40 h-9 pl-7 pr-6 text-xs rounded-xl bg-[#252D3A] hover:bg-[#323C4D] focus:bg-[#0E172B] text-[#F3F5F8] placeholder:text-[#AEBBCB]/70 border border-[#AEBBCB]/25 hover:border-[#C92A2A]/50 focus:border-[#C92A2A] focus:w-48 transition-all duration-200 outline-none"
                />
                <Search className="w-3.5 h-3.5 text-[#AEBBCB] group-hover:text-white absolute left-2 pointer-events-none transition-colors" />
                {navSearch && (
                  <button
                    type="submit"
                    className="absolute right-1.5 w-6 h-6 rounded-lg bg-[#C92A2A]/20 hover:bg-[#C92A2A] border border-[#C92A2A]/40 text-[#C92A2A] hover:text-white flex items-center justify-center text-[10px] transition-all duration-200 active:scale-95"
                    title="Search"
                  >
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </form>

              {/* 2. AI Search -> Navigate to Dedicated PartsBondhu AI Assistant Workspace */}
              <motion.div whileHover={{ y: -1, scale: 1.02 }} whileTap={{ scale: 0.96 }}>
                <Link
                  to="/ai-assistant"
                  className={`hidden sm:flex items-center gap-1.5 h-9 px-2 xl:px-2.5 rounded-xl border text-xs font-semibold backdrop-blur-sm transition-all duration-200 ease-out group whitespace-nowrap shrink-0 ${
                    pathname === '/ai-assistant'
                      ? 'border-[#C92A2A] bg-[#C92A2A]/20 text-white shadow-sm'
                      : 'border-[#AEBBCB]/30 bg-[#252D3A]/50 hover:bg-[#252D3A] hover:border-[#C92A2A]/60 text-[#F3F5F8] hover:text-white'
                  }`}
                  title="Open PartsBondhu AI Assistant"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C92A2A] group-hover:rotate-12 transition-transform shrink-0" />
                  <span className="font-heading tracking-wide">AI Search</span>
                </Link>
              </motion.div>

              {/* 2.5 Notifications Bell */}
              {isAuthenticated && (
                <div className="relative" ref={notifMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsNotifOpen(!isNotifOpen)}
                    className="h-9 w-9 rounded-xl flex items-center justify-center text-[#F3F5F8] hover:text-[#C92A2A] bg-[#252D3A]/50 hover:bg-[#252D3A] border border-[#AEBBCB]/30 hover:border-[#C92A2A]/50 relative transition-all duration-200 ease-out shrink-0"
                    title="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#C92A2A] text-white text-[10px] font-mono font-bold flex items-center justify-center shadow-sm">
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {isNotifOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#14213D] border border-[#AEBBCB]/25 shadow-2xl z-50 overflow-hidden text-xs"
                      >
                        <div className="px-4 py-2.5 border-b border-[#252D3A] flex items-center justify-between">
                          <span className="font-bold text-white">Notifications ({unreadCount})</span>
                          {unreadCount > 0 && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await marketplaceApi.markAllNotificationsRead();
                                if (res?.data) {
                                  setNotifications(res.data.notifications || []);
                                  setUnreadCount(0);
                                }
                              }}
                              className="text-[11px] text-[#AEBBCB] hover:text-white flex items-center gap-1"
                            >
                              <CheckCheck className="w-3.5 h-3.5" />
                              <span>Mark all read</span>
                            </button>
                          )}
                        </div>
                        <div className="max-h-72 overflow-y-auto divide-y divide-[#252D3A]">
                          {notifications.length > 0 ? (
                            notifications.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={async () => {
                                  if (!n.isRead) {
                                    const res = await marketplaceApi.markNotificationRead(n.id);
                                    if (res?.data) {
                                      setNotifications(res.data.notifications || []);
                                      setUnreadCount(Number(res.data.unreadCount || 0));
                                    }
                                  }
                                  setIsNotifOpen(false);
                                  if (n.linkUrl) navigate(n.linkUrl);
                                }}
                                className={`w-full text-left px-4 py-3 hover:bg-[#1E2B48] transition-colors ${
                                  n.isRead ? 'opacity-70' : 'bg-[#1B2A4A]/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-white truncate">{n.title}</span>
                                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-[#C92A2A] shrink-0" />}
                                </div>
                                <p className="text-[11px] text-[#AEBBCB] mt-0.5 line-clamp-2">{n.message}</p>
                              </button>
                            ))
                          ) : (
                            <div className="px-4 py-6 text-center text-[#AEBBCB]">
                              {authSource === 'api' ? 'No notifications yet.' : 'Sign in with a live account to sync notifications.'}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* 3. Wishlist (Minimal Icon Button) */}
              <motion.div whileHover={{ y: -1, scale: 1.02 }} whileTap={{ scale: 0.96 }}>
                <Link
                  to="/customer-dashboard?tab=wishlist"
                  className="hidden sm:flex h-9 w-9 rounded-xl items-center justify-center text-[#F3F5F8] hover:text-[#C92A2A] bg-[#252D3A]/50 hover:bg-[#252D3A] border border-[#AEBBCB]/30 hover:border-[#C92A2A]/50 relative transition-all duration-200 ease-out shrink-0"
                  title="Wishlist"
                >
                  <Heart className="w-4 h-4" />
                  {wishlist.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C92A2A] text-white text-[10px] font-mono font-bold flex items-center justify-center shadow-sm">
                      {wishlist.length}
                    </span>
                  )}
                </Link>
              </motion.div>

              {/* 4. Shopping Cart */}
              <motion.div whileHover={{ y: -1, scale: 1.02 }} whileTap={{ scale: 0.96 }}>
                <Link
                  to="/cart"
                  className="h-9 w-9 rounded-xl flex items-center justify-center text-[#F3F5F8] hover:text-[#C92A2A] bg-[#252D3A]/50 hover:bg-[#252D3A] border border-[#AEBBCB]/30 hover:border-[#C92A2A]/50 relative transition-all duration-200 ease-out shrink-0"
                  title="Shopping Cart"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C92A2A] text-white text-[10px] font-mono font-bold flex items-center justify-center shadow-sm">
                      {cartCount}
                    </span>
                  )}
                </Link>
              </motion.div>

              {/* 5. User Profile / Auth Action */}
              {isAuthenticated ? (
                <div className="relative" ref={userMenuRef}>
                  <button
                    onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                    className="h-9 px-1.5 sm:px-2 rounded-xl bg-[#252D3A]/50 hover:bg-[#252D3A] border border-[#AEBBCB]/30 hover:border-[#C92A2A]/50 text-[#F3F5F8] flex items-center gap-1 sm:gap-1.5 transition-all duration-200 ease-out shrink-0"
                  >
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="w-6 h-6 rounded-full object-cover ring-1 ring-[#C92A2A] shrink-0"
                    />
                    <span className="hidden xl:block text-xs font-semibold max-w-[65px] truncate">
                      {user.name.split(' ')[0]}
                    </span>
                    <ChevronDown className="w-3 h-3 text-[#AEBBCB]" />
                  </button>

                  {/* Dropdown Menu */}
                  <AnimatePresence>
                    {isUserMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 6, scale: 0.96 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 mt-2 w-56 rounded-2xl bg-[#14213D] border border-[#AEBBCB]/25 shadow-2xl py-2 z-50 divide-y divide-[#252D3A] text-xs backdrop-blur-2xl"
                      >
                        <div className="px-4 py-2.5">
                          <p className="text-[10px] text-[#AEBBCB] uppercase tracking-wider font-semibold">Signed in as</p>
                          <p className="font-bold text-white truncate text-sm mt-0.5">{user.name}</p>
                          <span className="inline-block mt-1 px-2 py-0.5 text-[9px] font-bold uppercase rounded-md bg-[#252D3A] text-[#C92A2A] border border-[#AEBBCB]/20">
                            {user.role?.replace('_', ' ')}
                          </span>
                        </div>

                        <div className="py-1">
                          <Link
                            to={getDashboardPath()}
                            className="flex items-center gap-2.5 px-4 py-2 text-[#F3F5F8] hover:text-white hover:bg-[#252D3A]/60 transition-colors"
                          >
                            <Package className="w-4 h-4 text-[#C92A2A]" />
                            <span>My Dashboard</span>
                          </Link>
                          <Link
                            to="/profile"
                            className="flex items-center gap-2.5 px-4 py-2 text-[#F3F5F8] hover:text-white hover:bg-[#252D3A]/60 transition-colors"
                          >
                            <User className="w-4 h-4 text-[#C5A46D]" />
                            <span>Profile & Security</span>
                          </Link>
                          {user.role === 'customer' && (
                            <Link
                              to="/customer-dashboard?tab=orders"
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F3F5F8] hover:text-white hover:bg-[#252D3A]/60 transition-colors"
                            >
                              <ShoppingBag className="w-4 h-4 text-[#C92A2A]" />
                              <span>My Orders</span>
                            </Link>
                          )}
                          {user.role === 'merchant' && (
                            <Link
                              to="/merchant-dashboard?tab=products"
                              className="flex items-center gap-2.5 px-4 py-2 text-[#F3F5F8] hover:text-white hover:bg-[#252D3A]/60 transition-colors"
                            >
                              <Store className="w-4 h-4 text-[#C92A2A]" />
                              <span>Manage Products</span>
                            </Link>
                          )}
                        </div>

                        <div className="py-1">
                          <button
                            onClick={logout}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-rose-400 hover:bg-rose-500/10 text-left transition-colors"
                          >
                            <LogOut className="w-4 h-4" />
                            <span>Log Out</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <Link
                    to="/login"
                    className="h-9 px-2.5 rounded-xl border border-[#AEBBCB]/30 bg-[#252D3A]/40 text-xs font-semibold text-[#F3F5F8] hover:text-white hover:bg-[#252D3A] transition-all duration-200 flex items-center"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    className="h-9 px-3.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white text-xs font-bold shadow-sm transition-all duration-200 flex items-center"
                  >
                    Register
                  </Link>
                </div>
              )}

              {/* Mobile Menu Trigger */}
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="lg:hidden h-9 w-9 rounded-xl flex items-center justify-center text-[#F3F5F8] hover:text-white bg-[#252D3A]/50 hover:bg-[#252D3A] border border-[#AEBBCB]/30 transition-all duration-200 ease-out shrink-0"
                aria-label="Toggle Navigation Menu"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

            </div>

          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="lg:hidden bg-[#14213D] border-t border-[#AEBBCB]/20 px-4 py-4 space-y-3 overflow-hidden"
            >
              <form onSubmit={handleSearchSubmit} className="relative">
                <input
                  type="text"
                  placeholder="Search spare parts or OEM numbers..."
                  value={navSearch}
                  onChange={(e) => setNavSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-4 text-xs rounded-xl bg-[#252D3A] text-white placeholder:text-[#AEBBCB]/60 border border-[#AEBBCB]/25 outline-none focus:border-[#C92A2A]"
                />
                <Search className="w-4 h-4 text-[#AEBBCB] absolute left-3 top-3 pointer-events-none" />
              </form>

              <nav className="flex flex-col space-y-1">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 flex items-center justify-between border ${
                      pathname === link.path
                        ? 'text-[#C92A2A] bg-[#252D3A]/60 border-[#C92A2A]/40'
                        : 'text-[#F3F5F8] hover:text-white hover:bg-[#252D3A]/30 border-transparent'
                    }`}
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-40" />
                  </Link>
                ))}

                <Link
                  to="/ai-assistant"
                  className="px-3 py-2.5 rounded-xl text-xs font-semibold text-[#F3F5F8] hover:text-white bg-[#C92A2A]/20 border border-[#C92A2A]/40 flex items-center justify-between transition-all duration-200"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#C92A2A]" />
                    <span>Meku AI Mechanic</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-70" />
                </Link>

                <Link
                  to="/customer-dashboard?tab=wishlist"
                  className="px-3 py-2.5 rounded-xl text-xs font-semibold text-[#F3F5F8] hover:text-white bg-[#252D3A]/40 border border-[#AEBBCB]/20 flex items-center justify-between transition-all duration-200"
                >
                  <span className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-[#C92A2A]" />
                    <span>My Wishlist</span>
                  </span>
                  {wishlist.length > 0 && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#C92A2A] text-white font-bold font-mono">
                      {wishlist.length}
                    </span>
                  )}
                </Link>

                <Link
                  to="/register?role=seller"
                  className="px-3 py-2.5 rounded-xl text-xs font-semibold text-[#F3F5F8] hover:text-white bg-[#252D3A]/40 border border-[#AEBBCB]/20 flex items-center justify-between transition-all duration-200"
                >
                  <span className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#C92A2A]" />
                    <span>Become a Seller</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                </Link>
              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

    </header>
  );
}
