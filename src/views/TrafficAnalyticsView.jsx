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
      <h2>Traffic Analytics</h2>
      <div className="kpi-grid full-width">
        <div className="kpi-card"><div className="kpi-info"><span className="kpi-label">Total Vehicles</span><span className="kpi-value">{kpis.vehicles || '1.2M'}</span></div></div>
        <div className="kpi-card"><div className="kpi-info"><span className="kpi-label">Average Speed</span><span className="kpi-value">{kpis.speed || '42 km/h'}</span></div></div>
        <div className="kpi-card"><div className="kpi-info"><span className="kpi-label">Traffic Density</span><span className="kpi-value">{kpis.density || '68%'}</span></div></div>
        <div className="kpi-card"><div className="kpi-info"><span className="kpi-label">Congestion Level</span><span className="kpi-value">High</span></div></div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16, height: 280 }}>
        <div className="card">
          <div className="card-header"><span>Traffic Flow Trend</span></div>
          <div style={{ height: 200 }}>
            <SparklineChart 
              data={analytics?.trafficDensityTrend || [25, 10, 85, 60, 90, 75, 30]} 
              borderColor="#6366F1" 
              bgColor="rgba(99, 102, 241, 0.15)" 
            />
          </div>
        </div>
        <div className="card">
          <div className="card-header"><span>Vehicle Distribution</span></div>
          <div className="donut-wrapper">
            <div className="donut-chart-container"><DonutChart distribution={analytics?.vehicleDistribution} /></div>
          </div>
        </div>
      </div>
    </section>
  );
}