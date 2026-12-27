import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import CategoryBar from '../components/layout/CategoryBar';
import Footer from '../components/layout/Footer';
import Toast from '../components/common/Toast';
import ScrollToTop from '../components/common/ScrollToTop';
import AiAssistantDrawer from '../components/common/AiAssistantDrawer';
import ForcePasswordChangeModal from '../components/auth/ForcePasswordChangeModal';

export default function MainLayout() {
  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-bg-light text-text-primary selection:bg-brand-orange selection:text-white">
      {/* Primary Sticky Header */}
      <Navbar />

      {/* Secondary Category Ribbon */}
      <CategoryBar />

      {/* Main Page Content */}
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>

      {/* Footer */}
      <Footer />

      {/* Toast Notification Container */}
      <Toast />

      {/* Scroll to Top Utility */}
      <ScrollToTop />

      {/* Omnipresent AI Spare Parts Assistant */}
      <AiAssistantDrawer />

      {/* Enforced First-Login Password Change Modal */}
      <ForcePasswordChangeModal />
    </div>
  );
}
