import React, { useState, useEffect } from 'react';
import CyberCommandDeck from './components/CyberCommandDeck';
import DashboardView from './views/DashboardView';
import LiveCamerasView from './views/LiveCamerasView';
import VehicleTrackingView from './views/VehicleTrackingView';
import TrafficAnalyticsView from './views/TrafficAnalyticsView';
import AlertsView from './views/AlertsView';
import CameraNetworkView from './views/CameraNetworkView';
import VIPMovementManagementView from './views/VIPMovementManagementView';
import AmbulanceRoutePlannerView from './views/AmbulanceRoutePlannerView';
import AuthView from './views/AuthView';
import ReportsView from './views/ReportsView';
import MissingPersonsView from './views/MissingPersonsView';
import SettingsView from './views/SettingsView';
import { getStoredUser, getStoredToken, fetchCurrentUser, logoutUser } from './services/api';

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [activeView, setActiveView] = useState('dashboard');
  const [isInitializing, setIsInitializing] = useState(() => !!getStoredToken());

  useEffect(() => {
    if (getStoredToken()) {
      fetchCurrentUser()
        .then((user) => {
          if (user) {
            setCurrentUser(user);
          }
        })
        .finally(() => {
          setIsInitializing(false);
        });
    } else {
      setIsInitializing(false);
    }
  }, []);

  const handleLogout = () => {
    logoutUser();
    setCurrentUser(null);
  };

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <DashboardView onNavigate={(view) => setActiveView(view)} />;
      case 'ambulance': return <AmbulanceRoutePlannerView />;
      case 'vip': return <VIPMovementManagementView />;
      case 'cameras': return <LiveCamerasView />;
      case 'tracking': return <VehicleTrackingView />;
      case 'analytics': return <TrafficAnalyticsView />;
      case 'alerts': return <AlertsView />;
      case 'network': return <CameraNetworkView />;
      case 'reports': return <ReportsView />;
      case 'missing': return <MissingPersonsView />;
      case 'settings': return <SettingsView />;
      default: return <DashboardView onNavigate={(view) => setActiveView(view)} />;
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#070b14] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 border-4 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin mb-4" />
        <div className="font-mono text-cyan-400 text-xs tracking-widest uppercase animate-pulse">
          INITIALIZING CTOS SECURITY MATRIX...
        </div>
      </div>
    );
  }

  // If not authenticated, render Auth View (Login / Sign Up)
  if (!currentUser) {
    return <AuthView onAuthSuccess={(user) => setCurrentUser(user)} />;
  }

  return (
    <div className="cyber-app-shell">
      <CyberCommandDeck 
        activeView={activeView} 
        setActiveView={setActiveView} 
        onLogout={handleLogout} 
        user={currentUser}
      />
      <main className="cyber-viewport">
        {renderView()}
      </main>
    </div>
  );
}