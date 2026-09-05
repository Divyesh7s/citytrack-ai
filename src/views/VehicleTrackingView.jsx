import React, { useState, useEffect, useRef } from 'react';
import {
  Car,
  Search,
  Video,
  Play,
  Pause,
  RotateCcw,
  ChevronRight,
  MapPin,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Navigation,
  ShieldAlert,
  Loader2,
  Activity,
  Layers,
  Sparkles,
} from 'lucide-react';
import MapView from '../components/MapView';
import { fetchTracking, scanCctvFootages } from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

const PRESET_PLATES = [
  { plate: 'GJ01AB1234', label: 'Creta (Stolen / Blacklisted)', color: 'var(--cyber-pink)' },
  { plate: 'GJ05CD5678', label: 'City (Arterial Movement)', color: 'var(--cyber-cyan)' },
  { plate: 'GJ03EF9012', label: 'Swift (SG Highway Transit)', color: 'var(--cyber-green)' },
  { plate: 'MH12DE3456', label: 'Fortuner (Cargo Route / Alert)', color: 'var(--cyber-amber)' },
];

export default function VehicleTrackingView() {
  const [query, setQuery] = useState('GJ01AB1234');
  const [profile, setProfile] = useState({
    plate: 'GJ01AB1234',
    model: 'White Hyundai Creta',
    type: 'car',
    firstSeen: '10 May, 08:15 AM',
    lastSeen: '10 May, 10:21 PM',
    isBlacklisted: true,
    blacklistReason: 'Stolen Vehicle Alert #8492',
  });
  const [history, setHistory] = useState([]);
  const [route, setRoute] = useState([]);
  const [routeMetrics, setRouteMetrics] = useState(null);
  const [loading, setLoading] = useState(false);

  // CCTV Scanning Modal & State
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanCameras, setScanCameras] = useState([]);
  const [showScanModal, setShowScanModal] = useState(false);

  // Route Playback Simulator State
  const [activeWaypointIndex, setActiveWaypointIndex] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const playIntervalRef = useRef(null);

  const loadTrackingData = async (targetPlate) => {
    playCyberBeep(1100, 'sine', 0.05);
    setLoading(true);
    setIsPlaying(false);
    setActiveWaypointIndex(null);
    try {
      const data = await fetchTracking(targetPlate || query);
      if (data) {
        if (data.profile) setProfile(data.profile);
        if (data.history) setHistory(data.history);
        if (data.route) setRoute(data.route);
        if (data.routeMetrics) setRouteMetrics(data.routeMetrics);
      }
    } catch (err) {
      console.error('Error fetching tracking data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrackingData('GJ01AB1234');
  }, []);

  // Multi-CCTV Footages Scan Simulator / Trigger
  const handleScanCctvFootages = async () => {
    playCyberBeep(1200, 'triangle', 0.08);
    setIsScanning(true);
    setShowScanModal(true);
    setScanProgress(15);
    setIsPlaying(false);

    try {
      // Step 1: Initialize scan simulation across camera network
      setScanCameras([
        { id: 'C-01', name: 'C-01 SG Highway', status: 'Scanning footage...', matched: false },
        { id: 'C-02', name: 'C-02 Prahladnagar', status: 'Scanning footage...', matched: false },
        { id: 'C-06', name: 'C-06 Vastrapur', status: 'Scanning footage...', matched: false },
        { id: 'C-12', name: 'C-12 Vastrapur Lake', status: 'Scanning footage...', matched: false },
        { id: 'C-18', name: 'C-18 Prahladnagar Garden', status: 'Scanning footage...', matched: false },
        { id: 'C-27', name: 'C-27 Ellisbridge', status: 'Scanning footage...', matched: false },
        { id: 'C-33', name: 'C-33 Kalupur Station', status: 'Scanning footage...', matched: false },
        { id: 'C-42', name: 'C-42 Shahibaug Underpass', status: 'Scanning footage...', matched: false },
      ]);

      const timer1 = setTimeout(() => setScanProgress(55), 400);

      // Step 2: Call backend API to scan CCTV footages for this plate
      const scanResult = await scanCctvFootages(query);

      const timer2 = setTimeout(() => {
        setScanProgress(100);
        if (scanResult) {
          if (scanResult.profile) setProfile(scanResult.profile);
          if (scanResult.history) setHistory(scanResult.history);
          if (scanResult.route) setRoute(scanResult.route);
          if (scanResult.routeMetrics) setRouteMetrics(scanResult.routeMetrics);
          if (scanResult.camerasScanned) {
            setScanCameras(
              scanResult.camerasScanned.map((c) => ({
                id: c.cameraId,
                name: c.name,
                status: c.detected ? `Vehicle Sighted (${c.timestamp || 'Matched'})` : 'No Match Detected',
                matched: c.detected,
              }))
            );
          }
        }
        playCyberBeep(1400, 'sine', 0.1);
        setIsScanning(false);
      }, 900);

      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    } catch (err) {
      console.error('CCTV Footage Scan failed:', err);
      setIsScanning(false);
    }
  };

  // Route Playback Animation Timer
  useEffect(() => {
    if (isPlaying && history.length > 0) {
      playIntervalRef.current = setInterval(() => {
        setActiveWaypointIndex((prev) => {
          if (prev === null || prev >= history.length - 1) {
            return 0;
          }
          playCyberBeep(900, 'sine', 0.03);
          return prev + 1;
        });
      }, 1400);
    } else {
      if (playIntervalRef.current) {
        clearInterval(playIntervalRef.current);
      }
    }
    return () => {
      if (playIntervalRef.current) clearInterval(playIntervalRef.current);
    };
  }, [isPlaying, history]);

  const handleTogglePlay = () => {
    if (history.length === 0) return;
    playCyberBeep(1100, 'sine', 0.05);
    if (!isPlaying && (activeWaypointIndex === null || activeWaypointIndex >= history.length - 1)) {
      setActiveWaypointIndex(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleStepForward = () => {
    playCyberBeep(950, 'sine', 0.04);
    setIsPlaying(false);
    setActiveWaypointIndex((prev) => (prev === null || prev >= history.length - 1 ? 0 : prev + 1));
  };

  const handleStepBack = () => {
    playCyberBeep(950, 'sine', 0.04);
    setIsPlaying(false);
    setActiveWaypointIndex((prev) => (prev === null || prev <= 0 ? history.length - 1 : prev - 1));
  };

  const handleResetPlayback = () => {
    playCyberBeep(700, 'sawtooth', 0.05);
    setIsPlaying(false);
    setActiveWaypointIndex(null);
  };

  const selectPreset = (plate) => {
    playCyberBeep(1000, 'sine', 0.04);
    setQuery(plate);
    loadTrackingData(plate);
  };

  return (
    <section className="content-body" style={{ overflowY: 'auto', paddingBottom: '30px' }}>
      {/* Top Bar with Number Plate Search and CCTV Scanner */}
      <div className="section-top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2>MULTI-CCTV TARGET TRACKING & ROUTE RECONSTRUCTION</h2>
            <span className="cyber-mono" style={{
              background: 'rgba(0, 240, 255, 0.12)',
              color: 'var(--cyber-cyan)',
              border: '1px solid var(--border-color)',
              padding: '3px 10px',
              borderRadius: '4px',
              fontSize: '10px',
              fontWeight: '800',
              letterSpacing: '0.5px'
            }}>
              ANPR + CROSS-CAMERA RADAR
            </span>
          </div>
          <p className="cyber-mono" style={{ margin: '4px 0 0 0', color: 'var(--text-secondary)', fontSize: '11px' }}>
            SCAN ALL CCTV CAMERA FEEDS • HARVEST SIGHTINGS CHRONOLOGICALLY • RECONSTRUCT 2D VEHICLE TRAJECTORY
          </p>
        </div>

        {/* Action Controls */}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <input
              type="text"
              className="custom-select"
              style={{
                width: '180px',
                padding: '8px 12px',
                fontWeight: '800',
                letterSpacing: '1px',
                textTransform: 'uppercase',
                fontSize: '13px'
              }}
              placeholder="e.g. GJ01AB1234"
              value={query}
              onChange={(e) => setQuery(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && loadTrackingData(query)}
            />
          </div>

          <button
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            onClick={() => loadTrackingData(query)}
            disabled={loading}
          >
            {loading ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
            SEARCH PLATE
          </button>

          <button
            className="btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.25), rgba(157, 78, 221, 0.3))',
              borderColor: 'var(--cyber-cyan)',
              boxShadow: '0 0 15px var(--cyber-cyan-glow)'
            }}
            onClick={handleScanCctvFootages}
            disabled={isScanning}
          >
            {isScanning ? <Loader2 size={15} className="spin" /> : <Video size={15} />}
            SCAN ALL CCTV FEEDS
          </button>
        </div>
      </div>

      {/* Preset Quick-Pick Chips */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: -4 }}>
        <span className="cyber-mono" style={{ fontSize: '10px', fontWeight: '700', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
          <Sparkles size={13} style={{ color: 'var(--cyber-cyan)' }} /> DEMO TARGET PLATES:
        </span>
        {PRESET_PLATES.map((item) => (
          <button
            key={item.plate}
            onClick={() => selectPreset(item.plate)}
            style={{
              background: query === item.plate ? 'rgba(0, 240, 255, 0.15)' : 'rgba(13, 24, 51, 0.7)',
              color: query === item.plate ? 'var(--cyber-cyan)' : 'var(--text-secondary)',
              border: query === item.plate ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
              padding: '4px 10px',
              borderRadius: '4px',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.15s ease',
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: item.color, boxShadow: `0 0 6px ${item.color}` }}></span>
            <b>{item.plate}</b>
            <span style={{ fontSize: '9px', opacity: 0.75 }}>({item.label})</span>
          </button>
        ))}
      </div>

      {/* eGujCop & VAHAN National Police / Transport Registry Intercept Banner */}
      {profile.isBlacklisted ? (
        <div
          style={{
            background: 'rgba(255, 0, 85, 0.12)',
            border: '1px solid var(--cyber-pink)',
            borderRadius: '4px',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 0 20px var(--cyber-pink-glow)',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ background: 'var(--cyber-pink)', padding: '8px', borderRadius: '4px', color: '#030712', display: 'flex' }}>
              <ShieldAlert size={24} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span className="cyber-mono" style={{ fontWeight: '800', color: 'var(--cyber-pink)', fontSize: '13px', letterSpacing: '0.5px' }}>
                  CRITICAL INTERCEPT: eGujCop / VAHAN HOTLIST MATCH
                </span>
                <span
                  className="cyber-mono"
                  style={{
                    background: 'rgba(255, 0, 85, 0.25)',
                    color: '#ffffff',
                    fontSize: '9px',
                    fontWeight: '800',
                    padding: '2px 6px',
                    borderRadius: '2px',
                    border: '1px solid var(--cyber-pink)'
                  }}
                >
                  eGujCop CCTNS FIR #2026/8492
                </span>
                <span
                  className="cyber-mono"
                  style={{
                    background: 'rgba(255, 183, 0, 0.2)',
                    color: 'var(--cyber-amber)',
                    fontSize: '9px',
                    fontWeight: '800',
                    padding: '2px 6px',
                    borderRadius: '2px',
                    border: '1px solid var(--cyber-amber)'
                  }}
                >
                  VAHAN-4 STOLEN VEHICLE
                </span>
              </div>
              <div className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: 4 }}>
                Target Plate <b style={{ color: '#ffffff' }}>{profile.plate}</b> ({profile.model}) • Flag: <b style={{ color: 'var(--cyber-pink)' }}>{profile.blacklistReason || 'Stolen Vehicle / Police Alert'}</b>
                {profile.ownerName && (
                  <span> • Reg Owner: <b style={{ color: '#ffffff' }}>{profile.ownerName}</b> • RTO: <b style={{ color: 'var(--cyber-cyan)' }}>{profile.rtoAuthority || 'GJ-01'}</b></span>
                )}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="cyber-mono"
              style={{
                background: 'var(--cyber-pink)',
                color: '#030712',
                fontSize: '11px',
                fontWeight: '800',
                padding: '6px 14px',
                borderRadius: '4px',
                letterSpacing: '0.5px',
                boxShadow: '0 0 12px var(--cyber-pink-glow)'
              }}
            >
              ACTIVE INTERCEPT DIRECTIVE
            </span>
          </div>
        </div>
      ) : (
        <div
          style={{
            background: 'rgba(0, 240, 255, 0.06)',
            border: '1px solid rgba(0, 240, 255, 0.25)',
            borderRadius: '4px',
            padding: '10px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CheckCircle2 size={16} color="var(--cyber-green)" />
            <div className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
              DATABASE CROSS-REFERENCE: <b style={{ color: 'var(--cyber-cyan)' }}>{profile.databaseSource || 'VAHAN-4 National Vehicle Registry'}</b>
              {profile.ownerName && <span> • OWNER: <b style={{ color: '#ffffff' }}>{profile.ownerName}</b></span>}
              {profile.rtoAuthority && <span> • RTO: <b style={{ color: '#ffffff' }}>{profile.rtoAuthority}</b></span>}
            </div>
          </div>
          <span
            className="cyber-mono"
            style={{
              background: 'rgba(0, 255, 102, 0.12)',
              color: 'var(--cyber-green)',
              fontSize: '10px',
              fontWeight: '700',
              padding: '3px 8px',
              borderRadius: '3px',
              border: '1px solid rgba(0, 255, 102, 0.3)'
            }}
          >
            {profile.vahanStatus || 'VAHAN VERIFIED CLEAR'}
          </span>
        </div>
      )}

      {/* Route Journey Metrics Overview Bar */}
      {routeMetrics && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
          }}
        >
          <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: 'rgba(0, 240, 255, 0.1)', color: 'var(--cyber-cyan)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
              <Video size={18} />
            </div>
            <div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>CCTV NODES VISITED</div>
              <div className="cyber-mono" style={{ fontSize: '17px', fontWeight: '800', color: '#ffffff' }}>
                {routeMetrics.totalCheckpoints} NODES
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: 'rgba(0, 255, 102, 0.1)', color: 'var(--cyber-green)', padding: '10px', borderRadius: '4px', border: '1px solid rgba(0, 255, 102, 0.3)' }}>
              <Navigation size={18} />
            </div>
            <div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>RECONSTRUCTED DISTANCE</div>
              <div className="cyber-mono" style={{ fontSize: '17px', fontWeight: '800', color: '#ffffff' }}>
                {routeMetrics.totalDistanceKm} KM
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: 'rgba(255, 183, 0, 0.1)', color: 'var(--cyber-amber)', padding: '10px', borderRadius: '4px', border: '1px solid rgba(255, 183, 0, 0.3)' }}>
              <Clock size={18} />
            </div>
            <div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>FIRST SIGHTED (ENTRY)</div>
              <div className="cyber-mono" style={{ fontSize: '13px', fontWeight: '800', color: '#ffffff' }}>
                {routeMetrics.startCamera}
              </div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{profile.firstSeen}</div>
            </div>
          </div>

          <div className="card" style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: 'rgba(255, 0, 85, 0.1)', color: 'var(--cyber-pink)', padding: '10px', borderRadius: '4px', border: '1px solid rgba(255, 0, 85, 0.3)' }}>
              <MapPin size={18} />
            </div>
            <div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>LAST SIGHTED (CHECKPOINT)</div>
              <div className="cyber-mono" style={{ fontSize: '13px', fontWeight: '800', color: '#ffffff' }}>
                {routeMetrics.lastCamera}
              </div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>{profile.lastSeen}</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout: Vehicle Card & Reconstructed Route Map */}
      <div className="tracking-layout" style={{ height: 'auto', gridTemplateColumns: '300px 1fr' }}>
        {/* Left Side: Vehicle Profile Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card vehicle-profile-card" style={{ padding: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 className="cyber-mono" style={{ margin: 0, fontSize: '12px', color: 'var(--cyber-cyan)' }}>TARGET PROFILE</h4>
              <span
                className="cyber-mono"
                style={{
                  background: profile.isBlacklisted ? 'rgba(255, 0, 85, 0.15)' : 'rgba(0, 255, 102, 0.15)',
                  color: profile.isBlacklisted ? 'var(--cyber-pink)' : 'var(--cyber-green)',
                  border: profile.isBlacklisted ? '1px solid var(--cyber-pink)' : '1px solid var(--cyber-green)',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  fontSize: '9px',
                  fontWeight: '800',
                }}
              >
                {profile.isBlacklisted ? 'FLAGGED' : 'VERIFIED'}
              </span>
            </div>

            {/* Indian High Security Registration Plate Style Display */}
            <div
              style={{
                marginTop: '14px',
                border: '1px solid var(--border-color)',
                borderRadius: '4px',
                background: '#030712',
                padding: '6px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                boxShadow: '0 0 10px rgba(0, 240, 255, 0.1)',
              }}
            >
              <div
                style={{
                  background: '#1D4ED8',
                  color: '#FFFFFF',
                  borderRadius: '2px',
                  padding: '2px 5px',
                  fontSize: '9px',
                  fontWeight: '800',
                  textAlign: 'center',
                  lineHeight: '1.1',
                  fontFamily: 'monospace'
                }}
              >
                🇮🇳<br />IND
              </div>
              <div
                className="cyber-mono"
                style={{
                  fontSize: '20px',
                  fontWeight: '800',
                  letterSpacing: '2px',
                  color: '#ffffff',
                }}
              >
                {profile.plate || query}
              </div>
            </div>

            <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-secondary)', marginTop: 10 }}>
              {profile.model || 'Registered City Vehicle'}
            </div>

            <div
              style={{
                height: 95,
                background: 'rgba(3, 7, 18, 0.8)',
                borderRadius: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 12,
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Car size={42} color={profile.isBlacklisted ? 'var(--cyber-pink)' : 'var(--cyber-cyan)'} />
            </div>

            <div className="meta-row" style={{ marginTop: 12 }}>
              <span>VEHICLE CLASS</span> <b>{(profile.type || 'car').toUpperCase()}</b>
            </div>
            <div className="meta-row">
              <span>FIRST SIGHTED</span> <b>{profile.firstSeen || '10 May, 08:15 AM'}</b>
            </div>
            <div className="meta-row">
              <span>LAST SIGHTED</span> <b>{profile.lastSeen || '10 May, 10:21 PM'}</b>
            </div>
            <div className="meta-row">
              <span>ROUTE STATUS</span>{' '}
              <b style={{ color: routeMetrics?.status?.includes('Exit') ? 'var(--cyber-pink)' : 'var(--cyber-green)' }}>
                {routeMetrics?.status || 'IN TRANSIT'}
              </b>
            </div>

            {/* Official Police Database Cross-Reference Section */}
            <div style={{ marginTop: 14, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-cyan)', fontWeight: '700', marginBottom: 6, letterSpacing: '0.5px' }}>
                eGujCop / VAHAN-4 REGISTRY
              </div>
              <div className="meta-row">
                <span>DATABASE</span> <b style={{ fontSize: '10px' }}>{profile.databaseSource ? 'eGujCop + VAHAN-4' : 'VAHAN-4'}</b>
              </div>
              {profile.ownerName && (
                <div className="meta-row">
                  <span>REG. OWNER</span> <b style={{ color: '#ffffff' }}>{profile.ownerName}</b>
                </div>
              )}
              {profile.rtoAuthority && (
                <div className="meta-row">
                  <span>RTO JURISDICTION</span> <b>{profile.rtoAuthority}</b>
                </div>
              )}
              {profile.chassisNumber && (
                <div className="meta-row">
                  <span>CHASSIS NO.</span> <b style={{ fontSize: '10px' }}>{profile.chassisNumber}</b>
                </div>
              )}
              {profile.engineNumber && (
                <div className="meta-row">
                  <span>ENGINE NO.</span> <b style={{ fontSize: '10px' }}>{profile.engineNumber}</b>
                </div>
              )}
              {profile.insuranceStatus && (
                <div className="meta-row">
                  <span>INSURANCE</span> <b style={{ color: 'var(--cyber-green)', fontSize: '10px' }}>{profile.insuranceStatus}</b>
                </div>
              )}
              {profile.pucStatus && (
                <div className="meta-row" style={{ borderBottom: 'none' }}>
                  <span>PUC COMPLIANCE</span> <b style={{ color: 'var(--cyber-green)', fontSize: '10px' }}>{profile.pucStatus}</b>
                </div>
              )}
            </div>
          </div>

          {/* Quick Route Highlights Card */}
          <div className="card" style={{ padding: '16px' }}>
            <h5 className="cyber-mono" style={{ margin: '0 0 10px 0', fontSize: '11px', color: 'var(--text-muted)' }}>
              NODE SEQUENCE CHRONOLOGY
            </h5>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {history.map((h, i) => (
                <div
                  key={h.id || i}
                  onClick={() => {
                    playCyberBeep(900, 'sine', 0.04);
                    setActiveWaypointIndex(i);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7px 10px',
                    borderRadius: '4px',
                    background: activeWaypointIndex === i ? 'rgba(0, 240, 255, 0.15)' : 'rgba(3, 7, 18, 0.6)',
                    border: activeWaypointIndex === i ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="cyber-mono"
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background:
                          i === 0 ? 'var(--cyber-green)' : i === history.length - 1 ? 'var(--cyber-pink)' : 'var(--cyber-cyan)',
                        color: '#030712',
                        fontSize: '10px',
                        fontWeight: '800',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {i + 1}
                    </span>
                    <span className="cyber-mono" style={{ fontSize: '11px', fontWeight: '700', color: '#ffffff' }}>
                      {h.camera}
                    </span>
                  </div>
                  <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {h.time?.split(' ').slice(-2).join(' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side: Reconstructed Route Map & Interactive Journey Stepper */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Map Card with Route Playback Simulator Bar */}
          <div className="card" style={{ padding: 0, overflow: 'hidden', position: 'relative' }}>
            {/* Playback Control Overlay Bar */}
            <div
              style={{
                position: 'absolute',
                top: 14,
                left: 14,
                right: 14,
                zIndex: 1000,
                background: 'rgba(5, 8, 17, 0.92)',
                backdropFilter: 'blur(12px)',
                border: '1px solid var(--border-color)',
                borderRadius: '4px',
                padding: '8px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.6)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  onClick={handleTogglePlay}
                  className="btn-primary"
                  style={{
                    background: isPlaying ? 'var(--cyber-pink)' : 'var(--cyber-cyan)',
                    color: '#030712',
                    padding: '5px 12px',
                    fontSize: '11px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  <span className="cyber-mono">{isPlaying ? 'PAUSE ROUTE' : 'PLAY ROUTE'}</span>
                </button>

                <button
                  onClick={handleStepBack}
                  title="Previous Checkpoint"
                  className="custom-select"
                  style={{ padding: '4px 8px', fontSize: '11px' }}
                >
                  ◀
                </button>

                <button
                  onClick={handleStepForward}
                  title="Next Checkpoint"
                  className="custom-select"
                  style={{ padding: '4px 8px', fontSize: '11px' }}
                >
                  ▶
                </button>

                <button
                  onClick={handleResetPlayback}
                  title="Reset to Full Overview"
                  className="custom-select"
                  style={{ padding: '4px 8px', fontSize: '11px', display: 'flex', alignItems: 'center', gap: 4 }}
                >
                  <RotateCcw size={12} /> <span className="cyber-mono">RESET</span>
                </button>
              </div>

              {/* Status Indicator inside Playback HUD */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {activeWaypointIndex !== null ? (
                  <span
                    className="cyber-mono"
                    style={{
                      background: 'rgba(255, 183, 0, 0.15)',
                      color: 'var(--cyber-amber)',
                      border: '1px solid var(--cyber-amber)',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      fontSize: '10px',
                      fontWeight: '700',
                    }}
                  >
                    CHECKPOINT #{activeWaypointIndex + 1} ACTIVE: {history[activeWaypointIndex]?.camera} ({history[activeWaypointIndex]?.time})
                  </span>
                ) : (
                  <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    ALL {history.length} CHECKPOINTS ACTIVE • READY FOR PLAYBACK
                  </span>
                )}
              </div>
            </div>

            {/* Reconstructed Tactical Leaflet Map View */}
            <MapView
              height="380px"
              route={route}
              waypoints={history}
              activeWaypointIndex={activeWaypointIndex}
              onSelectWaypoint={(idx) => {
                playCyberBeep(900, 'sine', 0.04);
                setActiveWaypointIndex(idx);
              }}
            />
          </div>

          {/* Full Chronological Checkpoints Data Table */}
          <div className="card">
            <div className="card-header">
              <h3 className="cyber-mono">INTER-CAMERA SIGHTINGS & CONFIDENCE AUDIT</h3>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-cyan)' }}>
                {history.length} RECONSTRUCTED CHECKPOINTS
              </span>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>STEP #</th>
                  <th>TIMESTAMP</th>
                  <th>NODE ID</th>
                  <th>LOCATION / SECTOR</th>
                  <th>CHECKPOINT EVENT</th>
                  <th>CONFIDENCE</th>
                  <th>RADAR ACTION</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, idx) => (
                  <tr key={h.id || idx}>
                    <td>
                      <span
                        className="cyber-mono"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background:
                            idx === 0 ? 'var(--cyber-green)' : idx === history.length - 1 ? 'var(--cyber-pink)' : 'var(--cyber-cyan)',
                          color: '#030712',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                          fontWeight: '800',
                        }}
                      >
                        {idx + 1}
                      </span>
                    </td>
                    <td>{h.time}</td>
                    <td>
                      <b style={{ color: 'var(--cyber-cyan)' }}>{h.camera}</b>
                      {h.cameraName && <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block' }}>{h.cameraName}</span>}
                    </td>
                    <td>{h.location}</td>
                    <td>
                      <span
                        className="tag-status"
                        style={{
                          background:
                            h.event === 'Entry' ? 'rgba(0, 255, 102, 0.15)' : h.event === 'Exit' ? 'rgba(255, 0, 85, 0.15)' : 'rgba(0, 240, 255, 0.15)',
                          color:
                            h.event === 'Entry' ? 'var(--cyber-green)' : h.event === 'Exit' ? 'var(--cyber-pink)' : 'var(--cyber-cyan)',
                          border:
                            h.event === 'Entry' ? '1px solid var(--cyber-green)' : h.event === 'Exit' ? '1px solid var(--cyber-pink)' : '1px solid var(--cyber-cyan)'
                        }}
                      >
                        {h.event.toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <b style={{ color: 'var(--cyber-green)' }}>{Math.round((h.confidence || 0.94) * 100)}%</b>
                    </td>
                    <td>
                      <button
                        onClick={() => {
                          playCyberBeep(900, 'sine', 0.04);
                          setActiveWaypointIndex(idx);
                        }}
                        className="btn-primary"
                        style={{
                          background: activeWaypointIndex === idx ? 'var(--cyber-amber)' : 'transparent',
                          color: activeWaypointIndex === idx ? '#030712' : 'var(--cyber-cyan)',
                          borderColor: activeWaypointIndex === idx ? 'var(--cyber-amber)' : 'var(--border-color)',
                          padding: '3px 8px',
                          fontSize: '10px',
                        }}
                      >
                        {activeWaypointIndex === idx ? 'FOCUSED' : 'LOCATE'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Multi-CCTV Footage Inspection Modal */}
      {showScanModal && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-content" style={{ maxWidth: '640px', width: '90%', background: 'rgba(8, 15, 33, 0.96)', border: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ background: 'rgba(0, 240, 255, 0.15)', color: 'var(--cyber-cyan)', padding: '6px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <Video size={20} />
                </div>
                <div>
                  <h3 className="cyber-mono" style={{ margin: 0, fontSize: '14px', fontWeight: '800', color: '#ffffff' }}>
                    MULTI-CCTV FOOTAGE POOL SCANNER
                  </h3>
                  <p className="cyber-mono" style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    SCANNING CAMERA NETWORK FOR TARGET PLATE: <b style={{ color: 'var(--cyber-cyan)' }}>{query}</b>
                  </p>
                </div>
              </div>

              {!isScanning && (
                <button
                  onClick={() => setShowScanModal(false)}
                  style={{
                    background: 'rgba(13, 24, 51, 0.8)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '4px',
                    width: 28,
                    height: 28,
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: '700',
                    color: 'var(--text-secondary)'
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Progress Bar */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: 6 }}>
                <span className="cyber-mono" style={{ fontWeight: '700', color: 'var(--text-secondary)' }}>
                  {isScanning ? 'INSPECTING CAMERA VIDEO FOOTAGES (YOLO + PADDLEOCR)...' : 'SCAN COMPLETE! TRAJECTORY RECONSTRUCTED.'}
                </span>
                <span className="cyber-mono" style={{ fontWeight: '800', color: 'var(--cyber-cyan)' }}>{scanProgress}%</span>
              </div>
              <div style={{ width: '100%', height: 6, background: 'rgba(3, 7, 18, 0.8)', borderRadius: 2, overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
                <div
                  style={{
                    width: `${scanProgress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, var(--cyber-cyan), var(--cyber-green))',
                    boxShadow: '0 0 10px var(--cyber-cyan-glow)',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>

            {/* Camera Scan Results List */}
            <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {scanCameras.map((cam) => (
                <div
                  key={cam.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '4px',
                    background: cam.matched ? 'rgba(0, 255, 102, 0.1)' : 'rgba(3, 7, 18, 0.6)',
                    border: cam.matched ? '1px solid var(--cyber-green)' : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {cam.matched ? (
                      <CheckCircle2 size={16} color="var(--cyber-green)" />
                    ) : isScanning ? (
                      <Loader2 size={14} className="spin" color="var(--cyber-cyan)" />
                    ) : (
                      <span style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--border-subtle)', display: 'inline-block' }} />
                    )}
                    <div>
                      <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '700', color: '#ffffff' }}>{cam.name}</div>
                      <div className="cyber-mono" style={{ fontSize: '10px', color: cam.matched ? 'var(--cyber-green)' : 'var(--text-muted)' }}>{cam.status}</div>
                    </div>
                  </div>

                  {cam.matched && (
                    <span
                      className="cyber-mono"
                      style={{
                        background: 'rgba(0, 255, 102, 0.2)',
                        color: 'var(--cyber-green)',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '9px',
                        fontWeight: '800',
                        border: '1px solid var(--cyber-green)',
                        boxShadow: '0 0 6px var(--cyber-green-glow)'
                      }}
                    >
                      MATCH SIGHTED
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Footer */}
            <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                className="btn-primary"
                onClick={() => {
                  playCyberBeep(1100, 'sine', 0.05);
                  setShowScanModal(false);
                }}
                disabled={isScanning}
                style={{ padding: '8px 18px', fontSize: '12px' }}
              >
                {isScanning ? 'ANALYZING FOOTAGES...' : 'VIEW RECONSTRUCTED ROUTE ON RADAR'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
