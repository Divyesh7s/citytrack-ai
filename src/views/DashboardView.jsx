import React, { useState, useEffect } from 'react';
import { Video, Car, Gauge, Activity, Navigation, ShieldAlert, ChevronRight, Users } from 'lucide-react';
import KpiCard from '../components/KpiCard';
import MapView from '../components/MapView';
import SparklineChart from '../components/SparklineChart';
import DonutChart from '../components/DonutChart';
import { mockData } from '../data/mockData';
import { fetchKPIs, fetchAlerts, fetchAnalytics, fetchCameras, fetchVIPStats, fetchActiveVIPMovements } from '../services/api';

export default function DashboardView({ onNavigate }) {
  const [kpis, setKpis] = useState(mockData.kpis);
  const [alerts, setAlerts] = useState(mockData.alerts);
  const [analytics, setAnalytics] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [vipStats, setVipStats] = useState(null);
  const [activeVips, setActiveVips] = useState([]);

  useEffect(() => {
    fetchKPIs().then(data => data && setKpis(data));
    fetchAlerts().then(data => data && setAlerts(data));
    fetchAnalytics().then(data => data && setAnalytics(data));
    fetchCameras().then(data => data?.details && setCameras(data.details));
    fetchVIPStats().then(data => data && setVipStats(data));
    fetchActiveVIPMovements().then(data => data && setActiveVips(data));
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

      {/* Admin VIP, Emergency Ambulance & Missing Persons Quick Banner */}
      <div 
        className="card"
        style={{
          background: 'linear-gradient(90deg, rgba(225, 29, 72, 0.12) 0%, rgba(13, 148, 136, 0.12) 50%, rgba(236, 72, 153, 0.12) 100%)',
          border: '1px solid rgba(225, 29, 72, 0.3)',
          padding: '12px 18px',
          marginBottom: 16,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderRadius: 8,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ background: '#E11D48', padding: 7, borderRadius: '50%', color: '#FFF' }}>
            <ShieldAlert size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#F1F5F9' }}>
              Tactical Operations // VIP Escort, Emergency Ambulance & Facial Sighting Hub
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {vipStats?.activeCount ?? activeVips.length} Active VIP Corridor(s) | Ambulance Green Bypass | 2 Missing Persons Under Active Scan
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button 
            className="btn-secondary" 
            onClick={() => onNavigate && onNavigate('missing')}
            style={{ fontSize: 12, padding: '6px 12px', borderColor: 'rgba(236, 72, 153, 0.4)', color: '#f472b6' }}
          >
            <Users size={14} color="#ec4899" />
            <span>Missing Persons HUD</span>
          </button>
          <button 
            className="btn-secondary" 
            onClick={() => onNavigate && onNavigate('vip')}
            style={{ fontSize: 12, padding: '6px 12px' }}
          >
            <ShieldAlert size={14} color="#E11D48" />
            <span>Manage VIP</span>
          </button>
          <button 
            className="btn-primary" 
            onClick={() => onNavigate && onNavigate('ambulance')}
            style={{ fontSize: 12, padding: '6px 12px', background: 'var(--brand-teal)' }}
          >
            <Navigation size={14} />
            <span>Ambulance Dispatch</span>
          </button>
        </div>
      </div>

      <div className="middle-grid">
        <div className="card map-container">
          <MapView cameras={cameras} vipRoutes={activeVips} />
          <div className="map-legend">
            <b style={{ color: 'var(--cyber-cyan)', marginBottom: 2 }}>TRAFFIC DENSITY MATRIX</b>
            <div><span className="dot green"></span> Fluid (&lt;40%)</div>
            <div><span className="dot orange"></span> Moderate (40-70%)</div>
            <div><span className="dot red"></span> Congested / VIP Corridor (&gt;70%)</div>
          </div>
        </div>

        <div className="card alerts-panel">
          <div className="card-header">
            <h3>Intercept Alerts</h3>
            <span 
              className="cyber-mono" 
              style={{ fontSize: 10, color: 'var(--cyber-cyan)', cursor: 'pointer' }}
              onClick={() => onNavigate && onNavigate('alerts')}
            >
              STREAM LIVE
            </span>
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
              <DonutChart />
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