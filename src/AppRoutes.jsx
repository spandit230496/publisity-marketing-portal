import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Layout from './layout/Layout';
import { useAuth } from './auth/AuthContext';
import { Loading, ErrorBoundary } from './components/Common';
import Login from './screens/Login';
import Dashboard from './screens/Dashboard';
import Customers from './screens/Customers';
import CustomerDetail from './screens/CustomerDetail';
import Campaigns from './screens/Campaigns';
import CampaignWizard from './screens/CampaignWizard';
import Offers from './screens/Offers';
import MoreHome from './screens/more/MoreHome';
import BusinessProfile from './screens/more/BusinessProfile';
import WhatsAppConfig from './screens/more/WhatsAppConfig';
import Templates from './screens/more/Templates';
import MessageHistory from './screens/more/MessageHistory';
import Analytics from './screens/more/Analytics';
import Settings from './screens/more/Settings';

function Protected({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading label="Checking session..." />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

export default function AppRoutes() {
  const { user, loading, activeBusiness } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={loading ? <Loading /> : user ? <Navigate to="/" replace /> : <Login />} />

      <Route path="/" element={<Protected><ErrorBoundary><Layout /></ErrorBoundary></Protected>}>
        <Route index element={<Dashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:name" element={<CustomerDetail />} />
        <Route path="campaigns" element={<Campaigns />} />
        <Route path="campaigns/new" element={<CampaignWizard />} />
        <Route path="offers" element={<Offers />} />
        <Route path="more" element={<MoreHome />} />
        <Route path="more/profile" element={<BusinessProfile />} />
        <Route path="more/whatsapp-config" element={<WhatsAppConfig />} />
        <Route path="more/templates" element={<Templates />} />
        <Route path="more/messages" element={<MessageHistory />} />
        <Route path="more/analytics" element={<Analytics />} />
        <Route path="more/settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to={user ? '/' : '/login'} replace />} />
    </Routes>
  );
}
