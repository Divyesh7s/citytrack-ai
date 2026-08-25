import React, { useState, useEffect } from 'react';
import { Radio } from 'lucide-react';
import MapView from '../components/MapView';
import { fetchCameras } from '../services/api';

export default function CameraNetworkView() {
  const [stats, setStats] = useState({ total: 524, online: 487, offline: 37 });

  useEffect(() => {
    fetchCameras().then(data => {
      if (data && data.stats) {
        setStats(data.stats);
      }
    });
  }, []);

  return (
    <section className="content-body">
      <h2>Camera Network</h2>
      <div className="network-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="meta-row"><span>Total Cameras</span> <b>{stats.total}</b></div>
            <div className="meta-row"><span><span className="status-dot"></span> Online</span> <b>{stats.online}</b></div>
            <div className="meta-row"><span><span className="status-dot red"></span> Offline</span> <b>{stats.offline}</b></div>
          </div>
          <div className="card">
            <div className="card-header"><b>C-42 Shahibaug</b><span className="status-badge green">Online</span></div>
            <div className="feed-placeholder" style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: 'var(--accent-red)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                <Radio size={14} /> Streaming
              </span>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <MapView />
        </div>
      </div>
    </section>
  );
}