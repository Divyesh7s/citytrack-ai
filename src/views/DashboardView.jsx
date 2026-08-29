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
          <h2>City Overview</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Real-time traffic monitor and analytics</p>
        </div>
        <div className="kpi-grid">
          <KpiCard icon={Video} color="blue" value={kpis.cameras} label="Total Cameras" />
          <KpiCard icon={Car} color="purple" value={kpis.vehicles} label="Vehicles Today" />
          <KpiCard icon={Gauge} color="green" value={kpis.speed} label="Avg. Speed" />
          <KpiCard icon={Activity} color="orange" value={kpis.density} label="Traffic Density" />
        </div>
      </div>

      <div className="middle-grid">
        <div className="card map-container">
          <MapView cameras={cameras} />
          <div className="map-legend">
            <b>Traffic Density</b>
            <div><span className="dot green"></span> Low</div>
            <div><span className="dot orange"></span> Medium</div>
            <div><span className="dot red"></span> High</div>
          </div>
        </div>

        <div className="card alerts-panel">
          <div className="card-header">
            <h3>Recent Alerts</h3>
            <span style={{ fontSize: 11, color: 'var(--accent-purple)', cursor: 'pointer' }}>View All</span>
          </div>
          <div className="alerts-list">
            {alerts.map((a) => (
              <div className="alert-item" key={a.id}>
                <div className="alert-thumb"><Car size={16} /></div>
                <div className="alert-info">
                  <div className="alert-title">{a.type}</div>
                  <div className="alert-sub">Camera: {a.camera} | {a.time}</div>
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
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Traffic Density</span>
          <div className="chart-metric">{kpis.density || '68%'} <small style={{ color: 'var(--accent-red)', fontSize: 10 }}>High</small></div>
          <div style={{ height: 60 }}>
            <SparklineChart 
              data={analytics?.trafficDensityTrend || [20, 15, 30, 75, 60, 55, 85, 70, 68]} 
              borderColor="#EF4444" 
              bgColor="rgba(239, 68, 68, 0.1)" 
            />
          </div>
        </div>
        <div className="card chart-card">
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Average Speed</span>
          <div className="chart-metric">{typeof kpis.speed === 'string' ? kpis.speed.replace(' km/h', '') : kpis.speed} <span className="unit">km/h</span></div>
          <div style={{ height: 60 }}>
            <SparklineChart 
              data={analytics?.speedTrend || [65, 70, 60, 35, 45, 50, 30, 40, 42]} 
              borderColor="#3B82F6" 
              bgColor="rgba(59, 130, 246, 0.1)" 
            />
          </div>
        </div>
        <div className="card chart-card">
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Vehicle Count</span>
          <div className="chart-metric">1,248 <span className="unit">Vehicles / Hr</span></div>
          <div style={{ height: 60 }}>
            <SparklineChart 
              data={analytics?.vehicleCountTrend || [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248]} 
              borderColor="#6366F1" 
              bgColor="rgba(99, 102, 241, 0.1)" 
            />
          </div>
        </div>
        <div className="card chart-card">
          <div className="donut-wrapper">
            <div className="donut-chart-container">
              <DonutChart distribution={analytics?.vehicleDistribution} />
              <div className="donut-center-text"><span>{kpis.vehicles || '1.2M'}</span><small>Total</small></div>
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