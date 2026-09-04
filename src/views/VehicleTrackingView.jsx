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

const PRESET_PLATES = [
  { plate: 'GJ01AB1234', label: 'Creta (Stolen / Blacklisted)', color: '#EF4444' },
  { plate: 'GJ05CD5678', label: 'City (Arterial Movement)', color: '#3B82F6' },
  { plate: 'GJ03EF9012', label: 'Swift (SG Highway Transit)', color: '#10B981' },
  { plate: 'MH12DE3456', label: 'Fortuner (Cargo Route / Alert)', color: '#F59E0B' },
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
    if (!isPlaying && (activeWaypointIndex === null || activeWaypointIndex >= history.length - 1)) {
      setActiveWaypointIndex(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    setActiveWaypointIndex((prev) => (prev === null || prev >= history.length - 1 ? 0 : prev + 1));
  };

  const handleStepBack = () => {
    setIsPlaying(false);
    setActiveWaypointIndex((prev) => (prev === null || prev <= 0 ? history.length - 1 : prev - 1));
  };

  const handleResetPlayback = () => {
    setIsPlaying(false);
    setActiveWaypointIndex(null);
  };

  const selectPreset = (plate) => {
    setQuery(plate);
    loadTrackingData(plate);
  };

  return (
    <section className="content-body" style={{ overflowY: 'auto', paddingBottom: '30px' }}>
      {/* Top Bar with Number Plate Search and CCTV Scanner */}
      <div className="section-top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '700', color: '#0F172A' }}>
              Multi-CCTV Vehicle Search & Route Reconstruction
            </h2>
            <span
              style={{
                background: '#EEF2FF',
                color: '#4F46E5',
                padding: '3px 10px',
                borderRadius: '12px',
                fontSize: '11px',
                fontWeight: '700',
                letterSpacing: '0.4px',
              }}
            >
              ANPR + CROSS-CAMERA TRACKING
            </span>
          </div>
          <p style={{ margin: '4px 0 0 0', color: '#64748B', fontSize: '13px' }}>
            Enter a license plate to scan all city CCTV camera footages, identify camera sightings, and plot the complete transit route.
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
                padding: '9px 12px',
                fontWeight: '700',
                letterSpacing: '1px',
                textTransform: 'uppercase',
                border: '1.5px solid #CBD5E1',
                borderRadius: '8px',
                fontSize: '14px',
                background: '#FFFFFF',
              }}
              placeholder="e.g. GJ01AB1234"
              value={query}
              onChange={(e) => setQuery(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && loadTrackingData(query)}
            />
          </div>

          <button
            className="btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '9px 16px',
              borderRadius: '8px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
            onClick={() => loadTrackingData(query)}
            disabled={loading}
          >
            {loading ? <Loader2 size={16} className="spin" /> : <Search size={16} />}
            Search Plate
          </button>

          <button
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              padding: '9px 16px',
              borderRadius: '8px',
              background: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
              color: '#FFFFFF',
              border: 'none',
              fontWeight: '600',
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)',
              transition: 'transform 0.15s ease',
            }}
            onClick={handleScanCctvFootages}
            disabled={isScanning}
          >
            {isScanning ? <Loader2 size={16} className="spin" /> : <Video size={16} />}
            Scan All CCTV Footages
          </button>
        </div>
      </div>

      {/* Preset Quick-Pick Chips */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: -4 }}>
        <span style={{ fontSize: '11px', fontWeight: '600', color: '#64748B', display: 'flex', alignItems: 'center', gap: 4 }}>
          <Sparkles size={13} color="#4F46E5" /> Try Demo Plates:
        </span>
        {PRESET_PLATES.map((item) => (
          <button
            key={item.plate}
            onClick={() => selectPreset(item.plate)}
            style={{
              background: query === item.plate ? '#4F46E5' : '#FFFFFF',
              color: query === item.plate ? '#FFFFFF' : '#334155',
              border: query === item.plate ? '1px solid #4F46E5' : '1px solid #E2E8F0',
              padding: '4px 10px',
              borderRadius: '16px',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
              transition: 'all 0.15s ease',
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: item.color }}></span>
            <b>{item.plate}</b>
            <span style={{ fontSize: '10px', opacity: query === item.plate ? 0.9 : 0.65 }}>({item.label})</span>
          </button>
        ))}
      </div>

      {/* Blacklist Warning Banner if vehicle is flagged */}
      {profile.isBlacklisted && (
        <div
          style={{
            background: 'linear-gradient(90deg, #FFF1F2 0%, #FFE4E6 100%)',
            border: '1px solid #FDA4AF',
            borderRadius: '10px',
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 2px 8px rgba(225, 29, 72, 0.08)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#E11D48', padding: '7px', borderRadius: '8px', color: '#fff', display: 'flex' }}>
              <ShieldAlert size={20} />
            </div>
            <div>
              <div style={{ fontWeight: '700', color: '#9F1239', fontSize: '14px' }}>
                CRITICAL ALERT: BLACKLISTED VEHICLE DETECTED
              </div>
              <div style={{ color: '#BE123C', fontSize: '12px', marginTop: 2 }}>
                Plate <b>{profile.plate}</b> is actively flagged by Law Enforcement. Reason: <b>{profile.blacklistReason || 'Stolen / Wanted in Incident'}</b>
              </div>
            </div>
          </div>
          <span
            style={{
              background: '#E11D48',
              color: '#fff',
              fontSize: '11px',
              fontWeight: '800',
              padding: '4px 10px',
              borderRadius: '6px',
              letterSpacing: '0.5px',
            }}
          >
            ACTIVE INTERCEPT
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
          <div className="card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#EEF2FF', color: '#4F46E5', padding: '10px', borderRadius: '10px' }}>
              <Video size={20} />
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>CCTV CAMERAS VISITED</div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#0F172A' }}>
                {routeMetrics.totalCheckpoints} Cameras
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#CCFBF1', color: '#0D9488', padding: '10px', borderRadius: '10px' }}>
              <Navigation size={20} />
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>RECONSTRUCTED DISTANCE</div>
              <div style={{ fontSize: '18px', fontWeight: '800', color: '#0F172A' }}>
                {routeMetrics.totalDistanceKm} km
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#FEF3C7', color: '#D97706', padding: '10px', borderRadius: '10px' }}>
              <Clock size={20} />
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>FIRST SIGHTED (ENTRY)</div>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#0F172A' }}>
                {routeMetrics.startCamera}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{profile.firstSeen}</div>
            </div>
          </div>

          <div className="card" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ background: '#FFE4E6', color: '#E11D48', padding: '10px', borderRadius: '10px' }}>
              <MapPin size={20} />
            </div>
            <div>
              <div style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>LAST SIGHTED (CHECKPOINT)</div>
              <div style={{ fontSize: '14px', fontWeight: '700', color: '#0F172A' }}>
                {routeMetrics.lastCamera}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>{profile.lastSeen}</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Layout: Vehicle Card & Reconstructed Route Map */}
      <div className="tracking-layout" style={{ height: 'auto', gridTemplateColumns: '290px 1fr' }}>
        {/* Left Side: Vehicle Profile Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card vehicle-profile-card" style={{ padding: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#0F172A' }}>Vehicle Profile</h4>
              <span
                style={{
                  background: profile.isBlacklisted ? '#FFE4E6' : '#DCFCE7',
                  color: profile.isBlacklisted ? '#E11D48' : '#15803D',
                  padding: '2px 8px',
                  borderRadius: '12px',
                  fontSize: '10px',
                  fontWeight: '700',
                }}
              >
                {profile.isBlacklisted ? 'FLAGGED' : 'VERIFIED'}
              </span>
            </div>

            {/* Indian High Security Registration Plate Style Display */}
            <div
              style={{
                marginTop: '14px',
                border: '2px solid #0F172A',
                borderRadius: '8px',
                background: '#FEF08A',
                padding: '6px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
              }}
            >
              <div
                style={{
                  background: '#1D4ED8',
                  color: '#FFFFFF',
                  borderRadius: '4px',
                  padding: '2px 5px',
                  fontSize: '9px',
                  fontWeight: '800',
                  textAlign: 'center',
                  lineHeight: '1.1',
                }}
              >
                🇮🇳<br />IND
              </div>
              <div
                style={{
                  fontSize: '20px',
                  fontWeight: '800',
                  letterSpacing: '2px',
                  fontFamily: 'monospace',
                  color: '#0F172A',
                }}
              >
                {profile.plate || query}
              </div>
            </div>

            <div style={{ fontSize: '13px', fontWeight: '600', color: '#475569', marginTop: 10 }}>
              {profile.model || 'Registered City Vehicle'}
            </div>

            <div
              style={{
                height: 100,
                background: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 100%)',
                borderRadius: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: 12,
                border: '1px solid #E2E8F0',
              }}
            >
              <Car size={46} color={profile.isBlacklisted ? '#E11D48' : '#4F46E5'} />
            </div>

            <div className="meta-row" style={{ marginTop: 14 }}>
              <span>Vehicle Type</span> <b>{(profile.type || 'car').toUpperCase()}</b>
            </div>
            <div className="meta-row">
              <span>First Sighted</span> <b>{profile.firstSeen || '10 May, 08:15 AM'}</b>
            </div>
            <div className="meta-row">
              <span>Last Sighted</span> <b>{profile.lastSeen || '10 May, 10:21 PM'}</b>
            </div>
            <div className="meta-row" style={{ borderBottom: 'none' }}>
              <span>Route Status</span>{' '}
              <b style={{ color: routeMetrics?.status?.includes('Exit') ? '#E11D48' : '#10B981' }}>
                {routeMetrics?.status || 'In Transit'}
              </b>
            </div>
          </div>

          {/* Quick Route Highlights Card */}
          <div className="card" style={{ padding: '16px' }}>
            <h5 style={{ margin: '0 0 10px 0', fontSize: '12px', fontWeight: '700', color: '#475569', letterSpacing: '0.3px' }}>
              INTER-CAMERA SEQUENCE
            </h5>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {history.map((h, i) => (
                <div
                  key={h.id || i}
                  onClick={() => setActiveWaypointIndex(i)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '7px 10px',
                    borderRadius: '6px',
                    background: activeWaypointIndex === i ? '#EEF2FF' : '#F8FAFC',
                    border: activeWaypointIndex === i ? '1px solid #4F46E5' : '1px solid #E2E8F0',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        background:
                          i === 0 ? '#10B981' : i === history.length - 1 ? '#E11D48' : '#4F46E5',
                        color: '#fff',
                        fontSize: '10px',
                        fontWeight: '700',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {i + 1}
                    </span>
                    <span style={{ fontSize: '12px', fontWeight: '600', color: '#1E293B' }}>
                      {h.camera}
                    </span>
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748B' }}>{h.time?.split(' ').slice(-2).join(' ')}</span>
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
                background: 'rgba(255, 255, 255, 0.95)',
                backdropFilter: 'blur(10px)',
                border: '1px solid #E2E8F0',
                borderRadius: '10px',
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  onClick={handleTogglePlay}
                  style={{
                    background: isPlaying ? '#EF4444' : '#4F46E5',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    fontSize: '12px',
                    fontWeight: '700',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    boxShadow: '0 2px 6px rgba(79, 70, 229, 0.3)',
                  }}
                >
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                  {isPlaying ? 'Pause Simulation' : 'Play Route'}
                </button>

                <button
                  onClick={handleStepBack}
                  title="Previous Checkpoint"
                  style={{
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                >
                  ◀
                </button>

                <button
                  onClick={handleStepForward}
                  title="Next Checkpoint"
                  style={{
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    cursor: 'pointer',
                    display: 'flex',
                  }}
                >
                  ▶
                </button>

                <button
                  onClick={handleResetPlayback}
                  title="Reset to Full Overview"
                  style={{
                    background: '#F1F5F9',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '11px',
                    fontWeight: '600',
                    color: '#475569',
                  }}
                >
                  <RotateCcw size={13} /> Reset
                </button>
              </div>

              {/* Status Indicator */}
              <div style={{ fontSize: '12px', fontWeight: '600', color: '#1E293B', display: 'flex', alignItems: 'center', gap: 6 }}>
                {activeWaypointIndex !== null && history[activeWaypointIndex] ? (
                  <>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#F59E0B' }}></span>
                    Checkpoint {activeWaypointIndex + 1} of {history.length}:{' '}
                    <b>{history[activeWaypointIndex].cameraName || history[activeWaypointIndex].camera}</b>{' '}
                    ({history[activeWaypointIndex].time})
                  </>
                ) : (
                  <>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981' }}></span>
                    Viewing Complete Reconstructed Route ({history.length} CCTV Checkpoints)
                  </>
                )}
              </div>
            </div>

            {/* Leaflet Map Display */}
            <div style={{ height: '360px' }}>
              <MapView
                height="360px"
                route={route}
                waypoints={history}
                activeWaypointIndex={activeWaypointIndex}
                onSelectWaypoint={(idx) => setActiveWaypointIndex(idx)}
              />
            </div>
          </div>

          {/* Interactive Journey Stepper / Timeline (CCTV Breadcrumbs) */}
          <div className="card" style={{ padding: '18px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div>
                <h4 style={{ margin: 0, fontSize: '15px', fontWeight: '700', color: '#0F172A' }}>
                  Chronological Journey Stepper
                </h4>
                <p style={{ margin: '2px 0 0 0', color: '#64748B', fontSize: '12px' }}>
                  Click on any CCTV camera checkpoint below to inspect detection confidence, location, and map coordinates.
                </p>
              </div>
              <span style={{ fontSize: '11px', color: '#64748B', fontWeight: '600' }}>
                {history.length} SIGHTINGS DETECTED
              </span>
            </div>

            {/* Stepper Cards Row */}
            <div
              style={{
                display: 'flex',
                gap: 10,
                overflowX: 'auto',
                paddingBottom: '8px',
              }}
            >
              {history.map((h, index) => {
                const isFirst = index === 0;
                const isLast = index === history.length - 1;
                const isSelected = activeWaypointIndex === index;

                return (
                  <div
                    key={h.id || index}
                    onClick={() => setActiveWaypointIndex(index)}
                    style={{
                      flex: '0 0 190px',
                      background: isSelected ? '#EEF2FF' : '#F8FAFC',
                      border: isSelected ? '2px solid #4F46E5' : '1px solid #E2E8F0',
                      borderRadius: '10px',
                      padding: '12px',
                      cursor: 'pointer',
                      boxShadow: isSelected ? '0 4px 12px rgba(79, 70, 229, 0.18)' : 'none',
                      transition: 'all 0.18s ease',
                      position: 'relative',
                    }}
                  >
                    {/* Header badge */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <span
                        style={{
                          background: isFirst ? '#10B981' : isLast ? '#E11D48' : '#4F46E5',
                          color: '#fff',
                          padding: '2px 7px',
                          borderRadius: '10px',
                          fontWeight: '800',
                          fontSize: '10px',
                        }}
                      >
                        #{index + 1} {isFirst ? 'ENTRY' : isLast ? 'EXIT' : 'IN TRANSIT'}
                      </span>
                      <span style={{ fontSize: '10px', color: '#64748B', fontWeight: '600' }}>
                        {Math.round((h.confidence || 0.94) * 100)}% Match
                      </span>
                    </div>

                    <div style={{ fontWeight: '700', fontSize: '13px', color: '#0F172A', marginTop: 4 }}>
                      {h.camera}
                    </div>

                    <div style={{ fontSize: '11px', color: '#475569', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      📍 {h.location}
                    </div>

                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: 6, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={12} /> {h.time}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sighting Logs Table */}
          <div className="card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#0F172A' }}>
                Reconstructed CCTV Log Records
              </h4>
              <span style={{ fontSize: '11px', color: '#64748B' }}>
                Sorted chronologically by inter-camera detection timestamp
              </span>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Seq #</th>
                  <th>Timestamp</th>
                  <th>Camera Node</th>
                  <th>Location / Zone</th>
                  <th>Transit Event</th>
                  <th>Confidence</th>
                  <th>Map Action</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h, idx) => (
                  <tr
                    key={h.id || idx}
                    style={{
                      background: activeWaypointIndex === idx ? '#EEF2FF' : 'transparent',
                      fontWeight: activeWaypointIndex === idx ? '600' : 'normal',
                    }}
                  >
                    <td>
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: '50%',
                          background:
                            idx === 0 ? '#10B981' : idx === history.length - 1 ? '#E11D48' : '#4F46E5',
                          color: '#fff',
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
                      <b>{h.camera}</b>
                      {h.cameraName && <span style={{ color: '#64748B', fontSize: '11px', display: 'block' }}>{h.cameraName}</span>}
                    </td>
                    <td>{h.location}</td>
                    <td>
                      <span
                        className="tag-status"
                        style={{
                          background:
                            h.event === 'Entry' ? '#DCFCE7' : h.event === 'Exit' ? '#FFE4E6' : '#EEF2FF',
                          color:
                            h.event === 'Entry' ? '#15803D' : h.event === 'Exit' ? '#BE123C' : '#4338CA',
                        }}
                      >
                        {h.event}
                      </span>
                    </td>
                    <td>
                      <b style={{ color: '#059669' }}>{Math.round((h.confidence || 0.94) * 100)}%</b>
                    </td>
                    <td>
                      <button
                        onClick={() => setActiveWaypointIndex(idx)}
                        style={{
                          background: activeWaypointIndex === idx ? '#4F46E5' : '#F1F5F9',
                          color: activeWaypointIndex === idx ? '#fff' : '#475569',
                          border: 'none',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: '600',
                          cursor: 'pointer',
                        }}
                      >
                        {activeWaypointIndex === idx ? 'Focused' : 'Locate on Map'}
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
          <div className="modal-content" style={{ maxWidth: '640px', width: '90%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ background: '#EEF2FF', color: '#4F46E5', padding: '6px', borderRadius: '8px' }}>
                  <Video size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0F172A' }}>
                    Multi-CCTV Footage Scanner
                  </h3>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748B' }}>
                    Scanning camera footages for target license plate: <b>{query}</b>
                  </p>
                </div>
              </div>

              {!isScanning && (
                <button
                  onClick={() => setShowScanModal(false)}
                  style={{
                    background: '#F1F5F9',
                    border: 'none',
                    borderRadius: '50%',
                    width: 28,
                    height: 28,
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: '700',
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Progress Bar */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: 6 }}>
                <span style={{ fontWeight: '600', color: '#475569' }}>
                  {isScanning ? 'Inspecting camera video streams...' : 'Scan Complete! Route Reconstructed.'}
                </span>
                <span style={{ fontWeight: '700', color: '#4F46E5' }}>{scanProgress}%</span>
              </div>
              <div style={{ width: '100%', height: 8, background: '#E2E8F0', borderRadius: 4, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${scanProgress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, #4F46E5, #0D9488)',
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
                    borderRadius: '8px',
                    background: cam.matched ? '#F0FDF4' : '#F8FAFC',
                    border: cam.matched ? '1px solid #86EFAC' : '1px solid #E2E8F0',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {cam.matched ? (
                      <CheckCircle2 size={16} color="#16A34A" />
                    ) : isScanning ? (
                      <Loader2 size={14} className="spin" color="#6366F1" />
                    ) : (
                      <span style={{ width: 14, height: 14, borderRadius: '50%', background: '#CBD5E1', display: 'inline-block' }} />
                    )}
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: '#0F172A' }}>{cam.name}</div>
                      <div style={{ fontSize: '11px', color: cam.matched ? '#15803D' : '#64748B' }}>{cam.status}</div>
                    </div>
                  </div>

                  {cam.matched && (
                    <span
                      style={{
                        background: '#DCFCE7',
                        color: '#15803D',
                        padding: '2px 8px',
                        borderRadius: '6px',
                        fontSize: '10px',
                        fontWeight: '700',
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
                onClick={() => setShowScanModal(false)}
                disabled={isScanning}
                style={{ padding: '8px 18px', fontSize: '13px', borderRadius: '8px' }}
              >
                {isScanning ? 'Analyzing Footages...' : 'View Reconstructed Route on Map'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}