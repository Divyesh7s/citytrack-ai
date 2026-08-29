import React from 'react';

export default function SettingsView() {
  return (
    <section className="content-body">
      <h2>System Settings</h2>
      <div className="card">
        <div className="card-header"><b>Connected services</b></div>
        <div className="meta-row"><span>Node API</span><span className="status-badge green">Configured</span></div>
        <div className="meta-row"><span>Python ANPR pipeline</span><span className="status-badge green">Available via frame processing</span></div>
        <div className="meta-row"><span>Camera source</span><span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Configure stream workers in the deployment environment</span></div>
      </div>
    </section>
  );
}
