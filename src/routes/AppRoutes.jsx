import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';

// Pages
import HomePage from '../pages/Home';
import MarketplacePage from '../pages/Marketplace';
import HierarchicalCatalogPage from '../pages/Categories';
import ProductDetailsPage from '../pages/ProductDetails';
import ShopsPage from '../pages/Shops';
import ShopDetailPage from '../pages/Shops/ShopDetail';
import RarePartsPage from '../pages/RareParts';
import CartPage from '../pages/Cart';
import CheckoutPage from '../pages/Checkout';
import LoginPage from '../pages/Auth/Login';
import RegisterPage from '../pages/Auth/Register';
import CustomerDashboard from '../pages/CustomerDashboard';
import MerchantDashboard from '../pages/MerchantDashboard';
import SellerDashboard from '../pages/SellerDashboard';
import AdminDashboard from '../pages/AdminDashboard';
import SuperAdminDashboard from '../pages/SuperAdminDashboard';
import ProfilePage from '../pages/Profile';
import GaragesDiscoveryPage from '../pages/Garages';
import GarageDetailPage from '../pages/Garages/GarageDetail';
import MechanicsDiscoveryPage from '../pages/Mechanics';
import MechanicDetailPage from '../pages/Mechanics/MechanicDetail';
import BookServicePage from '../pages/BookService';
import GarageDashboardPage from '../pages/GarageDashboard';
import MechanicDashboardPage from '../pages/MechanicDashboard';
import RepairJobDetailPage from '../pages/RepairJobs/RepairJobDetail';
import VehicleHistoryPage from '../pages/VehicleHistory';
import AboutPage from '../pages/About';
import AiAssistantPage from '../pages/AiAssistant';

function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
      <div className="font-heading font-black text-6xl text-brand-orange">404</div>
      <h2 className="font-heading font-bold text-2xl text-navy-950">Page Not Found</h2>
      <p className="text-xs text-slate-500 max-w-sm">
        The spare part or page you requested could not be found. Please check your URL or return to marketplace.
      </p>
      <a
        href="/"
        className="px-5 py-2.5 rounded-xl bg-navy-900 text-white font-bold text-xs hover:bg-brand-orange transition-colors"
      >
        Back to PartsBondhu Home
      </a>
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="marketplace" element={<MarketplacePage />} />
        <Route path="categories" element={<HierarchicalCatalogPage />} />
        <Route path="product/:id" element={<ProductDetailsPage />} />
        <Route path="shops" element={<ShopsPage />} />
        <Route path="shop/:shopId" element={<ShopDetailPage />} />
        <Route path="garages" element={<GaragesDiscoveryPage />} />
        <Route path="garages/:id" element={<GarageDetailPage />} />
        <Route path="mechanics" element={<MechanicsDiscoveryPage />} />
        <Route path="mechanics/:id" element={<MechanicDetailPage />} />
        <Route path="book-service" element={<BookServicePage />} />
        <Route path="rare-parts-request" element={<RarePartsPage />} />
        <Route path="ai-assistant" element={<AiAssistantPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="checkout" element={<CheckoutPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="customer-dashboard" element={<CustomerDashboard />} />
        <Route path="merchant-dashboard" element={<MerchantDashboard />} />
        <Route path="seller-dashboard" element={<SellerDashboard />} />
        <Route path="garage-dashboard" element={<GarageDashboardPage />} />
        <Route path="mechanic-dashboard" element={<MechanicDashboardPage />} />
        <Route path="repair-jobs/:id" element={<RepairJobDetailPage />} />
        <Route path="vehicles/:vehicleId/history" element={<VehicleHistoryPage />} />
        <Route path="admin-dashboard" element={<AdminDashboard />} />
        <Route path="super-admin" element={<SuperAdminDashboard />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
