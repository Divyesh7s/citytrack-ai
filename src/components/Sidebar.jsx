import React from 'react';
import { 
  Shield, LayoutDashboard, Video, Car, 
  BarChart3, Bell, Network, FileText, Settings, LogOut,
  Navigation, ShieldAlert, Users
} from 'lucide-react';

export default function Sidebar({ activeView, setActiveView, onLogout }) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ambulance', label: 'Ambulance Routing', icon: Navigation },
    { id: 'vip', label: 'VIP Movement', icon: ShieldAlert },
    { id: 'missing', label: 'Missing Persons', icon: Users },
    { id: 'cameras', label: 'Live Cameras', icon: Video },
    { id: 'tracking', label: 'Vehicle Tracking', icon: Car },
    { id: 'analytics', label: 'Traffic Analytics', icon: BarChart3 },
    { id: 'alerts', label: 'Alerts', icon: Bell },
    { id: 'network', label: 'Camera Network', icon: Network },
    { id: 'reports', label: 'Reports', icon: FileText },
    { id: 'settings', label: 'System Settings', icon: Settings },
  ];

  return (
    <aside className="sidebar">
      <div className="brand">
        <Shield className="brand-icon" />
        <div>
          <div className="brand-title">CityTrack AI</div>
          <div className="brand-subtitle">AI Powered Traffic Intelligence</div>
        </div>
      </div>

      <nav className="nav-menu">
        {menuItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveView(id)}
            className={`nav-item ${activeView === id ? 'active' : ''}`}
          >
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button 
          className="nav-item logout" 
          onClick={onLogout}
          title="Sign out of system"
        >
          <LogOut size={18} />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}