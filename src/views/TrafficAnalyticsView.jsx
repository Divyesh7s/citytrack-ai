import React, { useState, useEffect } from 'react';
import DonutChart from '../components/DonutChart';
import SparklineChart from '../components/SparklineChart';
import { fetchKPIs, fetchAnalytics } from '../services/api';
import { mockData } from '../data/mockData';

export default function TrafficAnalyticsView() {
  const [kpis, setKpis] = useState(mockData.kpis);
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    fetchKPIs().then(data => data && setKpis(data));
    fetchAnalytics().then(data => data && setAnalytics(data));
  }, []);

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <div>
          <h2>TRAFFIC TELEMETRY & CONGESTION MATRIX</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            STATISTICAL FLOW ANALYSIS • THROUGHPUT VELOCITY • VEHICLE CLASS SPECTROGRAM
          </p>
        </div>
      </div>

      <div className="kpi-grid full-width">
        <div className="kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">TOTAL VEHICLES SIGHTED</span>
            <span className="kpi-value">{kpis.vehicles || '1.2M'}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">AVERAGE STREAM VELOCITY</span>
            <span className="kpi-value">{kpis.speed || '42 km/h'}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">SECTOR CONGESTION DENSITY</span>
            <span className="kpi-value">{kpis.density || '68%'}</span>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-info">
            <span className="kpi-label">THREAT CONGESTION LEVEL</span>
            <span className="kpi-value" style={{ color: 'var(--cyber-amber)' }}>MODERATE-HIGH</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, height: 320 }}>
        <div className="card">
          <div className="card-header">
            <span className="cyber-mono">HOURLY FLOW VELOCITY & DENSITY TREND</span>
            <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-cyan)' }}>REAL-TIME TELEMETRY</span>
          </div>
          <div style={{ height: 230 }}>
            <SparklineChart 
              data={analytics?.trafficDensityTrend || [25, 10, 85, 60, 90, 75, 30]} 
              borderColor="#00f0ff" 
              bgColor="rgba(0, 240, 255, 0.12)" 
            />
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <span className="cyber-mono">TARGET CLASS DISTRIBUTION</span>
          </div>
          <div className="donut-wrapper">
            <div className="donut-chart-container">
              <DonutChart distribution={analytics?.vehicleDistribution} />
            </div>
            <div className="donut-legend">
              <div><span className="dot green"></span> Cars <b>62%</b></div>
              <div><span className="dot blue"></span> Bikes <b>25%</b></div>
              <div><span className="dot orange"></span> Trucks <b>8%</b></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}