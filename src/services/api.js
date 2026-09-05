// CityTrack AI API Service — connects React frontend to Node.js backend

const API_BASE = '/api';

// Token and User session management
export function getStoredToken() {
  try {
    return localStorage.getItem('citytrack_token');
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('citytrack_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  try {
    if (token) localStorage.setItem('citytrack_token', token);
    if (user) localStorage.setItem('citytrack_user', JSON.stringify(user));
  } catch (err) {
    console.error('Failed to save auth session:', err);
  }
}

export function clearAuthSession() {
  try {
    localStorage.removeItem('citytrack_token');
    localStorage.removeItem('citytrack_user');
  } catch (err) {
    console.error('Failed to clear auth session:', err);
  }
}

function getAuthHeaders() {
  const token = getStoredToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// ----------------------------------------------------
// Authentication Methods
// ----------------------------------------------------
export async function loginUser(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Login failed');
  }

  setAuthSession(data.token, data.user);
  return data.user;
}

export async function signupUser(name, email, password, role = 'Traffic Operator') {
  const res = await fetch(`${API_BASE}/auth/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password, role }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Sign up failed');
  }

  setAuthSession(data.token, data.user);
  return data.user;
}

export async function fetchCurrentUser() {
  const token = getStoredToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      clearAuthSession();
      return null;
    }
    const data = await res.json();
    return data.user;
  } catch {
    return getStoredUser();
  }
}

export function logoutUser() {
  clearAuthSession();
}

// ----------------------------------------------------
// VIP Movement Endpoints (Admin Portal)
// ----------------------------------------------------
export async function fetchVIPMovements(status = 'ALL') {
  try {
    const res = await fetch(`${API_BASE}/vip-movements?status=${status}`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Error fetching VIP movements:', err);
    return [];
  }
}

export async function fetchActiveVIPMovements() {
  try {
    const res = await fetch(`${API_BASE}/vip-movements/active`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Error fetching active VIP movements:', err);
    return [];
  }
}

export async function fetchVIPStats() {
  try {
    const res = await fetch(`${API_BASE}/vip-movements/stats`, { headers: getAuthHeaders() });
    if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
    const data = await res.json();
    return data.data;
  } catch (err) {
    console.warn('Error fetching VIP stats:', err);
    return null;
  }
}

export async function createVIPMovement(movementData) {
  const res = await fetch(`${API_BASE}/vip-movements`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(movementData),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to create VIP movement');
  }
  return data.data;
}

export async function updateVIPMovement(id, updateData) {
  const res = await fetch(`${API_BASE}/vip-movements/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(updateData),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to update VIP movement');
  }
  return data.data;
}

export async function deleteVIPMovement(id) {
  const res = await fetch(`${API_BASE}/vip-movements/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to delete VIP movement');
  }
  return true;
}

// ----------------------------------------------------
// Ambulance Smart Route Calculation Endpoint
// ----------------------------------------------------
export async function calculateAmbulanceRoute(start, destination) {
  const res = await fetch(`${API_BASE}/ambulance/route`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify({ start, destination }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'Failed to calculate ambulance route');
  }
  return data;
}

// ----------------------------------------------------
// Application Data Endpoints
// ----------------------------------------------------
export async function fetchKPIs() {
  try {
    const res = await fetch(`${API_BASE}/kpis`, { headers: getAuthHeaders() });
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
    const res = await fetch(`${API_BASE}/alerts?severity=${severity}`, { headers: getAuthHeaders() });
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
    const res = await fetch(`${API_BASE}/cameras`, { headers: getAuthHeaders() });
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
    const res = await fetch(`${API_BASE}/tracking?query=${encodeURIComponent(query)}`, { headers: getAuthHeaders() });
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
    const res = await fetch(`${API_BASE}/analytics`, { headers: getAuthHeaders() });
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
