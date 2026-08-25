import React from 'react';
import { mockData } from '../data/mockData';

export default function LiveCamerasView() {
  return (
    <section className="content-body">
      <div className="section-top-bar">
        <h2>Live Cameras</h2>
        <select className="custom-select"><option>All Zones</option></select>
      </div>
      <div className="camera-grid">
        {mockData.cameras.map((name, i) => (
          <div key={i} className="camera-feed-card">
            <div className="feed-placeholder">
              <span className="cam-badge">{name}</span>
              <span className="live-dot-pulse">Live</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}