import React, { useState } from 'react';
import { Settings, Cpu, Database, Server, Radio, Shield, Sliders } from 'lucide-react';
import { playCyberBeep } from '../utils/cyberAudio';

export default function SettingsView() {
  const [yoloConf, setYoloConf] = useState(50);
  const [ocrConf, setOcrConf] = useState(80);
  const [autoBlacklist, setAutoBlacklist] = useState(true);

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <div>
          <h2>SYSTEM CONFIGURATION & NEURAL TUNABLES</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            MICROSERVICE ROUTING • AI PIPELINE HYPERPARAMETERS • ATLAS ENCRYPTION KEYS
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Connected Services Card */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Server size={16} className="cyber-accent-cyan" />
              <h3 className="cyber-mono">CONNECTED SERVICES TOPOLOGY</h3>
            </div>
            <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-green)' }}>ALL PASSING</span>
          </div>

          <div className="meta-row">
            <span>NODE.JS API GATEWAY (:5000)</span>
            <span className="status-badge green">ONLINE // FASTIFY/EXPRESS</span>
          </div>
          <div className="meta-row">
            <span>PYTHON AI PIPELINE (:8000)</span>
            <span className="status-badge green">ONLINE // FASTAPI (YOLOv8 + OCR)</span>
          </div>
          <div className="meta-row">
            <span>MONGODB ATLAS CLUSTER</span>
            <span className="status-badge green">CONNECTED // SHARD 01</span>
          </div>
          <div className="meta-row">
            <span>RTSP CAMERA INGEST ENGINE</span>
            <span className="status-badge green">READY // OPENCV CAPTURE</span>
          </div>
          <div className="meta-row">
            <span>BOT-SORT TRACKER WORKER</span>
            <span className="status-badge green">ACTIVE // CMC OPTICAL-FLOW</span>
          </div>
        </div>

        {/* Neural Hyperparameters Card */}
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sliders size={16} className="cyber-accent-cyan" />
              <h3 className="cyber-mono">NEURAL PIPELINE HYPERPARAMETERS</h3>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  YOLOv8 VEHICLE DETECTION CONFIDENCE
                </span>
                <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--cyber-cyan)', fontWeight: 700 }}>
                  {yoloConf}%
                </span>
              </div>
              <input 
                type="range" 
                min="20" 
                max="90" 
                value={yoloConf} 
                onChange={(e) => {
                  playCyberBeep(700 + Number(e.target.value) * 5, 'sine', 0.02);
                  setYoloConf(e.target.value);
                }} 
                style={{ width: '100%', accentColor: 'var(--cyber-cyan)' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  PADDLEOCR MINIMUM CHARACTER CONFIDENCE
                </span>
                <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--cyber-green)', fontWeight: 700 }}>
                  {ocrConf}%
                </span>
              </div>
              <input 
                type="range" 
                min="50" 
                max="99" 
                value={ocrConf} 
                onChange={(e) => {
                  playCyberBeep(700 + Number(e.target.value) * 5, 'sine', 0.02);
                  setOcrConf(e.target.value);
                }} 
                style={{ width: '100%', accentColor: 'var(--cyber-green)' }}
              />
            </div>

            <div className="meta-row" style={{ alignItems: 'center', paddingTop: 8 }}>
              <span>AUTOMATIC BLACKLIST INTERCEPT DISPATCH</span>
              <button
                className="btn-primary"
                style={{
                  padding: '4px 12px',
                  fontSize: '10px',
                  background: autoBlacklist ? 'var(--cyber-green)' : 'rgba(255, 0, 85, 0.2)',
                  color: autoBlacklist ? '#030712' : 'var(--cyber-pink)',
                  border: autoBlacklist ? '1px solid var(--cyber-green)' : '1px solid var(--cyber-pink)'
                }}
                onClick={() => {
                  playCyberBeep(1000, 'triangle', 0.06);
                  setAutoBlacklist(!autoBlacklist);
                }}
              >
                {autoBlacklist ? 'ACTIVE // ARMED' : 'MUTED'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
