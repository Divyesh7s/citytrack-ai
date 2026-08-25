import React, { useState, useEffect } from 'react';
import { Search, User } from 'lucide-react';

export default function Header({ user }) {
  const [time, setTime] = useState('');

  useEffect(() => {
    const update = () => setTime(new Date().toTimeString().split(' ')[0]);
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="top-header">
      <div className="search-bar">
        <Search size={16} color="#6B7280" />
        <input type="text" placeholder="Search anything..." />
      </div>
      <div className="header-actions">
        <div className="status-indicator">
          <span className="status-dot"></span> System Online
        </div>
        <div className="live-clock">{time}</div>
        <div className="user-profile">
          <div className="avatar"><User size={16} /></div>
          <div className="user-meta">
            <span className="user-name">{user?.name || 'Operator'}</span>
            <span className="user-role">{user?.role || 'Traffic Control'}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
