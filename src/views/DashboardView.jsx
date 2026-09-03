import React, { useState, useEffect } from 'react';
import { Video, Car, Gauge, Activity } from 'lucide-react';
import KpiCard from '../components/KpiCard';
import MapView from '../components/MapView';
import SparklineChart from '../components/SparklineChart';
import DonutChart from '../components/DonutChart';
import { mockData } from '../data/mockData';
import { fetchKPIs, fetchAlerts, fetchAnalytics, fetchCameras } from '../services/api';

export default function DashboardView() {
  const [kpis, setKpis] = useState(mockData.kpis);
  const [alerts, setAlerts] = useState(mockData.alerts);
  const [analytics, setAnalytics] = useState(null);
  const [cameras, setCameras] = useState([]);

  useEffect(() => {
    fetchKPIs().then(data => data && setKpis(data));
    fetchAlerts().then(data => data && setAlerts(data));
    fetchAnalytics().then(data => data && setAnalytics(data));
    fetchCameras().then(data => data?.details && setCameras(data.details));
  }, []);

  return (
    <main className="content-body">
      <div className="overview-header">
        <div>
          <h2>SECTOR OVERVIEW // AHMEDABAD</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 3 }}>
            SURVEILLANCE RADAR: <span className="cyber-accent-green">ARMED</span> • BOT-SORT TRACKER: <span className="cyber-accent-cyan">ACTIVE</span> • YOLOv8+OCR: <span className="cyber-accent-cyan">30 FPS</span>
          </p>
        </div>
        <div className="kpi-grid">
          <KpiCard icon={Video} color="blue" value={kpis.cameras} label="Active Nodes" />
          <KpiCard icon={Car} color="green" value={kpis.vehicles} label="Target Sightings" />
          <KpiCard icon={Gauge} color="orange" value={kpis.speed} label="Average Speed" />
          <KpiCard icon={Activity} color="purple" value={kpis.density} label="Sector Density" />
        </div>
      </div>

      <div className="middle-grid">
        <div className="card map-container">
          <MapView cameras={cameras} />
          <div className="map-legend">
            <b style={{ color: 'var(--cyber-cyan)', marginBottom: 2 }}>TRAFFIC DENSITY MATRIX</b>
            <div><span className="dot green"></span> Fluid (&lt;40%)</div>
            <div><span className="dot orange"></span> Moderate (40-70%)</div>
            <div><span className="dot red"></span> Congested (&gt;70%)</div>
          </div>
        </div>

        <div className="card alerts-panel">
          <div className="card-header">
            <h3>Intercept Alerts</h3>
            <span className="cyber-mono" style={{ fontSize: 10, color: 'var(--cyber-cyan)', cursor: 'pointer' }}>STREAM LIVE</span>
          </div>
          <div className="alerts-list">
            {alerts.map((a) => (
              <div className="alert-item" key={a.id}>
                <div className="alert-thumb"><Car size={16} /></div>
                <div className="alert-info">
                  <div className="alert-title">{a.type}</div>
                  <div className="alert-sub">NODE: {a.camera} | {a.time}</div>
                  <div className="alert-loc">{a.location}</div>
                </div>
                <div className={`alert-badge ${a.severity === 'Critical' ? 'red' : 'orange'}`}>{a.plate}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bottom-grid">
        <div className="card chart-card">
          <span className="cyber-mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>SECTOR DENSITY</span>
          <div className="chart-metric">{kpis.density || '68%'} <small style={{ color: 'var(--cyber-pink)', fontSize: 10 }}>[ELEVATED]</small></div>
          <div style={{ height: 60 }}>
            <SparklineChart 
              data={analytics?.trafficDensityTrend || [20, 15, 30, 75, 60, 55, 85, 70, 68]} 
              borderColor="#ff0055" 
              bgColor="rgba(255, 0, 85, 0.15)" 
            />
          </div>
        </div>
        <div className="card chart-card">
          <span className="cyber-mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>STREAM VELOCITY</span>
          <div className="chart-metric">{typeof kpis.speed === 'string' ? kpis.speed.replace(' km/h', '') : kpis.speed} <span className="unit">KM/H</span></div>
          <div style={{ height: 60 }}>
            <SparklineChart 
              data={analytics?.speedTrend || [65, 70, 60, 35, 45, 50, 30, 40, 42]} 
              borderColor="#00f0ff" 
              bgColor="rgba(0, 240, 255, 0.15)" 
            />
          </div>
        </div>
        <div className="card chart-card">
          <span className="cyber-mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>THROUGHPUT VOLUME</span>
          <div className="chart-metric">1,248 <span className="unit">VEHICLES / HR</span></div>
          <div style={{ height: 60 }}>
            <SparklineChart 
              data={analytics?.vehicleCountTrend || [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248]} 
              borderColor="#00ff66" 
              bgColor="rgba(0, 255, 102, 0.15)" 
            />
          </div>
        </div>
        <div className="card chart-card">
          <div className="donut-wrapper">
            <div className="donut-chart-container">
              <DonutChart distribution={analytics?.vehicleDistribution} />
              <div className="donut-center-text"><span className="cyber-mono">{kpis.vehicles || '1.2M'}</span><small className="cyber-mono">TOTAL</small></div>
            </div>
            <div className="donut-legend">
              <div><span className="dot green"></span> Cars <b>62%</b></div>
              <div><span className="dot blue"></span> Bikes <b>25%</b></div>
              <div><span className="dot orange"></span> Trucks <b>8%</b></div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}