import React, { useState, useEffect } from 'react';
import { mockData } from '../data/mockData';
import { fetchCameras } from '../services/api';

export default function LiveCamerasView() {
  const [cameras, setCameras] = useState(mockData.cameras);

  useEffect(() => {
    fetchCameras().then((data) => {
      if (data && data.cameraNames) {
        setCameras(data.cameraNames);
      }
    });
  }, []);

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <h2>Live Cameras</h2>
        <select className="custom-select"><option>All Zones</option></select>
      </div>
      <div className="camera-grid">
        {cameras.map((name, i) => (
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