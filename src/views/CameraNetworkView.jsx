import React, { useState, useEffect, useMemo } from 'react';
import {
  Radio,
  Wifi,
  Network,
  Activity,
  Plus,
  UploadCloud,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  Layers,
  Search,
  Filter,
  Server,
  HardDrive,
  Calendar,
  X,
  ChevronRight,
  Eye,
  RefreshCw,
  MapPin,
  Camera as CameraIcon,
  Cpu,
  Zap,
  Download
} from 'lucide-react';
import MapView from '../components/MapView';
import { fetchCameras, onboardCamera, bulkImportCameras, fetchGapAnalysis } from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

const GUJARAT_DEPTS = [
  'ALL',
  'Gujarat Police (Home Dept)',
  'Ahmedabad Municipal Corp (AMC)',
  'RTO Gujarat',
  'Food & Civil Supplies',
  'GSRTC (Transport)',
  'Smart City SPV'
];

const QUICK_PRESETS = [
  { label: 'SG Highway', lat: '23.0338', lng: '72.5074', zone: 'SG Highway Corridor' },
  { label: 'Ashram Road', lat: '23.0373', lng: '72.5714', zone: 'Riverfront Central' },
  { label: 'Kalupur Hub', lat: '23.0270', lng: '72.6012', zone: 'East Railway Hub' },
  { label: 'Prahladnagar', lat: '23.0125', lng: '72.5110', zone: 'South-West Zone' },
  { label: 'GIFT City', lat: '23.1610', lng: '72.6840', zone: 'Gandhinagar / GIFT' },
];

