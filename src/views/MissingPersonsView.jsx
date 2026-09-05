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
  UserCheck,
  Tag,
  Trash2,
  RotateCw,
  Sliders,
  HelpCircle,
  Camera,
  Info,
  Edit3,
  AlertCircle,
  X,
  Save
} from 'lucide-react';
import {
  fetchMissingPersons,
  createMissingPerson,
  updateMissingPerson,
  deleteMissingPerson,
  updateMissingPersonStatus,
  scanCctvForMissingPerson
} from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

// Quick Preset Samples for 1-Click Instant Testing
const PRESET_SAMPLES = [
  {
    id: 'sample-1',
    name: 'Rohan Mehra',
    age: 17,
    gender: 'Male',
    urgency: 'Critical',
    lastKnownLocation: 'C-02 Prahladnagar',
    contactNumber: '+91 98251 44321',
    caseNotes: 'Last seen near Prahladnagar Garden. Wearing navy blue hoodie and black backpack.',
    photoUrl: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=400&q=80',
    tags: ['Navy Hoodie', 'Black Backpack', 'Silver Watch']
  },
  {
    id: 'sample-2',
    name: 'Pooja Verma',
    age: 21,
    gender: 'Female',
    urgency: 'Elevated',
    lastKnownLocation: 'C-01 SG Highway',
    contactNumber: '+91 97241 88900',
    caseNotes: 'Student heading toward SG Highway transit hub. Wearing maroon jacket, black glasses.',
    photoUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&q=80',
    tags: ['Maroon Jacket', 'Black Glasses']
  },
  {
    id: 'sample-3',
    name: 'Vikram Joshi',
    age: 34,
    gender: 'Male',
    urgency: 'Standard',
    lastKnownLocation: 'C-06 Vastrapur',
    contactNumber: '+91 99092 11223',
    caseNotes: 'Last sighted near Vastrapur Lake junction. Denim jacket, scar on right cheek.',
    photoUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
    tags: ['Denim Jacket', 'Scar on Face', 'Cap']
  }
];

// Quick Clickable Descriptive Tags
const QUICK_TAGS = [
  'Black Glasses',
  'Navy Hoodie',
  'Blue Backpack',
  'Leather Jacket',
  'Denim Jeans',
  'Scar on Face',
  'Silver Watch',
  'Baseball Cap',
  'Running Shoes'
];

