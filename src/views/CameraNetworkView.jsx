import React, { useState, useEffect } from 'react';
import { Radio } from 'lucide-react';
import MapView from '../components/MapView';
import { fetchCameras } from '../services/api';

export default function CameraNetworkView() {
  const [cameraData, setCameraData] = useState({
    stats: { total: 524, online: 487, offline: 37 },
    details: [],
  });

  useEffect(() => {
    fetchCameras().then(data => {
      if (data) {
        setCameraData({
          stats: data.stats || cameraData.stats,
          details: data.details || [],
        });
      }
    });
  }, []);

  return (
    <section className="content-body">
      <h2>Camera Network</h2>
      <div className="network-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="meta-row"><span>Total Cameras</span> <b>{cameraData.stats.total}</b></div>
            <div className="meta-row"><span><span className="status-dot"></span> Online</span> <b>{cameraData.stats.online}</b></div>
            <div className="meta-row"><span><span className="status-dot red"></span> Offline</span> <b>{cameraData.stats.offline}</b></div>
          </div>
          <div className="card">
            <div className="card-header">
              <b>{cameraData.details[0]?.name || 'No camera metadata available'}</b>
              {cameraData.details[0] && <span className={`status-badge ${cameraData.details[0].status === 'Online' ? 'green' : 'red'}`}>{cameraData.details[0].status}</span>}
            </div>
            <div className="feed-placeholder" style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: 'var(--accent-red)', display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                <Radio size={14} /> Streaming
              </span>
            </div>
          </div>
        </div>
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <MapView cameras={cameraData.details} />
        </div>
      </div>
    </section>
  );
}