import React, { useState, useEffect } from 'react';
import { ShieldAlert, AlertTriangle, Filter, CheckCircle } from 'lucide-react';
import { mockData } from '../data/mockData';
import { fetchAlerts } from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

export default function AlertsView() {
  const [filter, setFilter] = useState('ALL');
  const [alertsList, setAlertsList] = useState(mockData.alerts);

  useEffect(() => {
    fetchAlerts(filter).then((data) => {
      if (data) setAlertsList(data);
    });
  }, [filter]);

  const handleFilterChange = (val) => {
    playCyberBeep(950, 'sine', 0.04);
    setFilter(val);
  };

  const filteredAlerts = filter === 'ALL' 
    ? alertsList 
    : alertsList.filter(a => a.severity.toLowerCase() === filter.toLowerCase());

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <div>
          <h2>BREACH & INCIDENT INTERCEPT LOG</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            AUTOMATED BLACKLIST DETECTION • SPEED EXCEEDANCE • REVERSE RUNWAY ENFORCEMENT
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Filter size={14} style={{ color: 'var(--cyber-cyan)' }} />
          <select 
            className="custom-select" 
            value={filter} 
            onChange={(e) => handleFilterChange(e.target.value)}
          >
            <option value="ALL">ALL SEVERITY LEVELS</option>
            <option value="Critical">CRITICAL (RED ALERT)</option>
            <option value="High">HIGH (ELEVATED RISK)</option>
            <option value="Medium">MEDIUM (MONITOR)</option>
          </select>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="cyber-mono">REAL-TIME SURVEILLANCE INTERCEPT FEED</h3>
          <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--cyber-cyan)' }}>
            DISPATCH ACTIVE // {filteredAlerts.length} INCIDENTS
          </span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>TIME (IST)</th>
              <th>INCIDENT TYPE</th>
              <th>TARGET PLATE</th>
              <th>SECTOR / LOCATION</th>
              <th>INTERCEPT CAMERA</th>
              <th>SEVERITY STATUS</th>
            </tr>
          </thead>
          <tbody>
            {filteredAlerts.map(a => (
              <tr key={a.id}>
                <td>{a.time}</td>
                <td><span className="cyber-mono" style={{ color: '#ffffff', fontWeight: '700' }}>{a.type}</span></td>
                <td><b className="cyber-mono" style={{ color: 'var(--cyber-cyan)', letterSpacing: '1px' }}>{a.plate}</b></td>
                <td>{a.location}</td>
                <td><span className="cyber-mono" style={{ color: 'var(--text-muted)' }}>{a.camera}</span></td>
                <td>
                  <span className={`alert-badge ${a.severity === 'Critical' ? 'red' : 'orange'}`}>
                    {a.severity.toUpperCase()}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}