import React, { useState, useEffect } from 'react';
import { Radio, Wifi, Network, Activity } from 'lucide-react';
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
      <div className="section-top-bar">
        <div>
          <h2>SURVEILLANCE GRID TOPOLOGY & SENSOR NODES</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            DISTRIBUTED EDGE NODES • RTSP PROTOCOL HANDSHAKE • OPTICAL STREAM ROUTING
          </p>
        </div>
      </div>

      <div className="network-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="cyber-mono">GRID TELEMETRY</h3>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-green)' }}>SYNCED</span>
            </div>
            <div className="meta-row"><span>TOTAL SURVEILLANCE NODES</span> <b>{cameraData.stats.total}</b></div>
            <div className="meta-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="cyber-blink-dot green"></span> NODES ONLINE
              </span> 
              <b style={{ color: 'var(--cyber-green)' }}>{cameraData.stats.online}</b>
            </div>
            <div className="meta-row">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="dot red"></span> NODES OFFLINE
              </span> 
              <b style={{ color: 'var(--cyber-pink)' }}>{cameraData.stats.offline}</b>
            </div>
            <div className="meta-row"><span>EDGE ENCRYPTION</span> <b>AES-256-GCM</b></div>
            <div className="meta-row"><span>AVERAGE LATENCY</span> <b style={{ color: 'var(--cyber-cyan)' }}>12.4 ms</b></div>
          </div>

          <div className="card">
            <div className="card-header">
              <b className="cyber-mono">{cameraData.details[0]?.name || 'SURVEILLANCE NODE PRIMARY'}</b>
              {cameraData.details[0] && (
                <span className={`status-badge ${cameraData.details[0].status === 'Online' ? 'green' : 'red'}`}>
                  {cameraData.details[0].status.toUpperCase()}
                </span>
              )}
            </div>
            <div className="feed-placeholder" style={{ minHeight: 130, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 8, background: 'rgba(3, 7, 18, 0.9)' }}>
              <span className="cyber-mono" style={{ color: 'var(--cyber-pink)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '11px', fontWeight: '700' }}>
                <Radio size={14} className="spin" /> RTSP STREAMING ACTIVE
              </span>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                PORT 554 // H.264 // BITRATE 4200 KBPS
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