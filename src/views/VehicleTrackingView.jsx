import React, { useState, useEffect } from 'react';
import { Car, Search, Crosshair, ShieldAlert, History } from 'lucide-react';
import MapView from '../components/MapView';
import { mockData } from '../data/mockData';
import { fetchTracking } from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

export default function VehicleTrackingView() {
  const [query, setQuery] = useState('GJ01AB1234');
  const [profile, setProfile] = useState({
    plate: 'GJ01AB1234',
    model: 'White Hyundai Creta',
    firstSeen: '10 May, 08:15 AM',
    lastSeen: '10 May, 10:21 PM',
  });
  const [history, setHistory] = useState(mockData.trackingHistory);

  const handleSearch = () => {
    playCyberBeep(1100, 'sine', 0.05);
    fetchTracking(query).then((res) => {
      if (res) {
        if (res.profile) setProfile(res.profile);
        if (res.history) setHistory(res.history);
      }
    });
  };

  useEffect(() => {
    handleSearch();
  }, []);

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <div>
          <h2>TARGET TRACKING & DOSSIER LOOKUP</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            CROSS-CAMERA TRAJECTORY RECONSTRUCTION • BOT-SORT VEHICLE RE-IDENTIFICATION
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', color: 'var(--cyber-cyan)' }} />
            <input 
              className="custom-select" 
              value={query} 
              onChange={(e) => setQuery(e.target.value.toUpperCase())} 
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="TARGET PLATE..."
              style={{ paddingLeft: '32px', width: '220px', letterSpacing: '1px' }}
            />
          </div>
          <button className="btn-primary" onClick={handleSearch}>
            INTERCEPT
          </button>
        </div>
      </div>

      <div className="tracking-layout">
        {/* Left Dossier Card */}
        <div className="card vehicle-profile-card">
          <div className="card-header">
            <h4 className="cyber-mono" style={{ fontSize: '12px', color: 'var(--cyber-cyan)' }}>TARGET PROFILE</h4>
            <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-green)' }}>ACTIVE</span>
          </div>

          <div className="cyber-mono" style={{ fontSize: '22px', fontWeight: 800, color: '#ffffff', letterSpacing: '1px', marginTop: 4 }}>
            {profile.plate || query}
          </div>
          <div className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
            {profile.model || 'REGISTERED VEHICLE DOSSIER'}
          </div>

          <div style={{
            height: 110,
            background: 'rgba(3, 7, 18, 0.8)',
            border: '1px solid var(--border-color)',
            borderRadius: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 14,
            marginBottom: 14,
            position: 'relative'
          }}>
            <Car size={42} style={{ color: 'var(--cyber-cyan)', filter: 'drop-shadow(0 0 10px var(--cyber-cyan-glow))' }} />
            <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: '6px' }}>
              OPTICAL CLASSIFICATION: CLASS 4
            </span>
          </div>

          <div className="meta-row"><span>FIRST SIGHTING</span> <b>{profile.firstSeen || '10 May, 08:15 AM'}</b></div>
          <div className="meta-row"><span>LAST INTERCEPT</span> <b>{profile.lastSeen || '10 May, 10:21 PM'}</b></div>
          <div className="meta-row"><span>TRAJECTORY NODES</span> <b>{history.length} CHECKPOINTS</b></div>
          <div className="meta-row"><span>THREAT RATING</span> <b style={{ color: 'var(--cyber-green)' }}>CLEAR // WATCHLIST PASS</b></div>
        </div>

        {/* Right Map & Trajectory Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ height: 230, padding: 0, overflow: 'hidden' }}>
            <MapView height="230px" />
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="cyber-mono">INTERCEPT & TRAJECTORY CHRONOLOGY</h3>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                {history.length} TELEMETRY EVENTS RECORDED
              </span>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>TIMESTAMP</th>
                  <th>NODE ID</th>
                  <th>GPS SECTOR</th>
                  <th>SURVEILLANCE EVENT</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{h.id}</td>
                    <td>{h.time}</td>
                    <td><b style={{ color: 'var(--cyber-cyan)' }}>{h.camera}</b></td>
                    <td>{h.location}</td>
                    <td><span className="tag-status">{h.event.toUpperCase()}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}