export default function MissingPersonsView() {
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL'); // 'ALL' | 'SEARCHING' | 'LOCATED'
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  // Enrollment Modal state
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [caseIdPreview, setCaseIdPreview] = useState('');

  const [enrollForm, setEnrollForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    urgency: 'Critical',
    lastKnownLocation: 'C-01 SG Highway',
    lastSeenDate: '',
    contactNumber: '',
    contactRole: 'Parent / Guardian',
    caseNotes: '',
  });

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [imageMeta, setImageMeta] = useState(null);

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

  // Edit Modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editDragging, setEditDragging] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    age: '',
    gender: 'Male',
    urgency: 'Critical',
    lastKnownLocation: 'C-01 SG Highway',
    lastSeenDate: '',
    contactNumber: '',
    caseNotes: '',
    status: 'SEARCHING',
  });
  const [editSelectedFile, setEditSelectedFile] = useState(null);
  const [editPreviewUrl, setEditPreviewUrl] = useState('');
  const [editImageMeta, setEditImageMeta] = useState(null);
  const editFileInputRef = useRef(null);

  // Delete Confirmation Modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletingPerson, setDeletingPerson] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast Notification state
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 4500);
  };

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

  // Generate tactical case ID when opening enrollment modal
  const handleOpenEnrollModal = () => {
    playCyberBeep(1100, 'sine', 0.05);
    const randomCaseNum = Math.floor(1000 + Math.random() * 9000);
    setCaseIdPreview(`CASE-MP-${randomCaseNum}`);
    setEnrollForm({
      name: '',
      age: '',
      gender: 'Male',
      urgency: 'Critical',
      lastKnownLocation: 'C-01 SG Highway',
      lastSeenDate: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today',
      contactNumber: '',
      contactRole: 'Parent / Guardian',
      caseNotes: '',
    });
    setSelectedFile(null);
    setPreviewUrl('');
    setImageMeta(null);
    setShowEnrollModal(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (person) => {
    playCyberBeep(1100, 'sine', 0.05);
    setEditingPerson(person);
    setEditForm({
      name: person.name || '',
      age: String(person.age || 20),
      gender: person.gender || 'Male',
      urgency: person.urgency || 'Critical',
      lastKnownLocation: person.lastKnownLocation || 'C-01 SG Highway',
      lastSeenDate: person.lastSeenDate || '',
      contactNumber: person.contactNumber || '',
      caseNotes: person.caseNotes || '',
      status: person.status || 'SEARCHING',
    });
    setEditSelectedFile(null);
    setEditPreviewUrl(person.photoUrl || '');
    setEditImageMeta(null);
    setShowEditModal(true);
  };

  // Open Delete Confirmation Modal
  const handleOpenDeleteModal = (person) => {
    playCyberBeep(700, 'sawtooth', 0.08);
    setDeletingPerson(person);
    setShowDeleteModal(true);
  };

  // Handle File selection from input
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const processSelectedFile = (file) => {
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    setImageMeta({
      name: file.name,
      size: (file.size / 1024).toFixed(1) + ' KB',
      type: file.type || 'image/jpeg'
    });
    playCyberBeep(1300, 'sine', 0.06);
  };

  // Handle Edit File selection
  const handleEditFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processEditSelectedFile(file);
    }
  };

  const processEditSelectedFile = (file) => {
    setEditSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setEditPreviewUrl(objectUrl);
    setEditImageMeta({
      name: file.name,
      size: (file.size / 1024).toFixed(1) + ' KB',
      type: file.type || 'image/jpeg'
    });
    playCyberBeep(1300, 'sine', 0.06);
  };

  // Drag & Drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processSelectedFile(file);
    }
  };

  // Edit Drag & Drop handlers
  const handleEditDragOver = (e) => {
    e.preventDefault();
    setEditDragging(true);
  };

  const handleEditDragLeave = () => {
    setEditDragging(false);
  };

  const handleEditDrop = (e) => {
    e.preventDefault();
    setEditDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      processEditSelectedFile(file);
    }
  };

  // 1-Click Preset Target Ingestion
  const handleSelectPreset = async (preset) => {
    playCyberBeep(1200, 'triangle', 0.08);
    setEnrollForm({
      name: preset.name,
      age: String(preset.age),
      gender: preset.gender,
      urgency: preset.urgency,
      lastKnownLocation: preset.lastKnownLocation,
      lastSeenDate: '10 Mins Ago, Today',
      contactNumber: preset.contactNumber,
      contactRole: 'Guardian',
      caseNotes: preset.caseNotes,
    });
    setPreviewUrl(preset.photoUrl);
    setImageMeta({
      name: `${preset.name.toLowerCase().replace(/\s+/g, '_')}.jpg`,
      size: '142.6 KB',
      type: 'image/jpeg'
    });

    // Convert sample URL to Blob -> File for actual multipart upload
    try {
      const res = await fetch(preset.photoUrl);
      const blob = await res.blob();
      const file = new File([blob], `${preset.name.toLowerCase().replace(/\s+/g, '_')}.jpg`, { type: 'image/jpeg' });
      setSelectedFile(file);
    } catch (err) {
      console.warn('Preset blob fetch fallback:', err);
    }
  };

  // Append Quick Tag to Case Notes
  const handleAddTag = (tag) => {
    playCyberBeep(1000, 'sine', 0.03);
    setEnrollForm((prev) => {
      const existing = prev.caseNotes.trim();
      const newNotes = existing ? `${existing}, ${tag}` : tag;
      return { ...prev, caseNotes: newNotes };
    });
  };

  // Append Quick Tag to Edit Case Notes
  const handleAddEditTag = (tag) => {
    playCyberBeep(1000, 'sine', 0.03);
    setEditForm((prev) => {
      const existing = prev.caseNotes.trim();
      const newNotes = existing ? `${existing}, ${tag}` : tag;
      return { ...prev, caseNotes: newNotes };
    });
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
      formData.append('lastSeenDate', enrollForm.lastSeenDate);
      formData.append('contactNumber', enrollForm.contactNumber);
      formData.append('caseNotes', enrollForm.caseNotes);
      if (selectedFile) {
        formData.append('photo', selectedFile);
      }

      await createMissingPerson(formData);
      playCyberBeep(1400, 'sine', 0.1);
      setShowEnrollModal(false);
      showToast(`Missing person case registered successfully!`, 'success');
      await loadData();
    } catch (err) {
      console.error('Enrollment error:', err);
      showToast(`Enrollment failed: ${err.message}`, 'error');
    } finally {
      setEnrolling(false);
    }
  };

  // Submit Edit Details & Photo
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!editForm.name) {
      alert('Please provide the missing person full name.');
      return;
    }

    setIsEditing(true);
    playCyberBeep(900, 'triangle', 0.08);

    try {
      const formData = new FormData();
      formData.append('name', editForm.name);
      formData.append('age', editForm.age || '20');
      formData.append('gender', editForm.gender);
      formData.append('lastKnownLocation', editForm.lastKnownLocation);
      formData.append('lastSeenDate', editForm.lastSeenDate);
      formData.append('contactNumber', editForm.contactNumber);
      formData.append('caseNotes', editForm.caseNotes);
      formData.append('status', editForm.status);
      if (editSelectedFile) {
        formData.append('photo', editSelectedFile);
      }

      const targetId = editingPerson.id || editingPerson.caseId || editingPerson._id;
      await updateMissingPerson(targetId, formData);
      playCyberBeep(1400, 'sine', 0.1);
      setShowEditModal(false);
      showToast(`Case ${editingPerson.caseId || ''} updated successfully!`, 'success');
      await loadData();
    } catch (err) {
      console.error('Edit error:', err);
      showToast(`Update failed: ${err.message}`, 'error');
    } finally {
      setIsEditing(false);
    }
  };

  // Confirm and Execute Deletion
  const handleConfirmDelete = async () => {
    if (!deletingPerson) return;
    setIsDeleting(true);
    playCyberBeep(650, 'sawtooth', 0.12);

    try {
      const targetId = deletingPerson.id || deletingPerson.caseId || deletingPerson._id;
      await deleteMissingPerson(targetId);
      playCyberBeep(1300, 'sine', 0.1);
      setShowDeleteModal(false);
      showToast(`Target case ${deletingPerson.caseId} deleted permanently.`, 'success');
      setDeletingPerson(null);
      await loadData();
    } catch (err) {
      console.error('Delete error:', err);
      showToast(`Delete failed: ${err.message}`, 'error');
    } finally {
      setIsDeleting(false);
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
          playCyberBeep(880, 'sawtooth', 0.25);
          setTimeout(() => playCyberBeep(1100, 'sawtooth', 0.25), 260);

          setScanCameras((prev) =>
            prev.map((c) => ({
              ...c,
              status: c.id === result.matchedCamera?.id ? 'POSITIVE MATCH CONFIRMED' : 'No target detected',
              matched: c.id === result.matchedCamera?.id,
              confidence: c.id === result.matchedCamera?.id ? Math.round((result.sighting?.confidence || 0.93) * 100) : 0,
            }))
          );

          setMatchAlert({
            person,
            sighting: result.sighting,
            camera: result.matchedCamera,
            alert: result.alert,
          });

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

  // Update Status directly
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
      {/* Dynamic Laser Scanning Keyframes for HUD & High-Contrast Form Inputs */}
      <style>{`
        @keyframes scanVertical {
          0% { top: 0%; opacity: 0.8; }
          50% { top: 96%; opacity: 1; }
          100% { top: 0%; opacity: 0.8; }
        }
        @keyframes pulseGlow {
          0%, 100% { box-shadow: 0 0 15px rgba(255, 0, 85, 0.2); }
          50% { box-shadow: 0 0 30px rgba(255, 0, 85, 0.45); }
        }
        .cyber-corner-box {
          position: relative;
        }
        .cyber-corner-box::before, .cyber-corner-box::after {
          content: '';
          position: absolute;
          width: 10px;
          height: 10px;
          pointer-events: none;
        }
        .cyber-corner-box::before {
          top: -1px;
          left: -1px;
          border-top: 2px solid var(--cyber-pink);
          border-left: 2px solid var(--cyber-pink);
        }
        .cyber-corner-box::after {
          bottom: -1px;
          right: -1px;
          border-bottom: 2px solid var(--cyber-cyan);
          border-right: 2px solid var(--cyber-cyan);
        }
        /* Explicit high-contrast input styles */
        .custom-input, .custom-select, input[type="text"], input[type="number"], textarea, select {
          color: #ffffff !important;
          background-color: rgba(3, 7, 18, 0.95) !important;
          border: 1px solid rgba(56, 189, 248, 0.5) !important;
          border-radius: 4px !important;
          outline: none !important;
          box-sizing: border-box !important;
        }
        .custom-input::placeholder, textarea::placeholder {
          color: rgba(148, 163, 184, 0.75) !important;
        }
        .custom-input:focus, .custom-select:focus, textarea:focus, select:focus {
          border-color: #00f0ff !important;
          box-shadow: 0 0 12px rgba(0, 240, 255, 0.4) !important;
        }
        select option {
          background-color: #0b1120 !important;
          color: #ffffff !important;
        }
      `}</style>

      {/* Toast Notification HUD Banner */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 24,
            right: 24,
            zIndex: 99999,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '12px 18px',
            borderRadius: 6,
            background: toast.type === 'error' ? 'rgba(30, 10, 18, 0.98)' : 'rgba(8, 26, 24, 0.98)',
            border: toast.type === 'error' ? '1px solid var(--cyber-pink)' : '1px solid var(--cyber-green)',
            boxShadow: toast.type === 'error' ? '0 0 25px rgba(255, 0, 85, 0.4)' : '0 0 25px rgba(0, 255, 102, 0.4)',
            color: '#ffffff',
            fontSize: '12px',
            fontWeight: '700',
            animation: 'pulseGlow 2s infinite ease-in-out',
          }}
          className="cyber-mono"
        >
          {toast.type === 'error' ? (
            <AlertTriangle size={18} color="var(--cyber-pink)" />
          ) : (
            <CheckCircle2 size={18} color="var(--cyber-green)" />
          )}
          <span>{toast.message}</span>
          <button
            onClick={() => setToast(null)}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              marginLeft: 8,
              fontSize: '14px',
            }}
          >
            ✕
          </button>
        </div>
      )}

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
            onClick={handleOpenEnrollModal}
            className="btn-primary"
            style={{
              background: 'linear-gradient(135deg, rgba(255, 0, 85, 0.35), rgba(0, 240, 255, 0.35))',
              borderColor: 'var(--cyber-pink)',
              color: '#ffffff',
              padding: '10px 18px',
              fontSize: '12px',
              fontWeight: '800',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 0 18px rgba(255, 0, 85, 0.35)',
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
          gap: 14,
          background: 'rgba(8, 15, 33, 0.75)',
          padding: '10px 16px',
          borderRadius: 6,
          border: '1px solid var(--border-subtle)',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.4)',
        }}
      >
        {/* Left: Segmented Filter Control Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            background: 'rgba(3, 7, 18, 0.6)',
            padding: '4px',
            borderRadius: 6,
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              playCyberBeep(900, 'sine', 0.03);
              setFilter('ALL');
            }}
            className="cyber-mono"
            style={{
              background: filter === 'ALL' ? 'rgba(0, 240, 255, 0.18)' : 'transparent',
              border: filter === 'ALL' ? '1px solid var(--cyber-cyan)' : '1px solid transparent',
              color: filter === 'ALL' ? 'var(--cyber-cyan)' : 'var(--text-secondary)',
              padding: '6px 12px',
              borderRadius: 4,
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.15s ease',
            }}
          >
            <Users size={13} />
            ALL DOSSIERS ({persons.length})
          </button>

          <button
            type="button"
            onClick={() => {
              playCyberBeep(900, 'sine', 0.03);
              setFilter('SEARCHING');
            }}
            className="cyber-mono"
            style={{
              background: filter === 'SEARCHING' ? 'rgba(255, 0, 85, 0.18)' : 'transparent',
              border: filter === 'SEARCHING' ? '1px solid var(--cyber-pink)' : '1px solid transparent',
              color: filter === 'SEARCHING' ? 'var(--cyber-pink)' : 'var(--text-secondary)',
              padding: '6px 12px',
              borderRadius: 4,
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.15s ease',
            }}
          >
            <Radio size={12} className={filter === 'SEARCHING' ? 'spin' : ''} />
            ACTIVE RADAR ({searchingCount})
          </button>

          <button
            type="button"
            onClick={() => {
              playCyberBeep(900, 'sine', 0.03);
              setFilter('LOCATED');
            }}
            className="cyber-mono"
            style={{
              background: filter === 'LOCATED' ? 'rgba(0, 255, 102, 0.18)' : 'transparent',
              border: filter === 'LOCATED' ? '1px solid var(--cyber-green)' : '1px solid transparent',
              color: filter === 'LOCATED' ? 'var(--cyber-green)' : 'var(--text-secondary)',
              padding: '6px 12px',
              borderRadius: 4,
              fontSize: '11px',
              fontWeight: '700',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              transition: 'all 0.15s ease',
            }}
          >
            <CheckCircle2 size={13} />
            LOCATED ({persons.length - searchingCount})
          </button>
        </div>

        {/* Right: High-Tech Cyber Search Bar Console */}
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            background: isSearchFocused
              ? 'rgba(6, 14, 35, 0.95)'
              : searchQuery
              ? 'rgba(4, 10, 26, 0.9)'
              : 'rgba(3, 7, 18, 0.75)',
            border: isSearchFocused
              ? '1px solid var(--cyber-cyan)'
              : searchQuery
              ? '1px solid rgba(0, 240, 255, 0.45)'
              : '1px solid var(--border-color)',
            boxShadow: isSearchFocused
              ? '0 0 16px rgba(0, 240, 255, 0.3), inset 0 0 8px rgba(0, 240, 255, 0.1)'
              : 'none',
            borderRadius: 6,
            padding: '0 10px 0 12px',
            height: '38px',
            minWidth: '340px',
            flex: '1',
            maxWidth: '420px',
            transition: 'all 0.2s ease',
          }}
        >
          {/* Cyber Search Icon */}
          <Search
            size={15}
            style={{
              color: isSearchFocused || searchQuery ? 'var(--cyber-cyan)' : 'var(--text-muted)',
              flexShrink: 0,
              transition: 'color 0.2s ease',
              marginRight: 8,
            }}
          />

          {/* Search Input Field */}
          <input
            type="text"
            placeholder="FILTER BY NAME, CASE ID, CAMERA..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            className="cyber-mono"
            style={{
              width: '100%',
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: '600',
              letterSpacing: '0.5px',
              padding: 0,
            }}
          />

          {/* Right Action: Match Count Badge & Clear Button */}
          {searchQuery ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <span
                className="cyber-mono"
                style={{
                  background: filteredPersons.length > 0 ? 'rgba(0, 240, 255, 0.15)' : 'rgba(255, 0, 85, 0.15)',
                  color: filteredPersons.length > 0 ? 'var(--cyber-cyan)' : 'var(--cyber-pink)',
                  border: filteredPersons.length > 0 ? '1px solid rgba(0, 240, 255, 0.3)' : '1px solid rgba(255, 0, 85, 0.3)',
                  fontSize: '9px',
                  fontWeight: '800',
                  padding: '2px 6px',
                  borderRadius: 3,
                  whiteSpace: 'nowrap',
                }}
              >
                {filteredPersons.length} {filteredPersons.length === 1 ? 'MATCH' : 'MATCHES'}
              </span>
              <button
                type="button"
                onClick={() => {
                  playCyberBeep(750, 'sine', 0.03);
                  setSearchQuery('');
                }}
                style={{
                  background: 'rgba(255, 0, 85, 0.15)',
                  border: '1px solid rgba(255, 0, 85, 0.4)',
                  color: 'var(--cyber-pink)',
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  cursor: 'pointer',
                  fontSize: '10px',
                  fontWeight: '800',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 0,
                  transition: 'all 0.15s ease',
                }}
                title="Clear Search"
              >
                ✕
              </button>
            </div>
          ) : (
            <span
              className="cyber-mono"
              style={{
                background: 'rgba(13, 24, 51, 0.6)',
                color: 'var(--text-muted)',
                fontSize: '9px',
                fontWeight: '700',
                padding: '2px 6px',
                borderRadius: 3,
                border: '1px solid var(--border-subtle)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              RADAR
            </span>
          )}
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
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Users size={40} style={{ color: 'var(--text-muted)' }} />
          <div className="cyber-mono" style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '700' }}>
            {searchQuery
              ? `NO TARGET DOSSIERS MATCHING "${searchQuery.toUpperCase()}"`
              : 'NO TARGET DOSSIERS MATCH CURRENT FILTER'}
          </div>
          <p className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0, maxWidth: '460px' }}>
            {searchQuery
              ? 'Try modifying your search keywords (e.g. search by first name, case ID like MP-4921, or camera sector).'
              : 'Enroll a new missing person photo to begin automated city CCTV radar surveillance.'}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                playCyberBeep(800, 'sine', 0.04);
                setSearchQuery('');
                setFilter('ALL');
              }}
              className="btn-secondary"
              style={{ fontSize: '11px', marginTop: 6 }}
            >
              RESET SEARCH FILTERS
            </button>
          )}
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
                className="card cyber-corner-box"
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
                          background: 'rgba(3, 7, 18, 0.85)',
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
                    padding: '10px 14px',
                    background: 'rgba(3, 7, 18, 0.75)',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 6,
                  }}
                >
                  <button
                    onClick={() => handleStartScan(person)}
                    className="btn-primary"
                    style={{
                      flex: '1 1 auto',
                      minWidth: '130px',
                      background: 'rgba(0, 240, 255, 0.15)',
                      borderColor: 'var(--cyber-cyan)',
                      color: 'var(--cyber-cyan)',
                      fontSize: '11px',
                      fontWeight: '800',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      padding: '7px 10px',
                    }}
                  >
                    <Crosshair size={13} />
                    SCAN CCTV FEEDS
                  </button>

                  <button
                    onClick={() => handleOpenEditModal(person)}
                    className="btn-secondary"
                    style={{
                      fontSize: '10px',
                      color: 'var(--cyber-cyan)',
                      borderColor: 'rgba(0, 240, 255, 0.4)',
                      background: 'rgba(0, 240, 255, 0.08)',
                      padding: '6px 9px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer',
                    }}
                    title="Edit details & update photo"
                  >
                    <Edit3 size={12} />
                    EDIT
                  </button>

                  <button
                    onClick={() => handleOpenDeleteModal(person)}
                    className="btn-secondary"
                    style={{
                      fontSize: '10px',
                      color: 'var(--cyber-pink)',
                      borderColor: 'rgba(255, 0, 85, 0.4)',
                      background: 'rgba(255, 0, 85, 0.08)',
                      padding: '6px 9px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer',
                    }}
                    title="Delete record & photo from system"
                  >
                    <Trash2 size={12} />
                    DELETE
                  </button>

                  {isLocated ? (
                    <button
                      onClick={() => handleStatusChange(person.id || person.caseId || person._id, 'SEARCHING')}
                      className="btn-secondary"
                      style={{
                        fontSize: '10px',
                        color: 'var(--cyber-amber)',
                        borderColor: 'var(--cyber-amber)',
                        padding: '6px 8px',
                        cursor: 'pointer',
                      }}
                      title="Reopen search radar"
                    >
                      REOPEN
                    </button>
                  ) : (
                    <button
                      onClick={() => handleStatusChange(person.id || person.caseId || person._id, 'LOCATED')}
                      className="btn-secondary"
                      style={{
                        fontSize: '10px',
                        color: 'var(--cyber-green)',
                        borderColor: 'var(--cyber-green)',
                        padding: '6px 8px',
                        cursor: 'pointer',
                      }}
                      title="Mark located and close active search"
                    >
                      LOCATED
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* NEXT-GEN CYBER ENROLLMENT FORM MODAL                         */}
      {/* ============================================================ */}
      {showEnrollModal && (
        <div className="modal-overlay" style={{ zIndex: 10000, padding: '16px' }}>
          <div
            className="modal-content cyber-corner-box"
            style={{
              maxWidth: '860px',
              width: '100%',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(180deg, rgba(8, 15, 33, 0.98), rgba(4, 8, 20, 0.99))',
              border: '1px solid var(--cyber-pink)',
              boxShadow: '0 0 40px rgba(255, 0, 85, 0.3), inset 0 0 20px rgba(255, 0, 85, 0.08)',
              padding: 0,
              overflow: 'hidden',
              borderRadius: 8,
            }}
          >
            {/* Modal Top Bar HUD */}
            <div
              style={{
                padding: '14px 20px',
                background: 'linear-gradient(90deg, rgba(255, 0, 85, 0.2), rgba(0, 240, 255, 0.15))',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    background: 'rgba(255, 0, 85, 0.25)',
                    color: 'var(--cyber-pink)',
                    padding: '8px',
                    borderRadius: 4,
                    border: '1px solid var(--cyber-pink)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Camera size={20} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="cyber-mono"
                      style={{
                        background: 'rgba(0, 240, 255, 0.2)',
                        color: 'var(--cyber-cyan)',
                        padding: '1px 6px',
                        borderRadius: 3,
                        fontSize: '9px',
                        fontWeight: '800',
                      }}
                    >
                      BIO-SCAN v2.4
                    </span>
                    <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      ASSIGNED: <b style={{ color: 'var(--cyber-cyan)' }}>{caseIdPreview}</b>
                    </span>
                  </div>
                  <h3 className="cyber-mono" style={{ margin: '3px 0 0 0', fontSize: '15px', fontWeight: '900', color: '#ffffff', letterSpacing: '0.5px' }}>
                    ENROLL MISSING PERSON DOSSIER
                  </h3>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    playCyberBeep(800, 'sine', 0.04);
                    setShowEnrollModal(false);
                  }}
                  style={{
                    background: 'rgba(255, 0, 85, 0.15)',
                    border: '1px solid var(--cyber-pink)',
                    borderRadius: 4,
                    width: 30,
                    height: 30,
                    cursor: 'pointer',
                    color: '#ffffff',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s',
                  }}
                  title="Close Modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Quick Presets Helper Bar (For instantaneous demo / testing) */}
            <div
              style={{
                padding: '8px 20px',
                background: 'rgba(3, 7, 18, 0.7)',
                borderBottom: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={13} color="var(--cyber-amber)" />
                <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700' }}>
                  QUICK-LOAD DEMO DOSSIERS:
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {PRESET_SAMPLES.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className="cyber-mono"
                    style={{
                      background: 'rgba(0, 240, 255, 0.08)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--cyber-cyan)',
                      fontSize: '10px',
                      padding: '3px 8px',
                      borderRadius: 3,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      transition: 'all 0.15s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'var(--cyber-cyan)';
                      e.currentTarget.style.background = 'rgba(0, 240, 255, 0.2)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                      e.currentTarget.style.background = 'rgba(0, 240, 255, 0.08)';
                    }}
                  >
                    + {preset.name.split(' ')[0]} ({preset.age}y)
                  </button>
                ))}
              </div>
            </div>

            {/* Main Form Scrollable Container (Split 2-Column Command Grid) */}
            <form
              onSubmit={handleEnrollSubmit}
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '300px 1fr',
                  gap: 20,
                }}
              >
                {/* -------------------------------------------------- */}
                {/* LEFT COLUMN: BIO-OPTIC SCANNER & PHOTO HUD        */}
                {/* -------------------------------------------------- */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Crosshair size={13} /> BIO-OPTIC PORTRAIT SCANNER
                  </div>

                  {/* Dropzone Container */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      position: 'relative',
                      height: '280px',
                      background: isDragging
                        ? 'rgba(0, 240, 255, 0.15)'
                        : 'rgba(3, 7, 18, 0.85)',
                      border: isDragging
                        ? '2px solid var(--cyber-cyan)'
                        : previewUrl
                        ? '1px solid var(--cyber-green)'
                        : '2px dashed var(--border-color)',
                      borderRadius: 6,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease',
                      boxShadow: previewUrl ? '0 0 20px rgba(0, 255, 102, 0.15)' : 'none',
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
                      /* Live Scanner Frame Preview */
                      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                        <img
                          src={previewUrl}
                          alt="Face Preview"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />

                        {/* Animated Laser Scanning Line */}
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            height: '3px',
                            background: 'linear-gradient(90deg, transparent, var(--cyber-cyan), var(--cyber-pink), transparent)',
                            boxShadow: '0 0 10px var(--cyber-cyan), 0 0 20px var(--cyber-pink)',
                            animation: 'scanVertical 2.2s infinite ease-in-out',
                            pointerEvents: 'none',
                          }}
                        />

                        {/* Facial Bounding Box Overlay */}
                        <div
                          style={{
                            position: 'absolute',
                            inset: '18% 18%',
                            border: '1.5px solid var(--cyber-green)',
                            borderRadius: 4,
                            boxShadow: '0 0 12px rgba(0, 255, 102, 0.4)',
                            pointerEvents: 'none',
                          }}
                        >
                          <div
                            className="cyber-mono"
                            style={{
                              position: 'absolute',
                              top: -18,
                              left: 0,
                              background: 'var(--cyber-green)',
                              color: '#030712',
                              fontSize: '8px',
                              fontWeight: '900',
                              padding: '1px 5px',
                              borderRadius: 2,
                            }}
                          >
                            LOCK: 99.4%
                          </div>
                        </div>

                        {/* Bottom Overlay Pill */}
                        <div
                          className="cyber-mono"
                          style={{
                            position: 'absolute',
                            bottom: 8,
                            left: 8,
                            right: 8,
                            background: 'rgba(3, 7, 18, 0.9)',
                            border: '1px solid var(--cyber-green)',
                            padding: '4px 8px',
                            borderRadius: 4,
                            fontSize: '9px',
                            color: 'var(--cyber-green)',
                            textAlign: 'center',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <CheckCircle2 size={12} color="var(--cyber-green)" />
                          FACIAL GEOMETRY READY FOR EMBEDDING
                        </div>
                      </div>
                    ) : (
                      /* Empty State */
                      <div style={{ textAlign: 'center', padding: '20px' }}>
                        <div
                          style={{
                            width: 50,
                            height: 50,
                            borderRadius: '50%',
                            background: 'rgba(0, 240, 255, 0.1)',
                            border: '1px solid var(--cyber-cyan)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto 12px',
                            color: 'var(--cyber-cyan)',
                          }}
                        >
                          <Upload size={22} />
                        </div>
                        <div className="cyber-mono" style={{ fontSize: '12px', fontWeight: '800', color: '#ffffff' }}>
                          CLICK OR DRAG PHOTO
                        </div>
                        <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: 4 }}>
                          PNG, JPG, WEBP (HIGH RESOLUTION)
                        </div>
                        <div
                          className="cyber-mono"
                          style={{
                            marginTop: 14,
                            fontSize: '9px',
                            color: 'var(--cyber-pink)',
                            background: 'rgba(255, 0, 85, 0.1)',
                            padding: '3px 8px',
                            borderRadius: 4,
                            border: '1px solid rgba(255, 0, 85, 0.3)',
                          }}
                        >
                          MOBILENET-V2 128-D TENSOR
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Image Diagnostics & Change Controls */}
                  {imageMeta && (
                    <div
                      style={{
                        background: 'rgba(3, 7, 18, 0.7)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 4,
                        padding: '8px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                        <div className="cyber-mono" style={{ fontSize: '10px', color: '#ffffff', fontWeight: '700' }}>
                          {imageMeta.name}
                        </div>
                        <div className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
                          {imageMeta.size} • {imageMeta.type.split('/')[1]?.toUpperCase()}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                          setPreviewUrl('');
                          setImageMeta(null);
                          playCyberBeep(700, 'sine', 0.04);
                        }}
                        style={{
                          background: 'rgba(255, 0, 85, 0.15)',
                          border: '1px solid rgba(255, 0, 85, 0.4)',
                          color: 'var(--cyber-pink)',
                          borderRadius: 3,
                          padding: '4px 6px',
                          cursor: 'pointer',
                          fontSize: '10px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                        title="Remove photo"
                      >
                        <Trash2 size={11} /> CLEAR
                      </button>
                    </div>
                  )}

                  {/* AI Sensor Telemetry Specs */}
                  <div
                    style={{
                      background: 'rgba(8, 15, 33, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 4,
                      padding: '10px 12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)' }}>EXTRACTOR:</span>
                      <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--cyber-cyan)', fontWeight: '700' }}>MobileNetV2 (128-d)</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)' }}>PROJECTION:</span>
                      <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--cyber-green)', fontWeight: '700' }}>L2 Unit Normalized</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)' }}>RADAR INTEGRATION:</span>
                      <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--cyber-pink)', fontWeight: '700' }}>10 City Nodes Armed</span>
                    </div>
                  </div>
                </div>

                {/* -------------------------------------------------- */}
                {/* RIGHT COLUMN: TACTICAL METADATA & FIELDSETS        */}
                {/* -------------------------------------------------- */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {/* Fieldset 1: Identity & Demographics */}
                  <div
                    style={{
                      background: 'rgba(8, 15, 33, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Users size={13} /> 01 // SUBJECT IDENTIFICATION
                    </div>

                    {/* Name Input */}
                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        FULL LEGAL NAME *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Aarav Sharma"
                        value={enrollForm.name}
                        onChange={(e) => setEnrollForm({ ...enrollForm, name: e.target.value })}
                        className="custom-input"
                        style={{
                          width: '100%',
                          fontSize: '12px',
                          fontWeight: '600',
                          padding: '8px 12px',
                          background: 'rgba(3, 7, 18, 0.8)',
                          border: '1px solid var(--border-color)',
                        }}
                      />
                    </div>

                    {/* Age and Gender Grid */}
                    <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 12 }}>
                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          AGE (YEARS)
                        </label>
                        <input
                          type="number"
                          placeholder="20"
                          value={enrollForm.age}
                          onChange={(e) => setEnrollForm({ ...enrollForm, age: e.target.value })}
                          className="custom-input"
                          style={{
                            width: '100%',
                            fontSize: '12px',
                            fontWeight: '600',
                            padding: '8px 12px',
                            background: 'rgba(3, 7, 18, 0.8)',
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      </div>

                      {/* Interactive Gender Pill Buttons */}
                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          GENDER CLASSIFICATION
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {['Male', 'Female', 'Other'].map((g) => {
                            const isSelected = enrollForm.gender === g;
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => {
                                  playCyberBeep(950, 'sine', 0.03);
                                  setEnrollForm({ ...enrollForm, gender: g });
                                }}
                                className="cyber-mono"
                                style={{
                                  flex: 1,
                                  padding: '7px 0',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  borderRadius: 4,
                                  border: isSelected ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
                                  background: isSelected ? 'rgba(0, 240, 255, 0.2)' : 'rgba(3, 7, 18, 0.7)',
                                  color: isSelected ? 'var(--cyber-cyan)' : 'var(--text-muted)',
                                  transition: 'all 0.15s',
                                }}
                              >
                                {g.toUpperCase()}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Threat / Urgency Level Selector */}
                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        INCIDENT URGENCY CLASSIFICATION
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                        {[
                          { id: 'Critical', label: 'CRITICAL (RED ALERT)', color: 'var(--cyber-pink)', bg: 'rgba(255, 0, 85, 0.15)', border: 'var(--cyber-pink)' },
                          { id: 'Elevated', label: 'ELEVATED (RADAR)', color: 'var(--cyber-amber)', bg: 'rgba(255, 183, 0, 0.15)', border: 'var(--cyber-amber)' },
                          { id: 'Standard', label: 'STANDARD (MONITOR)', color: 'var(--cyber-cyan)', bg: 'rgba(0, 240, 255, 0.15)', border: 'var(--cyber-cyan)' },
                        ].map((u) => {
                          const active = enrollForm.urgency === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                playCyberBeep(1000, 'sine', 0.04);
                                setEnrollForm({ ...enrollForm, urgency: u.id });
                              }}
                              className="cyber-mono"
                              style={{
                                padding: '6px 8px',
                                fontSize: '10px',
                                fontWeight: '800',
                                borderRadius: 4,
                                cursor: 'pointer',
                                border: active ? `1px solid ${u.border}` : '1px solid var(--border-subtle)',
                                background: active ? u.bg : 'rgba(3, 7, 18, 0.6)',
                                color: active ? u.color : 'var(--text-muted)',
                                boxShadow: active ? `0 0 10px ${u.bg}` : 'none',
                                transition: 'all 0.15s',
                              }}
                            >
                              {u.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Fieldset 2: Spatial & Temporal Vector */}
                  <div
                    style={{
                      background: 'rgba(8, 15, 33, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={13} /> 02 // SPATIAL & TEMPORAL LAST-SEEN VECTOR
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          LAST KNOWN CCTV NODE / SECTOR
                        </label>
                        <select
                          value={enrollForm.lastKnownLocation}
                          onChange={(e) => setEnrollForm({ ...enrollForm, lastKnownLocation: e.target.value })}
                          className="custom-select"
                          style={{
                            width: '100%',
                            fontSize: '11px',
                            background: 'rgba(3, 7, 18, 0.8)',
                            border: '1px solid var(--border-color)',
                          }}
                        >
                          <option value="C-01 SG Highway">🟢 C-01 SG Highway (Sarkhej-Gandhinagar)</option>
                          <option value="C-02 Prahladnagar">🟢 C-02 Prahladnagar (Corporate Rd)</option>
                          <option value="C-06 Vastrapur">🟢 C-06 Vastrapur Lake Junction</option>
                          <option value="C-12 Vastrapur Lake">🟢 C-12 Vastrapur Sector 2</option>
                          <option value="C-18 Prahladnagar Garden">🟢 C-18 Prahladnagar Garden</option>
                          <option value="C-27 Ellisbridge">🟢 C-27 Ellisbridge / Riverfront</option>
                          <option value="C-33 Kalupur Station">🟢 C-33 Kalupur Railway Station</option>
                        </select>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                            LAST SEEN TIME
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              playCyberBeep(900, 'sine', 0.03);
                              setEnrollForm({
                                ...enrollForm,
                                lastSeenDate: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', Today'
                              });
                            }}
                            className="cyber-mono"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: 'var(--cyber-cyan)',
                              fontSize: '9px',
                              cursor: 'pointer',
                              textDecoration: 'underline',
                            }}
                          >
                            [NOW]
                          </button>
                        </div>
                        <input
                          type="text"
                          placeholder="e.g. 04:30 PM, Today"
                          value={enrollForm.lastSeenDate}
                          onChange={(e) => setEnrollForm({ ...enrollForm, lastSeenDate: e.target.value })}
                          className="custom-input"
                          style={{
                            width: '100%',
                            fontSize: '11px',
                            padding: '8px 12px',
                            background: 'rgba(3, 7, 18, 0.8)',
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Fieldset 3: Emergency Dispatch & Descriptive Notes */}
                  <div
                    style={{
                      background: 'rgba(8, 15, 33, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FileText size={13} /> 03 // DISPATCH CONTACT & VISUAL IDENTIFIERS
                    </div>

                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        EMERGENCY CONTACT # & RELATIONSHIP
                      </label>
                      <input
                        type="text"
                        placeholder="+91 98250 12345 (Parent / Police IO)"
                        value={enrollForm.contactNumber}
                        onChange={(e) => setEnrollForm({ ...enrollForm, contactNumber: e.target.value })}
                        className="custom-input"
                        style={{
                          width: '100%',
                          fontSize: '11px',
                          padding: '8px 12px',
                          background: 'rgba(3, 7, 18, 0.8)',
                          border: '1px solid var(--border-color)',
                        }}
                      />
                    </div>

                    {/* Clothing & Visual Notes */}
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                          CLOTHING DESCRIPTION & PHYSICAL MARKS
                        </label>
                        <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)' }}>
                          CLICK TAGS TO APPEND:
                        </span>
                      </div>

                      {/* Clickable Quick Tags */}
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                        {QUICK_TAGS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleAddTag(tag)}
                            className="cyber-mono"
                            style={{
                              background: 'rgba(0, 240, 255, 0.08)',
                              border: '1px solid rgba(0, 240, 255, 0.25)',
                              color: 'var(--cyber-cyan)',
                              padding: '2px 7px',
                              borderRadius: 3,
                              fontSize: '9px',
                              cursor: 'pointer',
                              transition: 'all 0.15s',
                            }}
                          >
                            + {tag}
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={2}
                        placeholder="e.g. Wearing navy blue hoodie, black glasses, school backpack..."
                        value={enrollForm.caseNotes}
                        onChange={(e) => setEnrollForm({ ...enrollForm, caseNotes: e.target.value })}
                        className="custom-input"
                        style={{
                          width: '100%',
                          fontSize: '11px',
                          resize: 'vertical',
                          padding: '8px 10px',
                          background: 'rgba(3, 7, 18, 0.8)',
                          border: '1px solid var(--border-color)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Mission CTA Footer */}
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--cyber-green)', boxShadow: '0 0 8px var(--cyber-green)' }} />
                  <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    RADAR STANDBY • <b style={{ color: 'var(--cyber-green)' }}>10 CCTV NODES ARMED</b>
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => setShowEnrollModal(false)}
                    className="btn-secondary"
                    style={{ fontSize: '11px', padding: '8px 16px' }}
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
                      padding: '8px 20px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: '0 0 20px rgba(255, 0, 85, 0.3)',
                    }}
                  >
                    {enrolling ? (
                      <>
                        <Loader2 size={15} className="spin" color="var(--cyber-pink)" />
                        EXTRACTING 128-D TENSOR VECTOR...
                      </>
                    ) : (
                      <>
                        <Zap size={15} color="var(--cyber-pink)" />
                        REGISTER TARGET & ARM RADAR
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MULTI-CCTV SCANNING MODAL */}
      {showScanModal && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div
            className="modal-content cyber-corner-box"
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
            className="modal-content cyber-corner-box"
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

      {/* ============================================================ */}
      {/* EDIT MISSING PERSON DOSSIER & PHOTO MODAL                    */}
      {/* ============================================================ */}
      {showEditModal && editingPerson && (
        <div className="modal-overlay" style={{ zIndex: 10000, padding: '16px' }}>
          <div
            className="modal-content cyber-corner-box"
            style={{
              maxWidth: '860px',
              width: '100%',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              background: 'linear-gradient(180deg, rgba(8, 15, 33, 0.98), rgba(4, 8, 20, 0.99))',
              border: '1px solid var(--cyber-cyan)',
              boxShadow: '0 0 40px rgba(0, 240, 255, 0.3), inset 0 0 20px rgba(0, 240, 255, 0.08)',
              padding: 0,
              overflow: 'hidden',
              borderRadius: 8,
            }}
          >
            {/* Modal Top Bar HUD */}
            <div
              style={{
                padding: '14px 20px',
                background: 'linear-gradient(90deg, rgba(0, 240, 255, 0.2), rgba(255, 183, 0, 0.15))',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    background: 'rgba(0, 240, 255, 0.25)',
                    color: 'var(--cyber-cyan)',
                    padding: '8px',
                    borderRadius: 4,
                    border: '1px solid var(--cyber-cyan)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Edit3 size={20} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="cyber-mono"
                      style={{
                        background: 'rgba(0, 240, 255, 0.2)',
                        color: 'var(--cyber-cyan)',
                        padding: '1px 6px',
                        borderRadius: 3,
                        fontSize: '9px',
                        fontWeight: '800',
                      }}
                    >
                      DOSSIER MODIFIER
                    </span>
                    <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      CASE: <b style={{ color: 'var(--cyber-cyan)' }}>{editingPerson.caseId}</b>
                    </span>
                  </div>
                  <h3 className="cyber-mono" style={{ margin: '3px 0 0 0', fontSize: '15px', fontWeight: '900', color: '#ffffff', letterSpacing: '0.5px' }}>
                    EDIT MISSING PERSON DETAILS & BIOMETRIC PHOTO
                  </h3>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => {
                    playCyberBeep(800, 'sine', 0.04);
                    setShowEditModal(false);
                  }}
                  style={{
                    background: 'rgba(0, 240, 255, 0.15)',
                    border: '1px solid var(--cyber-cyan)',
                    borderRadius: 4,
                    width: 30,
                    height: 30,
                    cursor: 'pointer',
                    color: '#ffffff',
                    fontWeight: '800',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s',
                  }}
                  title="Close Modal"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Main Form Scrollable Container */}
            <form
              onSubmit={handleEditSubmit}
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '300px 1fr',
                  gap: 20,
                }}
              >
                {/* LEFT COLUMN: BIO-OPTIC SCANNER & PHOTO CHANGER */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Crosshair size={13} /> PORTRAIT PHOTO UPDATE
                  </div>

                  {/* Dropzone Container */}
                  <div
                    onDragOver={handleEditDragOver}
                    onDragLeave={handleEditDragLeave}
                    onDrop={handleEditDrop}
                    onClick={() => editFileInputRef.current?.click()}
                    style={{
                      position: 'relative',
                      height: '280px',
                      background: editDragging
                        ? 'rgba(0, 240, 255, 0.15)'
                        : 'rgba(3, 7, 18, 0.85)',
                      border: editDragging
                        ? '2px solid var(--cyber-cyan)'
                        : editSelectedFile
                        ? '1px solid var(--cyber-green)'
                        : '1px solid var(--border-color)',
                      borderRadius: 6,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'all 0.2s ease',
                      boxShadow: editSelectedFile ? '0 0 20px rgba(0, 255, 102, 0.15)' : 'none',
                    }}
                  >
                    <input
                      type="file"
                      ref={editFileInputRef}
                      onChange={handleEditFileChange}
                      accept="image/*"
                      style={{ display: 'none' }}
                    />

                    {editPreviewUrl ? (
                      <div style={{ width: '100%', height: '100%', position: 'relative' }}>
                        <img
                          src={editPreviewUrl}
                          alt="Face Preview"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            e.target.src = 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&q=80';
                          }}
                        />

                        {/* Scanner overlay */}
                        <div
                          style={{
                            position: 'absolute',
                            left: 0,
                            right: 0,
                            height: '3px',
                            background: 'linear-gradient(90deg, transparent, var(--cyber-cyan), var(--cyber-pink), transparent)',
                            boxShadow: '0 0 10px var(--cyber-cyan)',
                            animation: 'scanVertical 2.2s infinite ease-in-out',
                            pointerEvents: 'none',
                          }}
                        />

                        {/* Bottom Overlay Pill */}
                        <div
                          className="cyber-mono"
                          style={{
                            position: 'absolute',
                            bottom: 8,
                            left: 8,
                            right: 8,
                            background: 'rgba(3, 7, 18, 0.9)',
                            border: editSelectedFile ? '1px solid var(--cyber-green)' : '1px solid var(--cyber-cyan)',
                            padding: '4px 8px',
                            borderRadius: 4,
                            fontSize: '9px',
                            color: editSelectedFile ? 'var(--cyber-green)' : 'var(--cyber-cyan)',
                            textAlign: 'center',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          <CheckCircle2 size={12} color={editSelectedFile ? 'var(--cyber-green)' : 'var(--cyber-cyan)'} />
                          {editSelectedFile ? 'NEW PHOTO READY FOR ENCODING' : 'CLICK OR DROP TO REPLACE PHOTO'}
                        </div>
                      </div>
                    ) : (
                      <div style={{ textAlign: 'center', padding: '20px' }}>
                        <Upload size={24} color="var(--cyber-cyan)" style={{ margin: '0 auto 8px' }} />
                        <div className="cyber-mono" style={{ fontSize: '11px', color: '#fff' }}>CLICK TO UPLOAD PHOTO</div>
                      </div>
                    )}
                  </div>

                  {/* Photo details & Revert Action */}
                  {editSelectedFile && (
                    <div
                      style={{
                        background: 'rgba(3, 7, 18, 0.7)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 4,
                        padding: '8px 12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                        <div className="cyber-mono" style={{ fontSize: '10px', color: '#ffffff', fontWeight: '700' }}>
                          {editImageMeta?.name || 'new_photo.jpg'}
                        </div>
                        <div className="cyber-mono" style={{ fontSize: '9px', color: 'var(--cyber-green)' }}>
                          ● Replacement file ready
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditSelectedFile(null);
                          setEditPreviewUrl(editingPerson.photoUrl || '');
                          setEditImageMeta(null);
                          playCyberBeep(700, 'sine', 0.04);
                        }}
                        style={{
                          background: 'rgba(255, 0, 85, 0.15)',
                          border: '1px solid rgba(255, 0, 85, 0.4)',
                          color: 'var(--cyber-pink)',
                          borderRadius: 3,
                          padding: '4px 6px',
                          cursor: 'pointer',
                          fontSize: '10px',
                        }}
                        title="Revert to original photo"
                      >
                        REVERT
                      </button>
                    </div>
                  )}
                </div>

                {/* RIGHT COLUMN: FIELDS */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {/* Fieldset 1: Identity & Demographics */}
                  <div
                    style={{
                      background: 'rgba(8, 15, 33, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Users size={13} /> 01 // SUBJECT IDENTIFICATION
                    </div>

                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        FULL LEGAL NAME *
                      </label>
                      <input
                        type="text"
                        required
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="custom-input"
                        style={{
                          width: '100%',
                          fontSize: '12px',
                          fontWeight: '600',
                          padding: '8px 12px',
                          color: '#ffffff',
                          background: 'rgba(3, 7, 18, 0.95)',
                          border: '1px solid rgba(56, 189, 248, 0.5)',
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '130px 1fr', gap: 12 }}>
                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          AGE (YEARS)
                        </label>
                        <input
                          type="number"
                          value={editForm.age}
                          onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                          className="custom-input"
                          style={{
                            width: '100%',
                            fontSize: '12px',
                            fontWeight: '600',
                            padding: '8px 12px',
                            color: '#ffffff',
                            background: 'rgba(3, 7, 18, 0.95)',
                            border: '1px solid rgba(56, 189, 248, 0.5)',
                          }}
                        />
                      </div>

                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          GENDER CLASSIFICATION
                        </label>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {['Male', 'Female', 'Other'].map((g) => {
                            const isSelected = editForm.gender === g;
                            return (
                              <button
                                key={g}
                                type="button"
                                onClick={() => {
                                  playCyberBeep(950, 'sine', 0.03);
                                  setEditForm({ ...editForm, gender: g });
                                }}
                                className="cyber-mono"
                                style={{
                                  flex: 1,
                                  padding: '7px 0',
                                  fontSize: '11px',
                                  fontWeight: '700',
                                  cursor: 'pointer',
                                  borderRadius: 4,
                                  border: isSelected ? '1px solid var(--cyber-cyan)' : '1px solid var(--border-subtle)',
                                  background: isSelected ? 'rgba(0, 240, 255, 0.2)' : 'rgba(3, 7, 18, 0.7)',
                                  color: isSelected ? 'var(--cyber-cyan)' : 'var(--text-muted)',
                                }}
                              >
                                {g.toUpperCase()}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        RADAR SEARCH STATUS
                      </label>
                      <div style={{ display: 'flex', gap: 10 }}>
                        {[
                          { id: 'SEARCHING', label: 'ACTIVE SEARCH RADAR', color: 'var(--cyber-pink)' },
                          { id: 'LOCATED', label: 'LOCATED / RESOLVED', color: 'var(--cyber-green)' }
                        ].map((s) => {
                          const active = editForm.status === s.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                playCyberBeep(1000, 'sine', 0.04);
                                setEditForm({ ...editForm, status: s.id });
                              }}
                              className="cyber-mono"
                              style={{
                                flex: 1,
                                padding: '8px 12px',
                                fontSize: '10px',
                                fontWeight: '800',
                                borderRadius: 4,
                                cursor: 'pointer',
                                border: active ? `1px solid ${s.color}` : '1px solid var(--border-subtle)',
                                background: active ? 'rgba(3, 7, 18, 0.9)' : 'rgba(3, 7, 18, 0.5)',
                                color: active ? s.color : 'var(--text-muted)',
                              }}
                            >
                              {s.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Fieldset 2: Location & Contact */}
                  <div
                    style={{
                      background: 'rgba(8, 15, 33, 0.7)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 6,
                      padding: '14px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                    }}
                  >
                    <div className="cyber-mono" style={{ fontSize: '11px', fontWeight: '800', color: 'var(--cyber-cyan)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MapPin size={13} /> 02 // LOCATION & CONTACT
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 12 }}>
                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          LAST KNOWN CCTV NODE / SECTOR
                        </label>
                        <select
                          value={editForm.lastKnownLocation}
                          onChange={(e) => setEditForm({ ...editForm, lastKnownLocation: e.target.value })}
                          className="custom-select"
                          style={{
                            width: '100%',
                            fontSize: '11px',
                            color: '#ffffff',
                            background: 'rgba(3, 7, 18, 0.95)',
                            border: '1px solid rgba(56, 189, 248, 0.5)',
                          }}
                        >
                          <option value="C-01 SG Highway">🟢 C-01 SG Highway (Sarkhej-Gandhinagar)</option>
                          <option value="C-02 Prahladnagar">🟢 C-02 Prahladnagar (Corporate Rd)</option>
                          <option value="C-06 Vastrapur">🟢 C-06 Vastrapur Lake Junction</option>
                          <option value="C-12 Vastrapur Lake">🟢 C-12 Vastrapur Sector 2</option>
                          <option value="C-18 Prahladnagar Garden">🟢 C-18 Prahladnagar Garden</option>
                          <option value="C-27 Ellisbridge">🟢 C-27 Ellisbridge / Riverfront</option>
                          <option value="C-33 Kalupur Station">🟢 C-33 Kalupur Railway Station</option>
                        </select>
                      </div>

                      <div>
                        <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                          LAST SEEN TIME
                        </label>
                        <input
                          type="text"
                          value={editForm.lastSeenDate}
                          onChange={(e) => setEditForm({ ...editForm, lastSeenDate: e.target.value })}
                          className="custom-input"
                          style={{
                            width: '100%',
                            fontSize: '11px',
                            padding: '8px 12px',
                            color: '#ffffff',
                            background: 'rgba(3, 7, 18, 0.95)',
                            border: '1px solid rgba(56, 189, 248, 0.5)',
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        EMERGENCY CONTACT #
                      </label>
                      <input
                        type="text"
                        value={editForm.contactNumber}
                        onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })}
                        className="custom-input"
                        style={{
                          width: '100%',
                          fontSize: '11px',
                          padding: '8px 12px',
                          color: '#ffffff',
                          background: 'rgba(3, 7, 18, 0.95)',
                          border: '1px solid rgba(56, 189, 248, 0.5)',
                        }}
                      />
                    </div>

                    <div>
                      <label className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>
                        CASE NOTES & CLOTHING DESCRIPTION
                      </label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                        {QUICK_TAGS.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleAddEditTag(tag)}
                            className="cyber-mono"
                            style={{
                              background: 'rgba(0, 240, 255, 0.08)',
                              border: '1px solid rgba(0, 240, 255, 0.25)',
                              color: 'var(--cyber-cyan)',
                              padding: '2px 7px',
                              borderRadius: 3,
                              fontSize: '9px',
                              cursor: 'pointer',
                            }}
                          >
                            + {tag}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={editForm.caseNotes}
                        onChange={(e) => setEditForm({ ...editForm, caseNotes: e.target.value })}
                        className="custom-input"
                        style={{
                          width: '100%',
                          fontSize: '11px',
                          resize: 'vertical',
                          padding: '8px 10px',
                          color: '#ffffff',
                          background: 'rgba(3, 7, 18, 0.95)',
                          border: '1px solid rgba(56, 189, 248, 0.5)',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Footer Buttons */}
              <div
                style={{
                  marginTop: 10,
                  paddingTop: 14,
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="btn-secondary"
                  style={{ fontSize: '11px', padding: '8px 16px', cursor: 'pointer' }}
                >
                  CANCEL
                </button>

                <button
                  type="submit"
                  disabled={isEditing}
                  className="btn-primary"
                  style={{
                    background: 'linear-gradient(135deg, rgba(0, 240, 255, 0.4), rgba(0, 255, 102, 0.4))',
                    borderColor: 'var(--cyber-cyan)',
                    color: '#ffffff',
                    fontSize: '11px',
                    fontWeight: '800',
                    padding: '8px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    boxShadow: '0 0 20px rgba(0, 240, 255, 0.3)',
                    cursor: 'pointer',
                  }}
                >
                  {isEditing ? (
                    <>
                      <Loader2 size={15} className="spin" color="var(--cyber-cyan)" />
                      UPDATING CASE DOSSIER...
                    </>
                  ) : (
                    <>
                      <Save size={15} color="var(--cyber-cyan)" />
                      SAVE DOSSIER CHANGES
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* DELETE CONFIRMATION DIALOG MODAL                             */}
      {/* ============================================================ */}
      {showDeleteModal && deletingPerson && (
        <div className="modal-overlay" style={{ zIndex: 12000, padding: '16px' }}>
          <div
            className="modal-content cyber-corner-box"
            style={{
              maxWidth: '480px',
              width: '100%',
              background: 'rgba(8, 15, 33, 0.98)',
              border: '2px solid var(--cyber-pink)',
              boxShadow: '0 0 35px rgba(255, 0, 85, 0.4), inset 0 0 15px rgba(255, 0, 85, 0.1)',
              padding: '24px',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  background: 'rgba(255, 0, 85, 0.2)',
                  color: 'var(--cyber-pink)',
                  padding: '10px',
                  borderRadius: '50%',
                  border: '1px solid var(--cyber-pink)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Trash2 size={24} />
              </div>
              <div>
                <h3 className="cyber-mono" style={{ margin: 0, fontSize: '15px', fontWeight: '900', color: 'var(--cyber-pink)' }}>
                  TERMINATE TARGET DOSSIER?
                </h3>
                <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  IRREVERSIBLE REGISTRY DELETION
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(3, 7, 18, 0.8)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 6,
                padding: '12px 16px',
                marginBottom: 16,
              }}
            >
              <div className="cyber-mono" style={{ fontSize: '13px', fontWeight: '800', color: '#ffffff', marginBottom: 4 }}>
                {deletingPerson.name}
              </div>
              <div className="cyber-mono" style={{ fontSize: '11px', color: 'var(--cyber-cyan)' }}>
                CASE: {deletingPerson.caseId} • AGE {deletingPerson.age || 20}
              </div>
              <div className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: 4 }}>
                LOCATION: {deletingPerson.lastKnownLocation || 'C-01 SG Highway'}
              </div>
            </div>

            <p className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: 20 }}>
              This will permanently delete this missing person case from the database and remove any uploaded biometric portrait photos from server storage.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
                className="btn-secondary"
                style={{ fontSize: '11px', padding: '8px 16px', cursor: 'pointer' }}
              >
                CANCEL / ABORT
              </button>

              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="btn-primary"
                style={{
                  background: 'rgba(255, 0, 85, 0.3)',
                  borderColor: 'var(--cyber-pink)',
                  color: '#ffffff',
                  fontSize: '11px',
                  fontWeight: '800',
                  padding: '8px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow: '0 0 15px rgba(255, 0, 85, 0.35)',
                  cursor: 'pointer',
                }}
              >
                {isDeleting ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    DELETING DOSSIER...
                  </>
                ) : (
                  <>
                    <Trash2 size={14} color="var(--cyber-pink)" />
                    CONFIRM TERMINATION
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