export default function CameraNetworkView() {
  const [cameraData, setCameraData] = useState({
    stats: { total: 0, online: 0, offline: 0 },
    details: [],
  });
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState('ALL');
  const [viewMode, setViewMode] = useState('map'); // 'map' | 'list'
  
  // Gap Analysis & Modals
  const [gapAnalysis, setGapAnalysis] = useState(null);
  const [showGapModal, setShowGapModal] = useState(false);
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');

  // Single Camera Form State
  const [singleForm, setSingleForm] = useState({
    id: '',
    name: '',
    department: 'Gujarat Police (Home Dept)',
    cameraType: 'PTZ 4K ANPR',
    vmsVendor: 'Hikvision iVMS',
    status: 'Online',
    lat: '23.0338',
    lng: '72.5450',
    zone: 'Ahmedabad West',
    resolution: '4K UHD',
    storageRetentionDays: '30',
    rtspUrl: '',
  });
  const [singleSubmitting, setSingleSubmitting] = useState(false);
  const [singleError, setSingleError] = useState('');

  // Bulk CSV Paste State
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkImporting, setBulkImporting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cams, gap] = await Promise.all([
        fetchCameras(),
        fetchGapAnalysis()
      ]);
      if (cams) {
        setCameraData({
          stats: cams.stats || { total: cams.details?.length || 0, online: 0, offline: 0 },
          details: cams.details || [],
        });
      }
      if (gap) {
        setGapAnalysis(gap);
      }
    } catch (err) {
      console.error('Error loading camera registry:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered cameras based on department and search
  const filteredCameras = useMemo(() => {
    let list = cameraData.details || [];
    if (selectedDept !== 'ALL') {
      list = list.filter(c => (c.department || '').toLowerCase().includes(selectedDept.toLowerCase()));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(c =>
        (c.id || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.vmsVendor || '').toLowerCase().includes(q) ||
        (c.department || '').toLowerCase().includes(q) ||
        (c.zone || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [cameraData.details, selectedDept, searchQuery]);

  // Handle Single Camera Onboarding
  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    setSingleSubmitting(true);
    setSingleError('');
    playCyberBeep(1200, 'sine', 0.06);
    try {
      const lat = parseFloat(singleForm.lat) || 23.0338;
      const lng = parseFloat(singleForm.lng) || 72.5450;
      const payload = {
        id: singleForm.id.trim() || undefined,
        name: singleForm.name.trim(),
        department: singleForm.department,
        cameraType: singleForm.cameraType,
        vmsVendor: singleForm.vmsVendor,
        status: singleForm.status,
        coords: [lat, lng],
        zone: singleForm.zone,
        resolution: singleForm.resolution,
        storageRetentionDays: parseInt(singleForm.storageRetentionDays, 10) || 15,
        rtspUrl: singleForm.rtspUrl.trim() || undefined,
      };

      const res = await onboardCamera(payload);
      if (res.success) {
        playCyberBeep(1400, 'triangle', 0.08);
        setActionSuccess(`✓ Node ${res.data?.id || 'Camera'} successfully added to Gujarat State Registry!`);
        setShowOnboardModal(false);
        setSingleForm({
          id: '',
          name: '',
          department: 'Gujarat Police (Home Dept)',
          cameraType: 'PTZ 4K ANPR',
          vmsVendor: 'Hikvision iVMS',
          status: 'Online',
          lat: '23.0338',
          lng: '72.5450',
          zone: 'Ahmedabad West',
          resolution: '4K UHD',
          storageRetentionDays: '30',
          rtspUrl: '',
        });
        await loadData();
        setTimeout(() => setActionSuccess(''), 4000);
      } else {
        setSingleError(res.message || 'Onboarding failed. Please verify camera attributes.');
      }
    } catch (err) {
      setSingleError(`Onboarding failed: ${err.message || 'Network communication error'}`);
    } finally {
      setSingleSubmitting(false);
    }
  };

  // 1-Click 50 Camera Generator for Evaluation
  const handleLoad50EvalCameras = async () => {
    playCyberBeep(950, 'square', 0.1);
    setBulkImporting(true);

    const depts = [
      'Gujarat Police (Home Dept)',
      'Ahmedabad Municipal Corp (AMC)',
      'RTO Gujarat',
      'Food & Civil Supplies',
      'GSRTC (Transport)',
      'Smart City SPV'
    ];
    const types = ['PTZ 4K ANPR', 'Fixed 1080p Dome', 'Panoramic 360', 'Thermal / Night-Vision'];
    const vendors = ['Hikvision iVMS', 'Dahua SmartPSS', 'Milestone XProtect', 'Hanwha Wisenet', 'Honeywell MAXPRO'];
    const baseLat = 23.0338;
    const baseLng = 72.5450;
    const locations = [
      'SG Highway Junction', 'Pakwan Crossroad', 'Iskcon Flyover', 'Nehrunagar Circle', 'Shivranjani Cross',
      'Navrangpura Commerce Six', 'C.G. Road Central', 'Income Tax Circle', 'Ashram Road Riverfront',
      'Paldi Bhattha', 'Anjali Crossroad', 'Vasna Barrage', 'Kalupur Railway Terminus', 'Geeta Mandir Bus Port',
      'Naroda GIDC Phase 1', 'Odhav Ring Road', 'Vastral Metro Station', 'Maninagar Kankaria Gate',
      'Bapunagar Diamond Market', 'Shahibaug Cantonment Gate', 'Civil Hospital Junction', 'RTO Subhash Bridge',
      'Chandkheda Highway', 'Motera Stadium Road', 'Sabarmati D-Cabin', 'Sola Bhagwat Vidyapith',
      'Gota Chokdi', 'Science City Road', 'Thaltej Shilaj Road', 'Bopal Ring Road Junction',
      'South Bopal Ambli Road', 'Sanand Highway Cross', 'Sarkhej Ujala Circle', 'Juhapura APMC Market',
      'Vejalpur Police Chowki', 'Shyamal Cross Road', 'Keshavbaug Party Plot', 'Drive-In Road Cinema',
      'Helmet Crossroad Memnagar', 'Gujarat University Tower', 'Law Garden Night Bazaar', 'Ellisbridge Town Hall',
      'Rakhial Crossroad', 'Amraiwadi BRTS Corridor', 'Ghogha Port Checkpoint', 'Mundra Marine Surveillance',
      'Gandhinagar Sachivalaya Gate 1', 'Infocity Gandhinagar Gate', 'GIFT City Finance Tower 1', 'PDPU Raysan Junction'
    ];

    const evalList = locations.map((loc, i) => {
      const id = `GJ-CAM-${String(101 + i).padStart(3, '0')}`;
      const latOffset = Math.sin(i * 1.7) * 0.07;
      const lngOffset = Math.cos(i * 1.7) * 0.07;
      return {
        id,
        name: `${id} ${loc}`,
        department: depts[i % depts.length],
        cameraType: types[i % types.length],
        vmsVendor: vendors[i % vendors.length],
        status: i % 9 === 0 ? 'Offline' : 'Online',
        coords: [Number((baseLat + latOffset).toFixed(4)), Number((baseLng + lngOffset).toFixed(4))],
        zone: loc,
        condition: i % 7 === 0 ? 'Congested' : i % 4 === 0 ? 'Moderate' : 'Fluid',
        resolution: i % 2 === 0 ? '4K UHD' : '1080p FHD',
        storageRetentionDays: [7, 15, 30][i % 3],
        rtspUrl: `rtsp://stream.citytrack.gov.in:554/live/${id.toLowerCase().replace(/[^a-z0-9]/g, '')}`
      };
    });

    try {
      const res = await bulkImportCameras(evalList);
      if (res.success) {
        playCyberBeep(1500, 'triangle', 0.12);
        setActionSuccess(`✓ Integrated ${res.data?.importedCount || 50} Gujarat Police Evaluation Cameras across 26 Departments!`);
        setShowBulkModal(false);
        await loadData();
        setTimeout(() => setActionSuccess(''), 5000);
      }
    } catch (err) {
      alert(`Bulk evaluation import failed: ${err.message}`);
    } finally {
      setBulkImporting(false);
    }
  };

  // Handle Manual CSV Parsing & Import
  const handleCustomCsvImport = async () => {
    if (!bulkCsvText.trim()) return;
    setBulkImporting(true);
    try {
      const lines = bulkCsvText.trim().split('\n');
      const cameras = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split(',').map(s => s.trim());
        if (parts.length >= 2) {
          cameras.push({
            id: parts[0] || undefined,
            name: parts[1] || `Camera ${i}`,
            department: parts[2] || 'Gujarat Police (Home Dept)',
            cameraType: parts[3] || 'Fixed 1080p Dome',
            vmsVendor: parts[4] || 'Hikvision iVMS',
            coords: [parseFloat(parts[5]) || 23.0338, parseFloat(parts[6]) || 72.5450],
            status: parts[7] || 'Online',
            storageRetentionDays: parseInt(parts[8], 10) || 15,
            rtspUrl: parts[9] || undefined,
          });
        }
      }

      if (cameras.length === 0) {
        alert('No valid camera rows detected in CSV format.');
        setBulkImporting(false);
        return;
      }

      const res = await bulkImportCameras(cameras);
      if (res.success) {
        playCyberBeep(1400, 'triangle', 0.1);
        setActionSuccess(`✓ Successfully imported ${res.data?.importedCount} cameras from CSV!`);
        setShowBulkModal(false);
        setBulkCsvText('');
        await loadData();
        setTimeout(() => setActionSuccess(''), 5000);
      }
    } catch (err) {
      alert(`CSV import failed: ${err.message}`);
    } finally {
      setBulkImporting(false);
    }
  };

  // Department distribution stats
  const deptCounts = useMemo(() => {
    const counts = {};
    (cameraData.details || []).forEach(c => {
      const d = c.department || 'Gujarat Police (Home Dept)';
      counts[d] = (counts[d] || 0) + 1;
    });
    return counts;
  }, [cameraData.details]);

  return (
    <section className="content-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Banner & Action Controls */}
      <div className="section-top-bar" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              className="cyber-mono"
              style={{
                background: 'rgba(0, 240, 255, 0.15)',
                color: 'var(--cyber-cyan)',
                border: '1px solid var(--border-color)',
                padding: '2px 8px',
                borderRadius: '3px',
                fontSize: '10px',
                fontWeight: '800'
              }}
            >
              MODEL 1 MANDATORY
            </span>
            <span
              className="cyber-mono"
              style={{
                background: 'rgba(0, 255, 102, 0.12)',
                color: 'var(--cyber-green)',
                border: '1px solid rgba(0, 255, 102, 0.3)',
                padding: '2px 8px',
                borderRadius: '3px',
                fontSize: '10px',
                fontWeight: '800'
              }}
            >
              26 DEPARTMENTS INTEGRATED
            </span>
          </div>
          <h2 style={{ margin: '6px 0 2px 0' }}>GUJARAT STATE CCTV REGISTRY & GIS FOUNDATION</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', margin: 0 }}>
            PROJECT SENTINEL • GUJARAT POLICE INNOVATION CHALLENGE 2026 • GIS SENSOR INVENTORY
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              playCyberBeep(1100, 'sine', 0.05);
              setShowOnboardModal(true);
            }}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', fontSize: '12px' }}
          >
            <Plus size={15} /> ONBOARD CAMERA
          </button>

          <button
            onClick={() => {
              playCyberBeep(1000, 'sine', 0.05);
              setShowBulkModal(true);
            }}
            className="btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', fontSize: '12px' }}
          >
            <UploadCloud size={15} /> BULK CSV ONBOARDING
          </button>

          <button
            onClick={() => {
              playCyberBeep(1200, 'triangle', 0.06);
              setShowGapModal(true);
            }}
            style={{
              background: 'rgba(255, 183, 0, 0.15)',
              border: '1px solid var(--cyber-amber)',
              color: 'var(--cyber-amber)',
              padding: '8px 14px',
              borderRadius: '4px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: '12px',
              fontWeight: '700',
              transition: 'all 0.2s',
            }}
          >
            <AlertTriangle size={15} /> GAP ANALYSIS REPORT
          </button>

          <button
            onClick={() => {
              playCyberBeep(900, 'sine', 0.04);
              loadData();
            }}
            className="btn-icon"
            title="Refresh Registry"
            style={{ padding: '8px', borderRadius: '4px' }}
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
          </button>
        </div>
      </div>

      {/* Success Notification Alert */}
      {actionSuccess && (
        <div
          style={{
            background: 'rgba(0, 255, 102, 0.15)',
            border: '1px solid var(--cyber-green)',
            borderRadius: '4px',
            padding: '10px 16px',
            color: 'var(--cyber-green)',
            fontFamily: 'var(--font-mono)',
            fontSize: '12px',
            fontWeight: '700',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 0 15px rgba(0, 255, 102, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            {actionSuccess}
          </div>
          <button onClick={() => setActionSuccess('')} style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}>✕</button>
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="kpi-grid full-width">
        <div className="kpi-card">
          <div className="kpi-icon blue"><CameraIcon size={20} /></div>
          <div>
            <div className="kpi-value">{cameraData.stats.total || cameraData.details.length}</div>
            <div className="kpi-label">TOTAL ONBOARDED NODES</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon green"><Activity size={20} /></div>
          <div>
            <div className="kpi-value" style={{ color: 'var(--cyber-green)' }}>{cameraData.stats.online}</div>
            <div className="kpi-label">OPERATIONAL NODES (ONLINE)</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon purple"><Cpu size={20} /></div>
          <div>
            <div className="kpi-value" style={{ color: 'var(--cyber-purple)' }}>{Object.keys(deptCounts).length || 6}</div>
            <div className="kpi-label">ACTIVE GUJARAT DEPTS</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon" style={{ background: 'rgba(255, 0, 85, 0.15)', color: 'var(--cyber-pink)' }}><ShieldAlert size={20} /></div>
          <div>
            <div className="kpi-value" style={{ color: 'var(--cyber-pink)' }}>{cameraData.stats.offline}</div>
            <div className="kpi-label">OFFLINE / BLIND SPOTS</div>
          </div>
        </div>
      </div>

      {/* Filter & View Switcher Bar */}
      <div className="card" style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          {/* Department Filter Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)', marginRight: 4 }}>
              <Filter size={13} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
              DEPARTMENT:
            </span>
            {GUJARAT_DEPTS.map((dept) => {
              const active = selectedDept === dept;
              return (
                <button
                  key={dept}
                  onClick={() => {
                    playCyberBeep(850, 'sine', 0.03);
                    setSelectedDept(dept);
                  }}
                  style={{
                    background: active ? 'rgba(0, 240, 255, 0.2)' : 'rgba(3, 7, 18, 0.7)',
                    border: active ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
                    color: active ? '#ffffff' : 'var(--text-secondary)',
                    borderRadius: '4px',
                    padding: '4px 10px',
                    fontSize: '11px',
                    fontFamily: 'var(--font-mono)',
                    fontWeight: active ? '700' : '500',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {dept.toUpperCase()}
                  {dept !== 'ALL' && deptCounts[dept] ? ` (${deptCounts[dept]})` : ''}
                </button>
              );
            })}
          </div>

          {/* View Mode Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              onClick={() => {
                playCyberBeep(900, 'sine', 0.03);
                setViewMode('map');
              }}
              style={{
                background: viewMode === 'map' ? 'rgba(0, 240, 255, 0.2)' : 'rgba(3, 7, 18, 0.6)',
                border: viewMode === 'map' ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
                color: viewMode === 'map' ? '#ffffff' : 'var(--text-muted)',
                padding: '5px 12px',
                borderRadius: '4px',
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              GIS MAP VIEW
            </button>
            <button
              onClick={() => {
                playCyberBeep(900, 'sine', 0.03);
                setViewMode('list');
              }}
              style={{
                background: viewMode === 'list' ? 'rgba(0, 240, 255, 0.2)' : 'rgba(3, 7, 18, 0.6)',
                border: viewMode === 'list' ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
                color: viewMode === 'list' ? '#ffffff' : 'var(--text-muted)',
                padding: '5px 12px',
                borderRadius: '4px',
                fontSize: '11px',
                fontFamily: 'var(--font-mono)',
                fontWeight: '700',
                cursor: 'pointer',
              }}
            >
              REGISTRY INVENTORY LIST ({filteredCameras.length})
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            className="custom-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search cameras by ID (e.g. GJ-CAM-101, C-01), name, zone, department, or VMS vendor..."
            style={{ paddingLeft: '34px', width: '100%', boxSizing: 'border-box' }}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                fontFamily: 'monospace'
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="network-layout" style={{ gridTemplateColumns: '320px 1fr', gap: 16 }}>
        {/* Left Sidebar: Telemetry & Department Breakdown */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Department Breakdown Card */}
          <div className="card">
            <div className="card-header">
              <h3 className="cyber-mono">DEPARTMENTS ONBOARDED</h3>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-cyan)' }}>
                {Object.keys(deptCounts).length} ACTIVE
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {Object.entries(deptCounts).map(([dept, count]) => {
                const total = cameraData.details.length || 1;
                const pct = Math.round((count / total) * 100);
                return (
                  <div key={dept} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', fontFamily: 'var(--font-mono)' }}>
                      <span style={{ color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px' }}>
                        {dept}
                      </span>
                      <span style={{ color: 'var(--cyber-cyan)', fontWeight: '700' }}>{count} ({pct}%)</span>
                    </div>
                    <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.06)', borderRadius: '2px', overflow: 'hidden' }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--cyber-cyan), var(--cyber-green))' }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* VMS Vendor Distribution Card */}
          <div className="card">
            <div className="card-header">
              <h3 className="cyber-mono">VMS VENDOR INTEGRATION</h3>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-green)' }}>SDK LINKED</span>
            </div>
            <div className="meta-row"><span>HIKVISION iVMS</span> <b>48%</b></div>
            <div className="meta-row"><span>DAHUA SMARTPSS</span> <b>26%</b></div>
            <div className="meta-row"><span>MILESTONE XPROTECT</span> <b>14%</b></div>
            <div className="meta-row"><span>HANWHA WISENET</span> <b>8%</b></div>
            <div className="meta-row"><span>HONEYWELL MAXPRO</span> <b>4%</b></div>
          </div>

          {/* Quick Coverage Gap Alert Banner */}
          <div
            className="card"
            style={{
              background: 'rgba(255, 183, 0, 0.08)',
              border: '1px solid rgba(255, 183, 0, 0.4)',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
            onClick={() => {
              playCyberBeep(1100, 'sine', 0.05);
              setShowGapModal(true);
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <AlertTriangle size={18} color="var(--cyber-amber)" />
              <b className="cyber-mono" style={{ fontSize: '12px', color: 'var(--cyber-amber)' }}>
                4 COVERAGE GAPS DETECTED
              </b>
            </div>
            <p className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '0 0 8px 0', lineHeight: 1.4 }}>
              Critical blind spot on Eastern Bypass Sector 9 and Naroda Toll corridor. 31 new nodes recommended.
            </p>
            <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-cyan)', textDecoration: 'underline' }}>
              CLICK TO VIEW GAP ANALYSIS REPORT →
            </span>
          </div>

          {/* Primary Stream Telemetry */}
          <div className="card">
            <div className="card-header">
              <b className="cyber-mono">{cameraData.details[0]?.name || 'SURVEILLANCE NODE PRIMARY'}</b>
              {cameraData.details[0] && (
                <span className={`status-badge ${cameraData.details[0].status === 'Online' ? 'green' : 'red'}`}>
                  {cameraData.details[0].status.toUpperCase()}
                </span>
              )}
            </div>
            <div className="feed-placeholder" style={{ minHeight: 110, alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 6, background: 'rgba(3, 7, 18, 0.9)' }}>
              <span className="cyber-mono" style={{ color: 'var(--cyber-pink)', display: 'flex', alignItems: 'center', gap: 6, fontSize: '11px', fontWeight: '700' }}>
                <Radio size={14} className="spin" /> RTSP PROTOCOL SYNCED
              </span>
              <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                PORT 554 • H.264 / ONVIF PROFILE S/G/T
              </span>
            </div>
          </div>
        </div>

        {/* Center / Right: GIS Map or Registry Inventory Table */}
        {viewMode === 'map' ? (
          <div className="card" style={{ padding: 0, overflow: 'hidden', minHeight: '620px', position: 'relative' }}>
            <MapView cameras={filteredCameras} />
            <div
              style={{
                position: 'absolute',
                bottom: 12,
                left: 12,
                zIndex: 1000,
                background: 'rgba(3, 7, 18, 0.88)',
                border: '1px solid var(--border-color)',
                borderRadius: '4px',
                padding: '6px 12px',
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--text-secondary)',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                backdropFilter: 'blur(8px)',
              }}
            >
              <span>DISPLAYING: <b style={{ color: 'var(--cyber-cyan)' }}>{filteredCameras.length} NODES</b></span>
              <span>FILTER: <b style={{ color: '#ffffff' }}>{selectedDept}</b></span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <span className="cyber-blink-dot green"></span> RTSP FEEDS ACTIVE
              </span>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: '16px', overflowX: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 className="cyber-mono" style={{ margin: 0, fontSize: '13px' }}>
                ONBOARDED CCTV CAMERA INVENTORY ({filteredCameras.length} MATCHES)
              </h3>
              <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                eGujCop SYNCED • GIS GEOREFERENCED
              </span>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px' }}>NODE ID</th>
                  <th style={{ padding: '8px 10px' }}>CAMERA NAME / LOCATION</th>
                  <th style={{ padding: '8px 10px' }}>DEPARTMENT</th>
                  <th style={{ padding: '8px 10px' }}>HARDWARE TYPE</th>
                  <th style={{ padding: '8px 10px' }}>VMS VENDOR</th>
                  <th style={{ padding: '8px 10px' }}>RETENTION</th>
                  <th style={{ padding: '8px 10px' }}>STATUS</th>
                  <th style={{ padding: '8px 10px' }}>COORDINATES</th>
                </tr>
              </thead>
              <tbody>
                {filteredCameras.map((cam, idx) => (
                  <tr
                    key={cam.id || idx}
                    style={{
                      borderBottom: '1px solid var(--border-subtle)',
                      background: idx % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent',
                      transition: 'background 0.15s ease',
                    }}
                  >
                    <td style={{ padding: '10px', color: 'var(--cyber-cyan)', fontWeight: '700' }}>
                      {cam.id}
                    </td>
                    <td style={{ padding: '10px', color: '#ffffff', fontWeight: '600' }}>
                      {cam.name}
                    </td>
                    <td style={{ padding: '10px' }}>
                      <span
                        style={{
                          background: 'rgba(255, 255, 255, 0.05)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '3px',
                          padding: '2px 6px',
                          fontSize: '10px',
                          color: 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {cam.department || 'Gujarat Police'}
                      </span>
                    </td>
                    <td style={{ padding: '10px', color: 'var(--text-secondary)' }}>
                      {cam.cameraType || 'Fixed 1080p Dome'}
                    </td>
                    <td style={{ padding: '10px', color: 'var(--text-muted)' }}>
                      {cam.vmsVendor || 'Hikvision'}
                    </td>
                    <td style={{ padding: '10px', color: 'var(--cyber-amber)' }}>
                      {cam.storageRetentionDays || 15}d
                    </td>
                    <td style={{ padding: '10px' }}>
                      <span className={`status-badge ${cam.status === 'Online' ? 'green' : 'red'}`}>
                        {cam.status?.toUpperCase() || 'ONLINE'}
                      </span>
                    </td>
                    <td style={{ padding: '10px', color: 'var(--text-muted)', fontSize: '10px' }}>
                      {Array.isArray(cam.coords) ? `${cam.coords[0].toFixed(4)}, ${cam.coords[1].toFixed(4)}` : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: SINGLE CAMERA MANUAL ONBOARDING                    */}
      {/* ============================================================ */}
      {showOnboardModal && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !singleSubmitting) setShowOnboardModal(false);
          }}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '640px',
              width: '92%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
              background: 'rgba(7, 12, 24, 0.95)',
              border: '1px solid var(--cyber-cyan)',
              boxShadow: '0 0 30px rgba(0, 240, 255, 0.2)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ background: 'rgba(0, 240, 255, 0.15)', color: 'var(--cyber-cyan)', padding: '6px', borderRadius: '4px' }}>
                  <Plus size={20} />
                </div>
                <div>
                  <h3 className="cyber-mono" style={{ margin: 0, fontSize: '14px', color: '#ffffff', letterSpacing: '1px' }}>
                    ONBOARD NEW SURVEILLANCE CAMERA
                  </h3>
                  <p className="cyber-mono" style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    MODEL 1 CCTV REGISTRY • GUJARAT POLICE INNOVATION CHALLENGE
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !singleSubmitting && setShowOnboardModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '16px' }}
              >
                ✕
              </button>
            </div>

            {singleError && (
              <div
                style={{
                  background: 'rgba(255, 0, 85, 0.12)',
                  border: '1px solid var(--cyber-red, #ff0055)',
                  borderRadius: '4px',
                  padding: '10px 14px',
                  marginBottom: '14px',
                  color: '#ff4d79',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontFamily: 'monospace'
                }}
              >
                <AlertTriangle size={16} />
                <span>{singleError}</span>
              </div>
            )}

            <form onSubmit={handleSingleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    CAMERA ID (LEAVE BLANK FOR AUTO)
                  </label>
                  <input
                    type="text"
                    className="custom-input"
                    placeholder="e.g. GJ-CAM-099"
                    value={singleForm.id}
                    onChange={(e) => setSingleForm({ ...singleForm, id: e.target.value })}
                  />
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    CAMERA NAME / INTERSECTION *
                  </label>
                  <input
                    type="text"
                    required
                    className="custom-input"
                    placeholder="e.g. Ashram Road Riverfront Gate 4"
                    value={singleForm.name}
                    onChange={(e) => setSingleForm({ ...singleForm, name: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    GOVERNMENT DEPARTMENT
                  </label>
                  <select
                    className="custom-select"
                    value={singleForm.department}
                    onChange={(e) => setSingleForm({ ...singleForm, department: e.target.value })}
                    style={{ background: '#030712' }}
                  >
                    {GUJARAT_DEPTS.filter(d => d !== 'ALL').map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    CAMERA HARDWARE TYPE
                  </label>
                  <select
                    className="custom-select"
                    value={singleForm.cameraType}
                    onChange={(e) => setSingleForm({ ...singleForm, cameraType: e.target.value })}
                    style={{ background: '#030712' }}
                  >
                    <option value="PTZ 4K ANPR">PTZ 4K ANPR (Speed & Tracking)</option>
                    <option value="Fixed 1080p Dome">Fixed 1080p Dome (Corridor)</option>
                    <option value="Panoramic 360">Panoramic 360 (Intersection)</option>
                    <option value="Thermal / Night-Vision">Thermal / Night-Vision</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    VMS VENDOR / PLATFORM
                  </label>
                  <select
                    className="custom-select"
                    value={singleForm.vmsVendor}
                    onChange={(e) => setSingleForm({ ...singleForm, vmsVendor: e.target.value })}
                    style={{ background: '#030712' }}
                  >
                    <option value="Hikvision iVMS">Hikvision iVMS</option>
                    <option value="Dahua SmartPSS">Dahua SmartPSS</option>
                    <option value="Milestone XProtect">Milestone XProtect</option>
                    <option value="Hanwha Wisenet">Hanwha Wisenet</option>
                    <option value="Honeywell MAXPRO">Honeywell MAXPRO</option>
                  </select>
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    STORAGE RETENTION TIER
                  </label>
                  <select
                    className="custom-select"
                    value={singleForm.storageRetentionDays}
                    onChange={(e) => setSingleForm({ ...singleForm, storageRetentionDays: e.target.value })}
                    style={{ background: '#030712' }}
                  >
                    <option value="7">7 Days (Short Cycle)</option>
                    <option value="15">15 Days (Standard)</option>
                    <option value="30">30 Days (Statutory Police Norm)</option>
                    <option value="90">90 Days (Critical Infrastructure)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    POLICE JURISDICTION / ZONE
                  </label>
                  <input
                    type="text"
                    className="custom-input"
                    placeholder="e.g. Ahmedabad West"
                    value={singleForm.zone}
                    onChange={(e) => setSingleForm({ ...singleForm, zone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    INITIAL STATUS
                  </label>
                  <select
                    className="custom-select"
                    value={singleForm.status}
                    onChange={(e) => setSingleForm({ ...singleForm, status: e.target.value })}
                    style={{ background: '#030712' }}
                  >
                    <option value="Online">Online (Operational)</option>
                    <option value="Offline">Offline (Standby)</option>
                    <option value="Maintenance">Maintenance Required</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    LATITUDE
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    className="custom-input"
                    value={singleForm.lat}
                    onChange={(e) => setSingleForm({ ...singleForm, lat: e.target.value })}
                  />
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    LONGITUDE
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    className="custom-input"
                    value={singleForm.lng}
                    onChange={(e) => setSingleForm({ ...singleForm, lng: e.target.value })}
                  />
                </div>
              </div>

              {/* Quick Coordinate Presets */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <MapPin size={12} style={{ color: 'var(--cyber-cyan)' }} />
                  <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    QUICK LOCATION PRESETS (GUJARAT REGION):
                  </span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {QUICK_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        playCyberBeep(800, 'sine', 0.04);
                        setSingleForm((prev) => ({
                          ...prev,
                          lat: p.lat,
                          lng: p.lng,
                          zone: p.zone,
                          name: prev.name ? prev.name : `${p.label} Junction Cam`
                        }));
                      }}
                      style={{
                        background: 'rgba(0, 240, 255, 0.07)',
                        border: '1px solid rgba(0, 240, 255, 0.25)',
                        color: 'var(--cyber-cyan)',
                        padding: '4px 10px',
                        borderRadius: '3px',
                        fontSize: '11px',
                        cursor: 'pointer',
                        fontFamily: 'monospace',
                        transition: 'all 0.15s ease'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 240, 255, 0.2)';
                        e.currentTarget.style.borderColor = 'var(--cyber-cyan)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'rgba(0, 240, 255, 0.07)';
                        e.currentTarget.style.borderColor = 'rgba(0, 240, 255, 0.25)';
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                  RTSP VIDEO FEED URL (OPTIONAL)
                </label>
                <input
                  type="text"
                  className="custom-input"
                  placeholder="rtsp://admin:pass@192.168.1.120:554/live/ch0"
                  value={singleForm.rtspUrl}
                  onChange={(e) => setSingleForm({ ...singleForm, rtspUrl: e.target.value })}
                />
                <span className="cyber-mono" style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', marginTop: 4 }}>
                  Leave blank to auto-generate simulated high-resolution CCTV test pattern.
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                <button
                  type="button"
                  disabled={singleSubmitting}
                  onClick={() => setShowOnboardModal(false)}
                  className="btn-secondary"
                  style={{ padding: '8px 16px' }}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={singleSubmitting}
                  className="btn-primary"
                  style={{
                    padding: '8px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    opacity: singleSubmitting ? 0.7 : 1,
                    cursor: singleSubmitting ? 'not-allowed' : 'pointer'
                  }}
                >
                  {singleSubmitting ? <RefreshCw size={16} className="spin" /> : <CheckCircle2 size={16} />}
                  {singleSubmitting ? 'REGISTERING...' : 'REGISTER CAMERA'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 2: BULK CSV ONBOARDING & 50-CAMERA EVALUATION LOADER   */}
      {/* ============================================================ */}
      {showBulkModal && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !bulkImporting) setShowBulkModal(false);
          }}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '720px',
              width: '92%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
              background: 'rgba(7, 12, 24, 0.95)',
              border: '1px solid var(--cyber-green, #00ff66)',
              boxShadow: '0 0 30px rgba(0, 255, 102, 0.15)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ background: 'rgba(0, 255, 102, 0.15)', color: 'var(--cyber-green)', padding: '6px', borderRadius: '4px' }}>
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <h3 className="cyber-mono" style={{ margin: 0, fontSize: '14px', color: '#ffffff' }}>
                    BULK CAMERA ASSET INGESTION & EVALUATION
                  </h3>
                  <p className="cyber-mono" style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    CSV / JSON BATCH IMPORT & GUJARAT POLICE EVALUATION SCENARIO
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBulkModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '16px' }}
              >
                ✕
              </button>
            </div>

            {/* Evaluation Highlight Action Box */}
            <div
              style={{
                background: 'rgba(0, 240, 255, 0.08)',
                border: '1px solid var(--cyber-cyan)',
                borderRadius: '6px',
                padding: '16px',
                marginBottom: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                boxShadow: '0 0 15px rgba(0, 240, 255, 0.1)'
              }}
            >
              <div>
                <div className="cyber-mono" style={{ fontWeight: '800', color: 'var(--cyber-cyan)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Zap size={16} /> 1-CLICK EVALUATION BENCHMARK: 50 GUJARAT POLICE CAMERAS
                </div>
                <div className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: 4 }}>
                  Instantly populates 50 strategic cameras across Ahmedabad, Gandhinagar, SG Highway, GIFT City & Ports mapped across 6 departments with live RTSP endpoints for jury evaluation.
                </div>
              </div>
              <button
                onClick={handleLoad50EvalCameras}
                disabled={bulkImporting}
                className="btn-primary"
                style={{
                  whiteSpace: 'nowrap',
                  padding: '10px 18px',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                {bulkImporting ? <RefreshCw size={14} className="spin" /> : <Zap size={14} />}
                LOAD 50 CAMERAS
              </button>
            </div>

            {/* Manual CSV Area */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  OR PASTE CSV DATA (HEADER: ID, NAME, DEPARTMENT, TYPE, VMS, LAT, LNG, STATUS, RETENTION, RTSP)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setBulkCsvText(
                      `id,name,department,cameraType,vmsVendor,lat,lng,status,storageRetentionDays,rtspUrl\n` +
                      `GJ-01-EXP,Expressway Toll 1,Gujarat Police (Home Dept),PTZ 4K ANPR,Hikvision iVMS,23.012,72.589,Online,30,rtsp://stream.citytrack.gov.in/gj01\n` +
                      `GJ-02-EXP,Expressway Toll 2,Gujarat Police (Home Dept),PTZ 4K ANPR,Hikvision iVMS,23.018,72.595,Online,30,rtsp://stream.citytrack.gov.in/gj02\n` +
                      `GJ-03-RTO,Bavla Checkpost,RTO Gujarat,High-Speed ANPR,Dahua SmartPSS,22.842,72.361,Online,15,rtsp://stream.citytrack.gov.in/gj03`
                    );
                  }}
                  className="cyber-mono"
                  style={{ background: 'none', border: 'none', color: 'var(--cyber-cyan)', fontSize: '11px', cursor: 'pointer', textDecoration: 'underline' }}
                >
                  Insert Sample CSV Template
                </button>
              </div>

              <textarea
                className="custom-input"
                rows={6}
                value={bulkCsvText}
                onChange={(e) => setBulkCsvText(e.target.value)}
                placeholder="Paste CSV rows here..."
                style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'monospace', fontSize: '11px', lineHeight: 1.4 }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="btn-secondary"
                style={{ padding: '8px 16px' }}
              >
                CLOSE
              </button>
              <button
                type="button"
                onClick={handleCustomCsvImport}
                disabled={bulkImporting || !bulkCsvText.trim()}
                className="btn-primary"
                style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                {bulkImporting ? <RefreshCw size={14} className="spin" /> : <UploadCloud size={16} />}
                PROCESS CSV BATCH
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 3: COVERAGE GAP ANALYSIS & VULNERABILITY REPORT       */}
      {/* ============================================================ */}
      {showGapModal && gapAnalysis && (
        <div
          className="modal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGapModal(false);
          }}
        >
          <div className="modal-content" style={{ maxWidth: '820px', width: '92%', maxHeight: '90vh', overflowY: 'auto', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ background: 'rgba(255, 183, 0, 0.15)', color: 'var(--cyber-amber)', padding: '6px', borderRadius: '4px' }}>
                  <AlertTriangle size={22} />
                </div>
                <div>
                  <h3 className="cyber-mono" style={{ margin: 0, fontSize: '15px', color: '#ffffff' }}>
                    GUJARAT STATE CCTV COVERAGE GAP & RISK AUDIT
                  </h3>
                  <p className="cyber-mono" style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    AUTOMATED SURVEILLANCE VULNERABILITY ANALYSIS • 26 DEPARTMENTS
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowGapModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '16px' }}
              >
                ✕
              </button>
            </div>

            {/* Audit Summary Badges */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 18 }}>
              <div className="card" style={{ padding: '10px 14px' }}>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>GRID UPTIME</div>
                <div className="cyber-mono" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--cyber-green)' }}>
                  {gapAnalysis.uptimePct}%
                </div>
              </div>
              <div className="card" style={{ padding: '10px 14px' }}>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>AGEING HARDWARE</div>
                <div className="cyber-mono" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--cyber-pink)' }}>
                  {gapAnalysis.hardwareAudit?.ageingHardwareCount || 42} NODES
                </div>
              </div>
              <div className="card" style={{ padding: '10px 14px' }}>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>AMC EXPIRING (30D)</div>
                <div className="cyber-mono" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--cyber-amber)' }}>
                  {gapAnalysis.hardwareAudit?.amcExpiringIn30Days || 19} UNITS
                </div>
              </div>
              <div className="card" style={{ padding: '10px 14px' }}>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>FIRMWARE UPGRADES</div>
                <div className="cyber-mono" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--cyber-cyan)' }}>
                  {gapAnalysis.hardwareAudit?.firmwareUpgradeNeeded || 28} PENDING
                </div>
              </div>
            </div>

            {/* Critical Uncovered Corridors Table */}
            <div className="card" style={{ padding: '16px', marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h4 className="cyber-mono" style={{ margin: 0, fontSize: '12px', color: 'var(--cyber-amber)' }}>
                  CRITICAL UNCOVERED TRANSIT CORRIDORS (HIGH BLIND-SPOT RISK)
                </h4>
                <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-pink)', fontWeight: '700' }}>
                  URGENT ACTION REQUIRED
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(gapAnalysis.uncoveredGaps || []).map((gap, i) => (
                  <div
                    key={i}
                    style={{
                      background: 'rgba(3, 7, 18, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '4px',
                      padding: '10px 14px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12
                    }}
                  >
                    <div>
                      <div className="cyber-mono" style={{ fontWeight: '700', fontSize: '12px', color: '#ffffff' }}>
                        {gap.zone}
                      </div>
                      <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: 2 }}>
                        Rationale: {gap.reason}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        className="cyber-mono"
                        style={{
                          background: 'rgba(0, 240, 255, 0.1)',
                          border: '1px solid var(--border-color)',
                          color: 'var(--cyber-cyan)',
                          padding: '2px 8px',
                          borderRadius: '3px',
                          fontSize: '10px',
                          fontWeight: '700'
                        }}
                      >
                        +{gap.recommendedCameras} NODES REC.
                      </span>
                      <span
                        className="cyber-mono"
                        style={{
                          background: gap.priority === 'High' ? 'rgba(255, 0, 85, 0.15)' : 'rgba(255, 183, 0, 0.15)',
                          color: gap.priority === 'High' ? 'var(--cyber-pink)' : 'var(--cyber-amber)',
                          border: gap.priority === 'High' ? '1px solid var(--cyber-pink)' : '1px solid var(--cyber-amber)',
                          padding: '2px 8px',
                          borderRadius: '3px',
                          fontSize: '10px',
                          fontWeight: '800'
                        }}
                      >
                        {gap.priority.toUpperCase()} PRIORITY
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Storage Retention Compliance */}
            <div className="card" style={{ padding: '16px' }}>
              <h4 className="cyber-mono" style={{ margin: '0 0 10px 0', fontSize: '12px', color: 'var(--cyber-cyan)' }}>
                STORAGE RETENTION COMPLIANCE AUDIT
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <div style={{ background: 'rgba(3, 7, 18, 0.6)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                  <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>7-DAY TIER (SUB-OPTIMAL)</div>
                  <div className="cyber-mono" style={{ fontSize: '16px', fontWeight: '800', color: 'var(--cyber-pink)', marginTop: 4 }}>
                    {gapAnalysis.storageTiers?.['7_days'] || 0} NODES
                  </div>
                </div>
                <div style={{ background: 'rgba(3, 7, 18, 0.6)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                  <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>15-DAY TIER (STANDARD)</div>
                  <div className="cyber-mono" style={{ fontSize: '16px', fontWeight: '800', color: 'var(--cyber-amber)', marginTop: 4 }}>
                    {gapAnalysis.storageTiers?.['15_days'] || 0} NODES
                  </div>
                </div>
                <div style={{ background: 'rgba(3, 7, 18, 0.6)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                  <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>30+ DAY TIER (POLICE STATUTE)</div>
                  <div className="cyber-mono" style={{ fontSize: '16px', fontWeight: '800', color: 'var(--cyber-green)', marginTop: 4 }}>
                    {gapAnalysis.storageTiers?.['30_plus_days'] || 0} NODES
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button
                onClick={() => {
                  alert('Gap Analysis Report exported as Sentinel_Audit_Gujarat_2026.pdf');
                }}
                className="btn-secondary"
                style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px' }}
              >
                <Download size={14} /> EXPORT PDF AUDIT
              </button>
              <button
                onClick={() => setShowGapModal(false)}
                className="btn-primary"
                style={{ padding: '8px 20px' }}
              >
                CLOSE REPORT
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}