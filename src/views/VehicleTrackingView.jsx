import React, { useState } from 'react';
import { Car } from 'lucide-react';
import MapView from '../components/MapView';
import { mockData } from '../data/mockData';

export default function VehicleTrackingView() {
  const [query, setQuery] = useState('GJ01AB1234');

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <h2>Vehicle Tracking</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <input 
            className="custom-select" 
            value={query} 
            onChange={(e) => setQuery(e.target.value)} 
          />
          <button className="btn-primary">Search</button>
        </div>
      </div>
      <div className="tracking-layout">
        <div className="card vehicle-profile-card">
          <h4>Vehicle Details</h4>
          <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent-purple)', marginTop: 8 }}>{query}</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>White Hyundai Creta</div>
          <div style={{ height: 100, background: 'var(--bg-panel)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
            <Car size={36} color="#6B7280" />
          </div>
          <div className="meta-row"><span>First Seen</span> <b>10 May, 08:15 AM</b></div>
          <div className="meta-row"><span>Last Seen</span> <b>10 May, 10:21 PM</b></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ height: 220, padding: 0, overflow: 'hidden' }}>
            <MapView height="220px" />
          </div>
          <div className="card">
            <table className="data-table">
              <thead><tr><th>#</th><th>Time</th><th>Camera</th><th>Location</th><th>Event</th></tr></thead>
              <tbody>
                {mockData.trackingHistory.map((h) => (
                  <tr key={h.id}>
                    <td>{h.id}</td><td>{h.time}</td><td>{h.camera}</td><td>{h.location}</td>
                    <td><span className="tag-status">{h.event}</span></td>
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