import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DashboardView from './views/DashboardView';
import LiveCamerasView from './views/LiveCamerasView';
import VehicleTrackingView from './views/VehicleTrackingView';
import TrafficAnalyticsView from './views/TrafficAnalyticsView';
import AlertsView from './views/AlertsView';
import CameraNetworkView from './views/CameraNetworkView';

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');

  const renderView = () => {
    switch (activeView) {
      case 'dashboard': return <DashboardView />;
      case 'cameras': return <LiveCamerasView />;
      case 'tracking': return <VehicleTrackingView />;
      case 'analytics': return <TrafficAnalyticsView />;
      case 'alerts': return <AlertsView />;
      case 'network': return <CameraNetworkView />;
      default: return <DashboardView />;
    }
  };

  return (
    <div className="app-layout">
      <Sidebar activeView={activeView} setActiveView={setActiveView} />
      <div className="main-wrapper">
        <Header />
        {renderView()}
      </div>
    </div>
  );
}