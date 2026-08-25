// CityTrack AI API Service — connects React frontend to Node.js backend

const API_BASE = '/api';

export async function fetchKPIs() {
  try {
    const res = await fetch(`${API_BASE}/kpis`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Using local fallback for KPIs:', err);
    return null;
  }
}

export async function fetchAlerts(severity = 'ALL') {
  try {
    const res = await fetch(`${API_BASE}/alerts?severity=${severity}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Using local fallback for alerts:', err);
    return null;
  }
}

export async function fetchCameras() {
  try {
    const res = await fetch(`${API_BASE}/cameras`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Using local fallback for cameras:', err);
    return null;
  }
}

export async function fetchTracking(query = 'GJ01AB1234') {
  try {
    const res = await fetch(`${API_BASE}/tracking?query=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Using local fallback for tracking:', err);
    return null;
  }
}

export async function fetchAnalytics() {
  try {
    const res = await fetch(`${API_BASE}/analytics`);
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Using local fallback for analytics:', err);
    return null;
  }
}

export async function processFrame(imageFile, cameraId = 'C-01') {
  const formData = new FormData();
  formData.append('image', imageFile);
  formData.append('camera_id', cameraId);

  const res = await fetch(`${API_BASE}/process-frame`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Detection failed');
  }

  return res.json();
}
