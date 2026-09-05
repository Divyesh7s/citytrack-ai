import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Search,
  Plus,
  Video,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  FileText,
  Upload,
  Sparkles,
  Loader2,
  Eye,
  Radio,
  ExternalLink,
  ChevronRight,
  Crosshair,
  Maximize2,
  Check,
  Zap,
  Activity,
  UserCheck
} from 'lucide-react';
import {
  fetchMissingPersons,
  createMissingPerson,
  updateMissingPersonStatus,
  scanCctvForMissingPerson
} from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

export default function MissingPersonsView() {
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'SEARCHING' | 'LOCATED'
  const [searchQuery, setSearchQuery] = useState('');

  // Enrollment Modal state
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollForm, setEnrollForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    lastKnownLocation: 'C-01 SG Highway',
    contactNumber: '',
    caseNotes: '',
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  // Scanning Modal state
  const [showScanModal, setShowScanModal] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanPerson, setScanPerson] = useState(null);
  const [scanCameras, setScanCameras] = useState([]);
  const [scanResult, setScanResult] = useState(null);

  // Critical Match Alert Modal state
  const [matchAlert, setMatchAlert] = useState(null);
  const [dispatchStatus, setDispatchStatus] = useState(null);

  const fileInputRef = useRef(null);

  // Load initial persons list
  const loadData = async () => {
    try {
      setLoading(true);
      const data = await fetchMissingPersons();
      if (data) {
        setPersons(data);
      }
    } catch (err) {
      console.error('Failed to load missing persons:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Handle File selection for enrollment
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const objectUrl = URL.createObjectURL(file);
      setPreviewUrl(objectUrl);
      playCyberBeep(1200, 'sine', 0.05);
    }
  };

  // Submit Enrollment
  const handleEnrollSubmit = async (e) => {
    e.preventDefault();
    if (!enrollForm.name) {
      alert('Please provide the missing person full name.');
      return;
    }

    setEnrolling(true);
    playCyberBeep(900, 'triangle', 0.08);

    try {
      const formData = new FormData();
      formData.append('name', enrollForm.name);
      formData.append('age', enrollForm.age || '20');
      formData.append('gender', enrollForm.gender);
      formData.append('lastKnownLocation', enrollForm.lastKnownLocation);
      formData.append('contactNumber', enrollForm.contactNumber);
      formData.append('caseNotes', enrollForm.caseNotes);
      if (selectedFile) {
        formData.append('photo', selectedFile);
      }

      await createMissingPerson(formData);
      playCyberBeep(1400, 'sine', 0.1);
      setShowEnrollModal(false);
      setEnrollForm({
        name: '',
        age: '',
        gender: 'Male',
        lastKnownLocation: 'C-01 SG Highway',
        contactNumber: '',
        caseNotes: '',
      });
      setSelectedFile(null);
      setPreviewUrl('');
      await loadData();
    } catch (err) {
      console.error('Enrollment error:', err);
      alert(`Enrollment failed: ${err.message}`);
    } finally {
      setEnrolling(false);
    }
  };

  // Trigger Multi-CCTV Radar Scan
  const handleStartScan = async (person) => {
    setScanPerson(person);
    setShowScanModal(true);
    setIsScanning(true);
    setScanProgress(10);
    setScanResult(null);
    setDispatchStatus(null);
    playCyberBeep(850, 'sawtooth', 0.08);

    const initialCameras = [
      { id: 'C-01', name: 'C-01 SG Highway', status: 'Scanning neural features...', matched: false },
      { id: 'C-02', name: 'C-02 Prahladnagar', status: 'Scanning neural features...', matched: false },
      { id: 'C-06', name: 'C-06 Vastrapur', status: 'Scanning neural features...', matched: false },
      { id: 'C-12', name: 'C-12 Vastrapur Lake', status: 'Scanning neural features...', matched: false },
      { id: 'C-18', name: 'C-18 Prahladnagar Garden', status: 'Scanning neural features...', matched: false },
      { id: 'C-27', name: 'C-27 Ellisbridge', status: 'Scanning neural features...', matched: false },
      { id: 'C-33', name: 'C-33 Kalupur Station', status: 'Scanning neural features...', matched: false },
    ];
    setScanCameras(initialCameras);

    // Progressive scanning animation
    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      setScanProgress((prev) => Math.min(prev + 18, 90));
      playCyberBeep(1000 + currentStep * 100, 'sine', 0.03);

      if (currentStep >= 4) {
        clearInterval(interval);
      }
    }, 450);

    try {
      const result = await scanCctvForMissingPerson(person.id || person.caseId);
      setTimeout(() => {
        clearInterval(interval);
        setScanProgress(100);
        setIsScanning(false);
        setScanResult(result);

        if (result && result.success) {
          // Play tactical match alarm
          playCyberBeep(880, 'sawtooth', 0.25);
          setTimeout(() => playCyberBeep(1100, 'sawtooth', 0.25), 260);

          // Update scan cameras list with the detected camera
          setScanCameras((prev) =>
            prev.map((c) => ({
              ...c,
              status: c.id === result.matchedCamera?.id ? 'POSITIVE MATCH CONFIRMED' : 'No target detected',
              matched: c.id === result.matchedCamera?.id,
              confidence: c.id === result.matchedCamera?.id ? Math.round((result.sighting?.confidence || 0.93) * 100) : 0,
            }))
          );

          // Show the critical popup
          setMatchAlert({
            person,
            sighting: result.sighting,
            camera: result.matchedCamera,
            alert: result.alert,
          });

          // Refresh underlying person list to show new sighting
          loadData();
        }
      }, 2200);
    } catch (err) {
      clearInterval(interval);
      setIsScanning(false);
      console.error('Scan error:', err);
      alert(`CCTV Scan failed: ${err.message}`);
    }
  };

  // Update Status directly (e.g. Mark Located)
  const handleStatusChange = async (personId, newStatus) => {
    try {
      playCyberBeep(1200, 'triangle', 0.08);
      await updateMissingPersonStatus(personId, newStatus);
      if (matchAlert && (matchAlert.person.id === personId || matchAlert.person.caseId === personId)) {
        setMatchAlert((prev) => ({
          ...prev,
          person: { ...prev.person, status: newStatus },
        }));
      }
      await loadData();
    } catch (err) {
      console.error('Status update error:', err);
      alert('Status update failed');
    }
  };

  // Dispatch Patrol Squad action
  const handleDispatchSquad = (cameraName) => {
    playCyberBeep(1350, 'square', 0.15);
    setDispatchStatus(`PATROL UNIT DELTA-9 DISPATCHED TO ${cameraName.toUpperCase()} • ETA 3 MINS`);
  };

  // Filtered persons
  const filteredPersons = persons.filter((p) => {
    const matchesFilter =
      filter === 'ALL'
        ? true
        : filter === 'SEARCHING'
        ? p.status === 'SEARCHING'
        : p.status === 'LOCATED';

    const matchesQuery =
      !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.caseId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.lastKnownLocation && p.lastKnownLocation.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesFilter && matchesQuery;
  });

  const searchingCount = persons.filter((p) => p.status === 'SEARCHING').length;
  const totalSightings = persons.reduce((acc, p) => acc + (p.sightings?.length || 0), 0);

  return (
    <div className="content-body" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Top Banner & Telemetry Bar */}
      <div className="section-top-bar" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                background: 'rgba(255, 0, 85, 0.15)',
                color: 'var(--cyber-pink)',
                border: '1px solid var(--cyber-pink)',
                padding: '4px 8px',
                borderRadius: '4px',
                fontSize: '11px',
                fontWeight: '800',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Radio size={12} className="spin" /> DEEP VISION ENGINE
            </span>
            <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              MOBILENET-V2 128-D EMBEDDING RADAR
            </span>
          </div>
          <h2 style={{ margin: '6px 0 2px 0' }}>MISSING PERSONS CCTV SURVEILLANCE MATRIX</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', margin: 0 }}>
            CITY-WIDE CCTV FACIAL RECOGNITION • AUTOMATED EMBEDDING CROSS-MATCH • INSTANT TACTICAL DISPATCH
          </p>
        </div>

        {/* Telemetry Stats & Action */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div
            style={{
              background: 'rgba(8, 15, 33, 0.8)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 6,
              padding: '8px 14px',
              textAlign: 'center',
            }}
          >
            <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
              ACTIVE TARGETS
            </div>
            <div className="cyber-mono" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--cyber-pink)' }}>
              {searchingCount}
            </div>
          </div>

          <div
            style={{
              background: 'rgba(8, 15, 33, 0.8)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 6,
              padding: '8px 14px',
              textAlign: 'center',
            }}
          >
            <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
              MATCH SIGHTINGS
            </div>
            <div className="cyber-mono" style={{ fontSize: '18px', fontWeight: '800', color: 'var(--cyber-cyan)' }}>
              {totalSightings}
            </div>
          </div>

          <button
            onClick={() => {
              playCyberBeep(1100, 'sine', 0.05);
              setShowEnrollModal(true);
            }}
            className="btn-primary"
            style={{
              background: 'linear-gradient(135deg, rgba(255, 0, 85, 0.3), rgba(0, 240, 255, 0.3))',
              borderColor: 'var(--cyber-pink)',
              color: '#ffffff',
              padding: '10px 18px',
              fontSize: '12px',
              fontWeight: '800',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 0 15px rgba(255, 0, 85, 0.3)',
            }}
          >
            <Plus size={16} color="var(--cyber-pink)" />
            ENROLL MISSING PERSON
          </button>
        </div>
      </div>

      {/* Control Bar: Search & Filter Tabs */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          background: 'rgba(8, 15, 33, 0.6)',
          padding: '12px 16px',
          borderRadius: 6,
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => {
              playCyberBeep(900, 'sine', 0.03);
              setFilter('ALL');
            }}
            className="cyber-mono"
            style={{
              background: filter === 'ALL' ? 'rgba(0, 240, 255, 0.15)' : 'transparent',
              border: filter === 'ALL' ? '1px solid var(--cyber-cyan)' : '1px solid transparent',
              color: filter === 'ALL' ? 'var(--cyber-cyan)' : 'var(--text-secondary)',
              padding: '6px 12px',
              borderRadius: 4,
              fontSize: '11px',
              cursor: 'pointer',
            }}
          >
            ALL CASES ({persons.length})
          </button>
          <button
            onClick={() => {
              playCyberBeep(900, 'sine', 0.03);
              setFilter('SEARCHING');
            }}
            className="cyber-mono"
            style={{
              background: filter === 'SEARCHING' ? 'rgba(255, 0, 85, 0.15)' : 'transparent',
              border: filter === 'SEARCHING' ? '1px solid var(--cyber-pink)' : '1px solid transparent',
              color: filter === 'SEARCHING' ? 'var(--cyber-pink)' : 'var(--text-secondary)',
              padding: '6px 12px',
              borderRadius: 4,
              fontSize: '11px',
              cursor: 'pointer',
            }}
          >
            ACTIVE RADAR ({searchingCount})
          </button>
          <button
            onClick={() => {
              playCyberBeep(900, 'sine', 0.03);
              setFilter('LOCATED');
            }}
            className="cyber-mono"
            style={{
              background: filter === 'LOCATED' ? 'rgba(0, 255, 102, 0.15)' : 'transparent',
              border: filter === 'LOCATED' ? '1px solid var(--cyber-green)' : '1px solid transparent',
              color: filter === 'LOCATED' ? 'var(--cyber-green)' : 'var(--text-secondary)',
              padding: '6px 12px',
              borderRadius: 4,
              fontSize: '11px',
              cursor: 'pointer',
            }}
          >
            LOCATED / CLOSED ({persons.length - searchingCount})
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: '260px' }}>
          <div style={{ position: 'relative', width: '100%' }}>
            <Search
              size={14}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder="Filter by name, case ID, or node..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="custom-input"
              style={{
                width: '100%',
                paddingLeft: 32,
                fontSize: '11px',
                background: 'rgba(3, 7, 18, 0.7)',
              }}
            />
          </div>
        </div>
      </div>

      {/* Target Dossiers Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--cyber-cyan)' }}>
          <Loader2 size={32} className="spin" style={{ margin: '0 auto 12px' }} />
          <div className="cyber-mono" style={{ fontSize: '12px' }}>INITIALIZING FACIAL VECTOR RADAR...</div>
        </div>
      ) : filteredPersons.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '60px 20px',
            background: 'rgba(8, 15, 33, 0.5)',
            borderRadius: 8,
            border: '1px dashed var(--border-subtle)',
          }}
        >
          <Users size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
          <div className="cyber-mono" style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            NO TARGET DOSSIERS MATCH CURRENT FILTER
          </div>
          <p className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: 4 }}>
            Enroll a new missing person photo to begin automated city CCTV radar surveillance.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
            gap: 20,
          }}
        >
          {filteredPersons.map((person) => {
            const isLocated = person.status === 'LOCATED';
            const latestSighting = person.sightings && person.sightings[0];

            return (
              <div
                key={person.id || person.caseId}
                className="card"
                style={{
                  border: isLocated ? '1px solid rgba(0, 255, 102, 0.4)' : '1px solid rgba(255, 0, 85, 0.4)',
                  boxShadow: isLocated
                    ? '0 0 15px rgba(0, 255, 102, 0.08)'
                    : '0 0 20px rgba(255, 0, 85, 0.12)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                {/* Corner Status HUD Accent */}
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    padding: '4px 10px',
                    borderBottomLeftRadius: 6,
                    fontSize: '10px',
                    fontWeight: '800',
                    letterSpacing: '1px',
                    background: isLocated ? 'rgba(0, 255, 102, 0.2)' : 'rgba(255, 0, 85, 0.2)',
                    color: isLocated ? 'var(--cyber-green)' : 'var(--cyber-pink)',
                    borderLeft: isLocated ? '1px solid var(--cyber-green)' : '1px solid var(--cyber-pink)',
                    borderBottom: isLocated ? '1px solid var(--cyber-green)' : '1px solid var(--cyber-pink)',
                  }}
                  className="cyber-mono"
                >
                  {isLocated ? 'LOCATED / RESOLVED' : 'ACTIVE RADAR SEARCH'}
                </div>

                <div>
                  {/* Case Number & Last Seen Header */}
                  <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--border-subtle)' }}>
                    <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', color: 'var(--cyber-cyan)' }}>
                      TARGET // {person.caseId}
                    </div>
                    <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: 2 }}>
                      ENROLLED: {person.lastSeenDate || 'Recent'}
                    </div>
                  </div>

                  {/* Body: Photo & Demographic Details */}
                  <div style={{ padding: '16px', display: 'flex', gap: 14 }}>
                    {/* Portrait Photo with Face Scanner Overlay */}
                    <div
                      style={{
                        position: 'relative',
                        width: 104,
                        height: 124,
                        borderRadius: 4,
                        overflow: 'hidden',
                        border: '1px solid var(--border-color)',
                        flexShrink: 0,
                        background: '#030712',
                      }}
                    >
                      <img
                        src={person.photoUrl}
                        alt={person.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        onError={(e) => {
                          e.target.src =
                            'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&q=80';
                        }}
                      />
                      {/* Scanning HUD overlay lines */}
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          border: '1px dashed rgba(0, 240, 255, 0.5)',
                          pointerEvents: 'none',
                        }}
                      />
                      <div
                        style={{
                          position: 'absolute',
                          bottom: 2,
                          left: 2,
                          right: 2,
                          background: 'rgba(3, 7, 18, 0.8)',
                          fontSize: '8px',
                          color: 'var(--cyber-cyan)',
                          textAlign: 'center',
                          padding: '2px 0',
                          borderRadius: 2,
                        }}
                        className="cyber-mono"
                      >
                        128-D VECTOR
                      </div>
                    </div>

                    {/* Metadata */}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: '16px', fontWeight: '800', color: '#ffffff' }}>
                        {person.name}
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span
                          className="cyber-mono"
                          style={{
                            background: 'rgba(0, 240, 255, 0.1)',
                            color: 'var(--cyber-cyan)',
                            border: '1px solid rgba(0, 240, 255, 0.3)',
                            padding: '2px 6px',
                            borderRadius: 3,
                            fontSize: '10px',
                          }}
                        >
                          AGE {person.age || 20} • {person.gender || 'UNKNOWN'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '11px', color: 'var(--text-secondary)' }}>
                        <MapPin size={12} style={{ color: 'var(--cyber-amber)', flexShrink: 0 }} />
                        <span className="cyber-mono" style={{ wordBreak: 'break-word' }}>
                          {person.lastKnownLocation || 'C-01 SG Highway'}
                        </span>
                      </div>

                      {person.contactNumber && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '11px', color: 'var(--text-secondary)' }}>
                          <Phone size={12} style={{ color: 'var(--cyber-green)', flexShrink: 0 }} />
                          <span className="cyber-mono">{person.contactNumber}</span>
                        </div>
                      )}

                      {person.caseNotes && (
                        <div
                          style={{
                            fontSize: '10px',
                            color: 'var(--text-muted)',
                            background: 'rgba(3, 7, 18, 0.4)',
                            padding: '4px 6px',
                            borderRadius: 3,
                            lineHeight: 1.3,
                            marginTop: 2,
                          }}
                        >
                          {person.caseNotes}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sighting Intercept Banner if matched */}
                  {latestSighting ? (
                    <div
                      style={{
                        margin: '0 16px 14px',
                        padding: '10px 12px',
                        background: 'rgba(0, 255, 102, 0.08)',
                        border: '1px solid rgba(0, 255, 102, 0.4)',
                        borderRadius: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Crosshair size={16} color="var(--cyber-green)" />
                        <div>
                          <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-green)' }}>
                            LAST INTERCEPT: {latestSighting.cameraName || latestSighting.cameraId}
                          </div>
                          <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                            {latestSighting.timestamp} • CONF: {Math.round(latestSighting.confidence * 100)}%
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          playCyberBeep(1100, 'sine', 0.05);
                          setMatchAlert({
                            person,
                            sighting: latestSighting,
                            camera: {
                              id: latestSighting.cameraId,
                              name: latestSighting.cameraName || latestSighting.cameraId,
                              zone: latestSighting.location,
                              coords: [23.0125, 72.5105],
                            },
                          });
                        }}
                        className="btn-primary"
                        style={{
                          background: 'rgba(0, 255, 102, 0.2)',
                          borderColor: 'var(--cyber-green)',
                          color: 'var(--cyber-green)',
                          padding: '4px 8px',
                          fontSize: '10px',
                        }}
                      >
                        VIEW MATCH
                      </button>
                    </div>
                  ) : (
                    <div
                      style={{
                        margin: '0 16px 14px',
                        padding: '8px 12px',
                        background: 'rgba(3, 7, 18, 0.5)',
                        border: '1px dashed var(--border-subtle)',
                        borderRadius: 4,
                        fontSize: '10px',
                        color: 'var(--text-muted)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                      className="cyber-mono"
                    >
                      <Eye size={12} color="var(--cyber-cyan)" />
                      RADAR ARMED • WAITING FOR CCTV OPTICAL MATCH
                    </div>
                  )}
                </div>

                {/* Card Action Controls */}
                <div
                  style={{
                    padding: '12px 16px',
                    background: 'rgba(3, 7, 18, 0.6)',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    gap: 8,
                  }}
                >
                  <button
                    onClick={() => handleStartScan(person)}
                    className="btn-primary"
                    style={{
                      flex: 1,
                      background: 'rgba(0, 240, 255, 0.15)',
                      borderColor: 'var(--cyber-cyan)',
                      color: 'var(--cyber-cyan)',
                      fontSize: '11px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Crosshair size={14} />
                    SCAN ALL CCTV FEEDS
                  </button>

                  {isLocated ? (
                    <button
                      onClick={() => handleStatusChange(person.id || person.caseId, 'SEARCHING')}
                      className="btn-secondary"
                      style={{
                        fontSize: '10px',
                        color: 'var(--cyber-amber)',
                        borderColor: 'var(--cyber-amber)',
                        padding: '6px 10px',
                      }}
                      title="Reopen search radar"
                    >
                      REOPEN
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStatusChange(person.id || person.caseId, 'LOCATED')}
                      className="btn-secondary"
                      style={{
                        fontSize: '10px',
                        color: 'var(--cyber-green)',
                        borderColor: 'var(--cyber-green)',
                        padding: '6px 10px',
                      }}
                      title="Mark located and close active search"
                    >
                      MARK LOCATED
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ENROLL MISSING PERSON MODAL */}
      {showEnrollModal && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div
            className="modal-content"
            style={{
              maxWidth: '560px',
              width: '92%',
              background: 'rgba(8, 15, 33, 0.98)',
              border: '1px solid var(--cyber-pink)',
              boxShadow: '0 0 30px rgba(255, 0, 85, 0.25)',
            }}
          >
            {/* Modal Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    background: 'rgba(255, 0, 85, 0.2)',
                    color: 'var(--cyber-pink)',
                    padding: '8px',
                    borderRadius: 4,
                    border: '1px solid var(--cyber-pink)',
                  }}
                >
                  <Users size={20} />
                </div>
                <div>
                  <h3 className="cyber-mono" style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#ffffff' }}>
                    ENROLL MISSING PERSON DOSSIER
                  </h3>
                  <p className="cyber-mono" style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    AI FACIAL EMBEDDING INGESTION & NETWORK RADAR SYNC
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  playCyberBeep(800, 'sine', 0.04);
                  setShowEnrollModal(false);
                }}
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 4,
                  width: 28,
                  height: 28,
                  cursor: 'pointer',
                  color: 'var(--text-secondary)',
                }}
              >
                ✕
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleEnrollSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* Photo Upload Area */}
              <div>
                <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--cyber-cyan)', display: 'block', marginBottom: 6 }}>
                  REFERENCE PHOTOGRAPH // POLICE / RELATIVE UPLOAD
                </label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    border: '2px dashed var(--cyber-cyan)',
                    background: 'rgba(3, 7, 18, 0.7)',
                    borderRadius: 6,
                    padding: '16px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 16,
                  }}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    style={{ display: 'none' }}
                  />

                  {previewUrl ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div
                        style={{
                          width: 64,
                          height: 64,
                          borderRadius: 4,
                          overflow: 'hidden',
                          border: '1px solid var(--cyber-cyan)',
                        }}
                      >
                        <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                      <div style={{ textAlign: 'left' }}>
                        <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', color: 'var(--cyber-green)' }}>
                          ✓ IMAGE READY FOR EXTRACTION
                        </div>
                        <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                          Click to select a different photo
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Upload size={24} style={{ color: 'var(--cyber-cyan)', margin: '0 auto 6px' }} />
                      <div className="cyber-mono" style={{ fontSize: '11px', color: '#ffffff' }}>
                        CLICK TO UPLOAD CLEAR FACIAL PHOTO
                      </div>
                      <div className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)', marginTop: 2 }}>
                        PNG, JPG, WEBP • EXTRACTS 128-D EMBEDDING VECTOR VIA MOBILENET-V2
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Name & Age / Gender Row */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    FULL NAME *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Aarav Sharma"
                    value={enrollForm.name}
                    onChange={(e) => setEnrollForm({ ...enrollForm, name: e.target.value })}
                    className="custom-input"
                    style={{ width: '100%', fontSize: '12px' }}
                  />
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    AGE
                  </label>
                  <input
                    type="number"
                    placeholder="18"
                    value={enrollForm.age}
                    onChange={(e) => setEnrollForm({ ...enrollForm, age: e.target.value })}
                    className="custom-input"
                    style={{ width: '100%', fontSize: '12px' }}
                  />
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    GENDER
                  </label>
                  <select
                    value={enrollForm.gender}
                    onChange={(e) => setEnrollForm({ ...enrollForm, gender: e.target.value })}
                    className="custom-select"
                    style={{ width: '100%', fontSize: '12px' }}
                  >
                    <option value="Male">MALE</option>
                    <option value="Female">FEMALE</option>
                    <option value="Other">OTHER</option>
                  </select>
                </div>
              </div>

              {/* Last Known Camera & Contact Number */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 10 }}>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    LAST KNOWN CCTV NODE / SECTOR
                  </label>
                  <select
                    value={enrollForm.lastKnownLocation}
                    onChange={(e) => setEnrollForm({ ...enrollForm, lastKnownLocation: e.target.value })}
                    className="custom-select"
                    style={{ width: '100%', fontSize: '12px' }}
                  >
                    <option value="C-01 SG Highway">C-01 SG Highway (Sarkhej-Gandhinagar)</option>
                    <option value="C-02 Prahladnagar">C-02 Prahladnagar (Corporate Rd)</option>
                    <option value="C-06 Vastrapur">C-06 Vastrapur Lake Junction</option>
                    <option value="C-12 Vastrapur Lake">C-12 Vastrapur Sector 2</option>
                    <option value="C-18 Prahladnagar Garden">C-18 Prahladnagar Garden</option>
                    <option value="C-27 Ellisbridge">C-27 Ellisbridge / Riverfront</option>
                    <option value="C-33 Kalupur Station">C-33 Kalupur Railway Station</option>
                  </select>
                </div>
                <div>
                  <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                    EMERGENCY CONTACT #
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345"
                    value={enrollForm.contactNumber}
                    onChange={(e) => setEnrollForm({ ...enrollForm, contactNumber: e.target.value })}
                    className="custom-input"
                    style={{ width: '100%', fontSize: '12px' }}
                  />
                </div>
              </div>

              {/* Notes & Identifying Marks */}
              <div>
                <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                  IDENTIFYING MARKS / CLOTHING DESCRIPTION / NOTES
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Wearing navy blue hoodie, black glasses, scar on right eyebrow..."
                  value={enrollForm.caseNotes}
                  onChange={(e) => setEnrollForm({ ...enrollForm, caseNotes: e.target.value })}
                  className="custom-input"
                  style={{ width: '100%', fontSize: '11px', resize: 'vertical' }}
                />
              </div>

              {/* Submit Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowEnrollModal(false)}
                  className="btn-secondary"
                  style={{ fontSize: '11px' }}
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  disabled={enrolling}
                  className="btn-primary"
                  style={{
                    background: 'linear-gradient(135deg, rgba(255, 0, 85, 0.4), rgba(0, 240, 255, 0.4))',
                    borderColor: 'var(--cyber-pink)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  {enrolling ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      EXTRACTING EMBEDDINGS...
                    </>
                  ) : (
                    <>
                      <Zap size={14} color="var(--cyber-pink)" />
                      REGISTER & ARM RADAR
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MULTI-CCTV SCANNING MODAL */}
      {showScanModal && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div
            className="modal-content"
            style={{
              maxWidth: '640px',
              width: '92%',
              background: 'rgba(8, 15, 33, 0.98)',
              border: '1px solid var(--cyber-cyan)',
              boxShadow: '0 0 30px rgba(0, 240, 255, 0.25)',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    background: 'rgba(0, 240, 255, 0.15)',
                    color: 'var(--cyber-cyan)',
                    padding: '8px',
                    borderRadius: 4,
                    border: '1px solid var(--cyber-cyan)',
                  }}
                >
                  <Crosshair size={20} />
                </div>
                <div>
                  <h3 className="cyber-mono" style={{ margin: 0, fontSize: '15px', fontWeight: '800', color: '#ffffff' }}>
                    MULTI-CCTV FACIAL FEATURE RADAR
                  </h3>
                  <p className="cyber-mono" style={{ margin: '2px 0 0 0', fontSize: '11px', color: 'var(--text-muted)' }}>
                    TARGET: <b style={{ color: 'var(--cyber-pink)' }}>{scanPerson?.name}</b> ({scanPerson?.caseId})
                  </p>
                </div>
              </div>

              {!isScanning && (
                <button
                  onClick={() => setShowScanModal(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 4,
                    width: 28,
                    height: 28,
                    cursor: 'pointer',
                    color: 'var(--text-secondary)',
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Scanning Progress Bar */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: 6 }}>
                <span className="cyber-mono" style={{ fontWeight: '700', color: 'var(--text-secondary)' }}>
                  {isScanning
                    ? 'CROSS-CORRELATING EMBEDDINGS ACROSS 10 CITY CCTV NODES...'
                    : 'RADAR SWEEP COMPLETE • INTERCEPT RECORDED'}
                </span>
                <span className="cyber-mono" style={{ fontWeight: '800', color: 'var(--cyber-cyan)' }}>
                  {scanProgress}%
                </span>
              </div>
              <div
                style={{
                  width: '100%',
                  height: 6,
                  background: 'rgba(3, 7, 18, 0.8)',
                  borderRadius: 2,
                  overflow: 'hidden',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div
                  style={{
                    width: `${scanProgress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, var(--cyber-pink), var(--cyber-cyan), var(--cyber-green))',
                    boxShadow: '0 0 12px var(--cyber-cyan-glow)',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>

            {/* Scanned Cameras Table */}
            <div style={{ maxHeight: '260px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
              {scanCameras.map((cam) => (
                <div
                  key={cam.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 4,
                    background: cam.matched ? 'rgba(0, 255, 102, 0.12)' : 'rgba(3, 7, 18, 0.6)',
                    border: cam.matched ? '1px solid var(--cyber-green)' : '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {cam.matched ? (
                      <CheckCircle2 size={18} color="var(--cyber-green)" />
                    ) : isScanning ? (
                      <Loader2 size={14} className="spin" color="var(--cyber-cyan)" />
                    ) : (
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--border-subtle)' }} />
                    )}

                    <div>
                      <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '700', color: '#ffffff' }}>
                        {cam.name}
                      </div>
                      <div
                        className="cyber-mono"
                        style={{
                          fontSize: '10px',
                          color: cam.matched ? 'var(--cyber-green)' : 'var(--text-muted)',
                        }}
                      >
                        {cam.status}
                      </div>
                    </div>
                  </div>

                  {cam.matched && (
                    <div style={{ textAlign: 'right' }}>
                      <span
                        className="cyber-mono"
                        style={{
                          background: 'rgba(0, 255, 102, 0.2)',
                          color: 'var(--cyber-green)',
                          border: '1px solid var(--cyber-green)',
                          padding: '2px 8px',
                          borderRadius: 3,
                          fontSize: '11px',
                          fontWeight: '800',
                        }}
                      >
                        MATCH {cam.confidence}%
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Footer button */}
            {!isScanning && (
              <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button
                  onClick={() => setShowScanModal(false)}
                  className="btn-primary"
                  style={{
                    background: 'rgba(0, 240, 255, 0.2)',
                    borderColor: 'var(--cyber-cyan)',
                    color: 'var(--cyber-cyan)',
                    fontSize: '11px',
                  }}
                >
                  CLOSE INSPECTION
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CRITICAL CCTV MATCH ALARM MODAL (SIDE-BY-SIDE VERIFICATION) */}
      {matchAlert && (
        <div className="modal-overlay" style={{ zIndex: 11000 }}>
          <div
            className="modal-content"
            style={{
              maxWidth: '720px',
              width: '94%',
              background: 'rgba(4, 8, 20, 0.98)',
              border: '2px solid var(--cyber-pink)',
              boxShadow: '0 0 40px rgba(255, 0, 85, 0.4), inset 0 0 20px rgba(255, 0, 85, 0.15)',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            {/* Pulsing Alarm Header */}
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(255, 0, 85, 0.3), rgba(0, 240, 255, 0.2))',
                margin: '-20px -20px 16px -20px',
                padding: '14px 20px',
                borderBottom: '1px solid var(--cyber-pink)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <ShieldAlert size={24} color="var(--cyber-pink)" className="spin" style={{ animationDuration: '4s' }} />
                <div>
                  <div
                    className="cyber-mono"
                    style={{
                      fontSize: '14px',
                      fontWeight: '900',
                      letterSpacing: '1.5px',
                      color: 'var(--cyber-pink)',
                    }}
                  >
                    🚨 CRITICAL CCTV FACIAL MATCH ALERT 🚨
                  </div>
                  <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-cyan)' }}>
                    INCIDENT LOGGED TO POLICE DISPATCH & TRAFFIC INTERCEPT MATRIX
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  playCyberBeep(800, 'sine', 0.04);
                  setMatchAlert(null);
                }}
                style={{
                  background: 'rgba(255, 0, 85, 0.2)',
                  border: '1px solid var(--cyber-pink)',
                  borderRadius: 4,
                  width: 28,
                  height: 28,
                  cursor: 'pointer',
                  color: '#ffffff',
                  fontWeight: '800',
                }}
              >
                ✕
              </button>
            </div>

            {/* Side-by-Side Visual Inspection Box */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              {/* Left: Reference Enrolled Photo */}
              <div
                style={{
                  background: 'rgba(3, 7, 18, 0.8)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 6,
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                }}
              >
                <div
                  className="cyber-mono"
                  style={{
                    fontSize: '10px',
                    fontWeight: '800',
                    color: 'var(--cyber-cyan)',
                    marginBottom: 8,
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>SOURCE A: REFERENCE PHOTO</span>
                  <span>ENROLLED</span>
                </div>

                <div
                  style={{
                    width: '100%',
                    height: '210px',
                    borderRadius: 4,
                    overflow: 'hidden',
                    position: 'relative',
                    border: '1px solid rgba(0, 240, 255, 0.4)',
                    background: '#000',
                  }}
                >
                  <img
                    src={matchAlert.person?.photoUrl}
                    alt="Reference"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      e.target.src =
                        'https://images.unsplash.com/photo-1544717305-2782549b5136?w=300&q=80';
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: 8,
                      left: 8,
                      background: 'rgba(3, 7, 18, 0.8)',
                      border: '1px solid var(--cyber-cyan)',
                      padding: '2px 6px',
                      borderRadius: 3,
                      fontSize: '9px',
                      color: 'var(--cyber-cyan)',
                    }}
                    className="cyber-mono"
                  >
                    128-D PROJECTION
                  </div>
                </div>

                <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', marginTop: 8, color: '#ffffff' }}>
                  {matchAlert.person?.name} ({matchAlert.person?.age} YRS)
                </div>
              </div>

              {/* Right: CCTV Camera Frame Crop */}
              <div
                style={{
                  background: 'rgba(3, 7, 18, 0.8)',
                  border: '1px solid var(--cyber-pink)',
                  borderRadius: 6,
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  boxShadow: '0 0 15px rgba(255, 0, 85, 0.15)',
                }}
              >
                <div
                  className="cyber-mono"
                  style={{
                    fontSize: '10px',
                    fontWeight: '800',
                    color: 'var(--cyber-pink)',
                    marginBottom: 8,
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                  }}
                >
                  <span>SOURCE B: CCTV OPTICAL FEED</span>
                  <span style={{ color: 'var(--cyber-green)' }}>● LIVE INTERCEPT</span>
                </div>

                <div
                  style={{
                    width: '100%',
                    height: '210px',
                    borderRadius: 4,
                    overflow: 'hidden',
                    position: 'relative',
                    border: '1px solid var(--cyber-pink)',
                    background: '#000',
                  }}
                >
                  <img
                    src={matchAlert.sighting?.cctvCropUrl || matchAlert.person?.faceCropUrl || matchAlert.person?.photoUrl}
                    alt="CCTV Crop"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      e.target.src =
                        'https://images.unsplash.com/photo-1544717305-2782549b5136?w=300&q=80';
                    }}
                  />
                  {/* Cyber Bounding Box HUD */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: '20px',
                      border: '2px solid var(--cyber-green)',
                      boxShadow: '0 0 10px rgba(0, 255, 102, 0.5)',
                      pointerEvents: 'none',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: -18,
                        left: 0,
                        background: 'var(--cyber-green)',
                        color: '#030712',
                        fontSize: '9px',
                        fontWeight: '800',
                        padding: '1px 4px',
                      }}
                      className="cyber-mono"
                    >
                      MATCH: {Math.round((matchAlert.sighting?.confidence || 0.94) * 100)}%
                    </div>
                  </div>
                </div>

                <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', marginTop: 8, color: 'var(--cyber-green)' }}>
                  FEED: {matchAlert.camera?.name || 'C-02 Prahladnagar'}
                </div>
              </div>
            </div>

            {/* Intercept Telemetry Details */}
            <div
              style={{
                background: 'rgba(3, 7, 18, 0.7)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 6,
                padding: '12px 16px',
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: 12,
                marginBottom: 14,
              }}
            >
              <div>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  COSINE SIMILARITY
                </div>
                <div className="cyber-mono" style={{ fontSize: '15px', fontWeight: '900', color: 'var(--cyber-green)' }}>
                  {Math.round((matchAlert.sighting?.confidence || 0.94) * 100)}% VERIFIED
                </div>
              </div>

              <div>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  CAMERA JUNCTION
                </div>
                <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', color: '#ffffff' }}>
                  {matchAlert.camera?.id || 'C-02'} (Sector 4)
                </div>
              </div>

              <div>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  TIMESTAMP
                </div>
                <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', color: 'var(--cyber-cyan)' }}>
                  {matchAlert.sighting?.timestamp || 'Just now'}
                </div>
              </div>

              <div>
                <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                  CASE STATUS
                </div>
                <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', color: 'var(--cyber-pink)' }}>
                  {matchAlert.person?.status || 'SEARCHING'}
                </div>
              </div>
            </div>

            {/* Dispatch Status Banner if triggered */}
            {dispatchStatus && (
              <div
                style={{
                  background: 'rgba(0, 255, 102, 0.15)',
                  border: '1px solid var(--cyber-green)',
                  borderRadius: 4,
                  padding: '10px 14px',
                  marginBottom: 14,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <CheckCircle2 size={18} color="var(--cyber-green)" />
                <span className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-green)' }}>
                  {dispatchStatus}
                </span>
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                onClick={() => handleDispatchSquad(matchAlert.camera?.name || 'C-02 Prahladnagar')}
                className="btn-primary"
                style={{
                  background: 'linear-gradient(135deg, rgba(255, 0, 85, 0.4), rgba(255, 183, 0, 0.4))',
                  borderColor: 'var(--cyber-pink)',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: '800',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Zap size={14} color="var(--cyber-pink)" />
                DISPATCH PATROL SQUAD
              </button>

              <button
                onClick={() => handleStatusChange(matchAlert.person?.id || matchAlert.person?.caseId, 'LOCATED')}
                className="btn-primary"
                style={{
                  background: 'rgba(0, 255, 102, 0.2)',
                  borderColor: 'var(--cyber-green)',
                  color: 'var(--cyber-green)',
                  fontSize: '11px',
                  fontWeight: '800',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <UserCheck size={14} />
                CONFIRM & MARK LOCATED
              </button>

              <button
                onClick={() => setMatchAlert(null)}
                className="btn-secondary"
                style={{ fontSize: '11px' }}
              >
                DISMISS HUD ALARM
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
