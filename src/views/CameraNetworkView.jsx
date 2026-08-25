import React from 'react';
import { Radio } from 'lucide-react';
import MapView from '../components/MapView';

export default function CameraNetworkView() {
  return (
    <section className="content-body">
      <h2>Camera Network</h2>
      <div className="network-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="meta-row"><span>Total Cameras</span> <b>524</b></div>
            <div className="meta-row"><span><span className="status-dot"></span> Online</span> <b>487</b></div>
            <div className="meta-row"><span><span className="status-dot red"></span> Offline</span> <b>37</b></div>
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