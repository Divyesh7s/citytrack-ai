import React from 'react';

export default function KpiCard({ icon: Icon, color, value, label }) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${color}`}>
        <Icon size={18} />
      </div>
      <div className="kpi-info">
        <span className="kpi-value">{value}</span>
        <span className="kpi-label">{label}</span>
      </div>
    </div>
  );
}