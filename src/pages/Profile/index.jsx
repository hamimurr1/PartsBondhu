import React from 'react';
import { Navigate } from 'react-router-dom';
import Breadcrumbs from '../../components/common/Breadcrumbs';
import ProfileManager from '../../components/profile/ProfileManager';
import { useAuth } from '../../context/AuthContext';

export default function ProfilePage() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login?redirect=/profile" replace />;
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Breadcrumbs items={[{ label: 'Account Profile & Security' }]} />
      <ProfileManager />
    </div>
  );
}
