import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';

import { connectDB, isDbConnected } from './db.js';
import { User } from './models/User.js';
import { KPI } from './models/KPI.js';
import { Alert } from './models/Alert.js';
import { Camera } from './models/Camera.js';
import { VehicleProfile } from './models/VehicleProfile.js';
import { VehicleTracking } from './models/VehicleTracking.js';
import { Analytics } from './models/Analytics.js';
import { VIPMovement } from './models/VIPMovement.js';
import { MissingPerson } from './models/MissingPerson.js';
import { hashPassword, verifyPassword, generateToken, verifyToken } from './auth.js';
import { calculateAmbulanceRouting, getNearestHospitals, CITY_EMERGENCY_HOSPITALS, GUJARAT_EMERGENCY_HOSPITALS, findRoadGraphRoute } from './routing.js';
import { store } from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;
const PYTHON_AI_URL = process.env.PYTHON_AI_URL || 'http://127.0.0.1:8000';

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

function getTrackingPythonExecutable() {
  const candidates = [
    process.env.TRACKING_PYTHON,
    path.join(__dirname, '..', '.venv', 'Scripts', 'python.exe'),
    path.join(__dirname, '..', 'tracking', 'venv', 'Scripts', 'python.exe'),
    'python',
  ];

  return candidates.find((candidate) => {
    if (!candidate) return false;
    if (candidate === 'python') return true;
    return fs.existsSync(candidate);
  }) || 'python';
}

async function runTrackingBridge(cameraId, detections, imagePath, imageBase64) {
  const bridgeScript = path.join(__dirname, '..', 'tracking_module', 'bridge.py');
  if (!fs.existsSync(bridgeScript)) {
    return null;
  }

  const pythonExecutable = getTrackingPythonExecutable();
  const payload = {
    camera_id: cameraId,
    detections,
    image_path: imagePath || null,
    image_base64: imageBase64 || null,
  };

  return await new Promise((resolve, reject) => {
    const child = spawn(pythonExecutable, [bridgeScript], {
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      reject(error);
    });

    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Tracking bridge exited with code ${code}`));
        return;
      }

      try {
        const parsed = JSON.parse(stdout);
        resolve(parsed.success ? parsed : null);
      } catch (error) {
        reject(new Error(`Invalid tracking bridge response: ${stdout || stderr || error.message}`));
      }
    });

    child.stdin.write(JSON.stringify(payload));
    child.stdin.end();
  });
}

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, `frame_${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`);
  },
});
const upload = multer({ storage });

// Middlewares
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use('/uploads', express.static(uploadDir));

function deleteUploadedPhoto(photoUrl) {
  if (photoUrl && typeof photoUrl === 'string' && photoUrl.startsWith('/uploads/')) {
    const filename = path.basename(photoUrl);
    const filePath = path.join(uploadDir, filename);
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (e) {
        console.warn('Failed to delete uploaded photo file:', filePath, e.message);
      }
    }
  }
}

// ----------------------------------------------------
// Root Landing Route
// ----------------------------------------------------
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>CityTrack AI — Backend API Server</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b1120; color: #f8fafc; margin: 0; padding: 40px 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 80vh; }
        .card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; max-width: 600px; width: 100%; padding: 32px; box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.5); }
        h1 { color: #38bdf8; margin-top: 0; font-size: 24px; display: flex; align-items: center; gap: 10px; }
        p { color: #94a3b8; line-height: 1.6; }
        .btn { display: inline-block; background: linear-gradient(135deg, #2563eb, #06b6d4); color: white; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 8px; margin-top: 16px; transition: transform 0.2s, opacity 0.2s; }
        .btn:hover { opacity: 0.9; transform: translateY(-1px); }
        .links { margin-top: 24px; padding-top: 20px; border-top: 1px solid #334155; }
        .links a { color: #38bdf8; text-decoration: none; margin-right: 16px; font-size: 14px; }
        .links a:hover { text-decoration: underline; }
        .badge { background: #065f46; color: #34d399; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>CityTrack AI Server <span class="badge">Port 5000 Online</span></h1>
        <p>This is the <strong>Node.js Express Backend & Routing Engine</strong>. The interactive frontend user interface is running on <strong>Port 5173</strong>.</p>
        <a href="http://localhost:5173" class="btn">🚀 Open Frontend UI (http://localhost:5173)</a>
        <div class="links">
          <strong>Quick API Links:</strong><br><br>
          <a href="/api/health" target="_blank">/api/health</a>
          <a href="/api/vip-movements" target="_blank">/api/vip-movements</a>
          <a href="/api/kpis" target="_blank">/api/kpis</a>
          <a href="/api/cameras" target="_blank">/api/cameras</a>
        </div>
      </div>
    </body>
    </html>
  `);
});

// ----------------------------------------------------
// Authentication Endpoints
// ----------------------------------------------------
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, password, role = 'Traffic Operator' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Please provide name, email, and password.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 6 characters long.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();

    if (isDbConnected()) {
      const existing = await User.findOne({ email: cleanEmail });
      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'An account with this email address already exists.',
        });
      }

      const { hash, salt } = hashPassword(password);
      const user = await User.create({
        name: name.trim(),
        email: cleanEmail,
        passwordHash: hash,
        salt,
        role: role || 'Traffic Operator',
      });

      const token = generateToken({ id: user._id.toString(), email: user.email, role: user.role, name: user.name });

      return res.status(201).json({
        success: true,
        message: 'Account created successfully.',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } else {
      const existing = store.findUserByEmail(cleanEmail);
      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'An account with this email address already exists.',
        });
      }

      const user = store.createUser({ name, email: cleanEmail, password, role });
      const token = generateToken({ id: user.id, email: user.email, role: user.role, name: user.name });

      return res.status(201).json({
        success: true,
        message: 'Account created successfully (local store).',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }
  } catch (err) {
    console.error('Error in /api/auth/signup:', err);
    res.status(500).json({ success: false, error: err.message || 'Signup failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'Please provide both email and password.',
      });
    }

    const cleanEmail = email.toLowerCase().trim();

    if (isDbConnected()) {
      const user = await User.findOne({ email: cleanEmail });
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email address or password.',
        });
      }

      const isValid = verifyPassword(password, user.salt, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email address or password.',
        });
      }

      user.lastLogin = new Date();
      await user.save();

      const token = generateToken({ id: user._id.toString(), email: user.email, role: user.role, name: user.name });

      return res.json({
        success: true,
        message: 'Login successful.',
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } else {
      const user = store.findUserByEmail(cleanEmail);
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email address or password.',
        });
      }

      const isValid = verifyPassword(password, user.salt, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email address or password.',
        });
      }

      const token = generateToken({ id: user.id, email: user.email, role: user.role, name: user.name });

      return res.json({
        success: true,
        message: 'Login successful (local store).',
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    }
  } catch (err) {
    console.error('Error in /api/auth/login:', err);
    res.status(500).json({ success: false, error: err.message || 'Login failed' });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, error: 'Unauthorized: No token provided' });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or expired token' });
  }

  return res.json({
    success: true,
    user: {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
    },
  });
});

// ----------------------------------------------------
// VIP Movement Endpoints (Admin Portal)
// ----------------------------------------------------
app.get('/api/vip-movements/stats', async (req, res) => {
  try {
    if (isDbConnected()) {
      const now = new Date();
      const all = await VIPMovement.find();

      // Check auto-active transitions
      for (const vip of all) {
        if (vip.status === 'Scheduled' && now >= vip.startDateTime && now <= vip.endDateTime) {
          vip.status = 'Active';
          await vip.save();
        } else if (vip.status === 'Active' && now > vip.endDateTime) {
          vip.status = 'Completed';
          await vip.save();
        }
      }

      const active = all.filter((m) => m.status === 'Active');
      const scheduled = all.filter((m) => m.status === 'Scheduled');
      const completed = all.filter((m) => m.status === 'Completed');

      const roadSet = new Set();
      active.forEach((m) => (m.affectedRoads || []).forEach((r) => roadSet.add(r)));

      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: {
          total: all.length,
          activeCount: active.length,
          scheduledCount: scheduled.length,
          completedCount: completed.length,
          affectedRoadsCount: roadSet.size,
          affectedRoadsList: Array.from(roadSet),
          ambulanceWarningsCount: active.length > 0 ? 3 : 0,
        },
      });
    }
  } catch (err) {
    console.warn('MongoDB VIP stats error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getVipMovementStats(),
  });
});

app.get('/api/vip-movements/active', async (req, res) => {
  try {
    if (isDbConnected()) {
      const now = new Date();
      // Auto update status if dates match
      await VIPMovement.updateMany(
        { status: 'Scheduled', startDateTime: { $lte: now }, endDateTime: { $gte: now } },
        { status: 'Active' }
      );
      await VIPMovement.updateMany(
        { status: 'Active', endDateTime: { $lt: now } },
        { status: 'Completed' }
      );

      const activeMovements = await VIPMovement.find({ status: 'Active' }).sort({ priority: 1, startDateTime: 1 });
      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: activeMovements,
      });
    }
  } catch (err) {
    console.warn('MongoDB active VIP fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getActiveVipMovements(),
  });
});

app.get('/api/vip-movements', async (req, res) => {
  const { status } = req.query;
  try {
    if (isDbConnected()) {
      const query = {};
      if (status && status !== 'ALL') {
        query.status = new RegExp(`^${status}$`, 'i');
      }
      const movements = await VIPMovement.find(query).sort({ createdAt: -1 });
      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: movements,
      });
    }
  } catch (err) {
    console.warn('MongoDB VIP fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getVipMovements(status),
  });
});

app.get('/api/vip-movements/:id', async (req, res) => {
  const { id } = req.params;
  try {
    if (isDbConnected()) {
      let movement = null;
      if (id.startsWith('vip-')) {
        movement = await VIPMovement.findOne({ id });
      } else {
        movement = await VIPMovement.findById(id).catch(() => null);
      }

      if (movement) {
        return res.json({ success: true, source: 'mongodb-atlas', data: movement });
      }
    }
  } catch (err) {
    console.warn('MongoDB VIP by ID error, fallback to local store:', err.message);
  }

  const item = store.getVipMovementById(id);
  if (!item) {
    return res.status(404).json({ success: false, error: 'VIP Movement not found' });
  }
  res.json({ success: true, source: 'in-memory', data: item });
});

app.post('/api/vip-movements', async (req, res) => {
  try {
    const data = req.body;
    if (!data.name || !data.vipName || !data.startLocation || !data.destination) {
      return res.status(400).json({
        success: false,
        error: 'Please provide VIP Movement Name, VIP/Event Name, Start Location, and Destination.',
      });
    }

    let saved = null;
    const localMovement = store.createVipMovement(data);

    if (isDbConnected()) {
      saved = await VIPMovement.create({
        id: localMovement.id,
        name: data.name.trim(),
        vipName: data.vipName.trim(),
        startLocation: data.startLocation.trim(),
        startCoords: data.startCoords || [23.0734, 72.6266],
        destination: data.destination.trim(),
        destCoords: data.destCoords || [23.0600, 72.5900],
        affectedRoads: Array.isArray(data.affectedRoads)
          ? data.affectedRoads
          : (data.affectedRoads ? data.affectedRoads.split(',').map((s) => s.trim()) : []),
        routeCoords: data.routeCoords && data.routeCoords.length ? data.routeCoords : localMovement.routeCoords,
        corridorRadiusMeters: Number(data.corridorRadiusMeters) || 300,
        startDateTime: data.startDateTime ? new Date(data.startDateTime) : new Date(),
        endDateTime: data.endDateTime ? new Date(data.endDateTime) : new Date(Date.now() + 2 * 60 * 60 * 1000),
        status: data.status || 'Scheduled',
        priority: data.priority || 'High',
        emergencyCorridorAllowed: !!data.emergencyCorridorAllowed,
        notes: data.notes || '',
        createdBy: data.createdBy || 'Chief Administrator',
      });
    }

    res.status(201).json({
      success: true,
      message: 'VIP Movement created successfully.',
      data: saved || localMovement,
    });
  } catch (err) {
    console.error('Error in POST /api/vip-movements:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to create VIP Movement' });
  }
});

app.put('/api/vip-movements/:id', async (req, res) => {
  const { id } = req.params;
  const updateData = req.body;

  try {
    let updated = null;
    const localUpdated = store.updateVipMovement(id, updateData);

    if (isDbConnected()) {
      if (id.startsWith('vip-')) {
        updated = await VIPMovement.findOneAndUpdate({ id }, { ...updateData, updatedAt: new Date() }, { new: true });
      } else {
        updated = await VIPMovement.findByIdAndUpdate(id, { ...updateData, updatedAt: new Date() }, { new: true }).catch(() => null);
      }
    }

    if (!updated && !localUpdated) {
      return res.status(404).json({ success: false, error: 'VIP Movement not found' });
    }

    res.json({
      success: true,
      message: 'VIP Movement updated successfully.',
      data: updated || localUpdated,
    });
  } catch (err) {
    console.error('Error in PUT /api/vip-movements/:id:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to update VIP Movement' });
  }
});

app.delete('/api/vip-movements/:id', async (req, res) => {
  const { id } = req.params;
  try {
    let deleted = false;
    const localDeleted = store.deleteVipMovement(id);

    if (isDbConnected()) {
      if (id.startsWith('vip-')) {
        const resMongo = await VIPMovement.deleteOne({ id });
        deleted = resMongo.deletedCount > 0;
      } else {
        const resMongo = await VIPMovement.findByIdAndDelete(id).catch(() => null);
        deleted = !!resMongo;
      }
    }

    if (!deleted && !localDeleted) {
      return res.status(404).json({ success: false, error: 'VIP Movement not found' });
    }

    res.json({
      success: true,
      message: 'VIP Movement deleted successfully.',
    });
  } catch (err) {
    console.error('Error in DELETE /api/vip-movements/:id:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to delete VIP Movement' });
  }
});

// ----------------------------------------------------
// Ambulance Smart Route Planning Endpoint
// ----------------------------------------------------
app.post('/api/ambulance/route', async (req, res) => {
  try {
    const { start, destination } = req.body;

    if (!start || !destination) {
      return res.status(400).json({
        success: false,
        error: 'Starting location and destination are both required.',
      });
    }

    if (
      Number(start.lat) === Number(destination.lat) &&
      Number(start.lng) === Number(destination.lng)
    ) {
      return res.status(400).json({
        success: false,
        error: 'Start and destination locations cannot be identical. Please select different points.',
      });
    }

    // 1. Fetch currently ACTIVE VIP movements
    let activeVipMovements = [];
    if (isDbConnected()) {
      try {
        const now = new Date();
        activeVipMovements = await VIPMovement.find({
          status: 'Active',
        });
      } catch (err) {
        console.warn('Falling back to store for active VIP movements:', err.message);
        activeVipMovements = store.getActiveVipMovements();
      }
    } else {
      activeVipMovements = store.getActiveVipMovements();
    }

    // 2. Compute intelligent ambulance routes with VIP intersection checks
    const routingResult = await calculateAmbulanceRouting(start, destination, activeVipMovements);

    res.json(routingResult);
  } catch (err) {
    console.error('Error in /api/ambulance/route:', err);
    res.status(500).json({
      success: false,
      error: 'Unable to calculate ambulance route. Please try again.',
      details: err.message,
    });
  }
});

// ----------------------------------------------------
// Emergency Hospitals Directory & Nearest Ranker Endpoint
// ----------------------------------------------------
app.get('/api/ambulance/nearest-hospitals', (req, res) => {
  try {
    const { lat, lng } = req.query;
    if (lat && lng) {
      const hospitals = getNearestHospitals(lat, lng);
      return res.json({ success: true, hospitals });
    }
    return res.json({ success: true, hospitals: CITY_EMERGENCY_HOSPITALS });
  } catch (err) {
    console.error('Error fetching nearest hospitals:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch emergency hospitals' });
  }
});

// ----------------------------------------------------
// Health Check Endpoint
// ----------------------------------------------------
app.get('/api/health', async (req, res) => {
  let pythonHealth = { status: 'offline' };
  try {
    const resp = await fetch(`${PYTHON_AI_URL}/health`, { signal: AbortSignal.timeout(2000) });
    if (resp.ok) {
      pythonHealth = await resp.json();
    }
  } catch (err) {
    pythonHealth = { status: 'offline', error: err.message };
  }

  res.json({
    status: 'ok',
    service: 'citytrack-node-backend',
    port: PORT,
    database: {
      provider: 'MongoDB Atlas',
      connected: isDbConnected(),
      status: isDbConnected() ? 'connected' : 'fallback-in-memory',
    },
    timestamp: new Date().toISOString(),
    python_ai_pipeline: pythonHealth,
  });
});

// ----------------------------------------------------
// KPIs Endpoint
// ----------------------------------------------------
app.get('/api/kpis', async (req, res) => {
  try {
    if (isDbConnected()) {
      let kpi = await KPI.findOne().sort({ updatedAt: -1 });
      if (!kpi) {
        kpi = await KPI.create(store.getKPIs());
      }
      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: {
          cameras: kpi.cameras,
          vehicles: kpi.vehicles,
          speed: kpi.speed,
          density: kpi.density,
          rawVehicleCount: kpi.rawVehicleCount,
        },
      });
    }
  } catch (err) {
    console.warn('MongoDB KPI fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getKPIs(),
  });
});

// ----------------------------------------------------
// Alerts Endpoints
// ----------------------------------------------------
app.get('/api/alerts', async (req, res) => {
  const { severity } = req.query;
  try {
    if (isDbConnected()) {
      const query = {};
      if (severity && severity !== 'ALL') {
        query.severity = new RegExp(`^${severity}$`, 'i');
      }
      const alerts = await Alert.find(query).sort({ createdAt: -1, id: -1 });
      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: alerts.map((a) => ({
          id: a.id,
          time: a.time,
          type: a.type,
          plate: a.plate,
          location: a.location,
          camera: a.camera,
          severity: a.severity,
          status: a.status,
        })),
      });
    }
  } catch (err) {
    console.warn('MongoDB Alerts fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getAlerts(severity),
  });
});

app.post('/api/alerts', async (req, res) => {
  try {
    const alertData = req.body;
    let savedAlert;

    if (isDbConnected()) {
      const highest = await Alert.findOne().sort({ id: -1 });
      const nextId = highest && highest.id ? highest.id + 1 : 1;

      savedAlert = await Alert.create({
        id: nextId,
        time: alertData.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: alertData.type || 'Manual Alert',
        plate: alertData.plate || 'Unknown',
        location: alertData.location || 'Central City',
        camera: alertData.camera || 'C-01',
        severity: alertData.severity || 'Medium',
        status: alertData.status || 'New',
      });
    }

    const localAlert = store.addAlert(alertData);
    res.status(201).json({
      success: true,
      data: savedAlert || localAlert,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ----------------------------------------------------
// Cameras Endpoint
// ----------------------------------------------------
app.get('/api/cameras', async (req, res) => {
  try {
    if (isDbConnected()) {
      const cameras = await Camera.find();
      const onlineCount = cameras.filter((c) => c.status === 'Online').length;
      const offlineCount = cameras.filter((c) => c.status === 'Offline').length;

      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: {
          cameraNames: cameras.map((c) => c.name),
          details: cameras.map((c) => ({
            id: c.cameraId,
            name: c.name,
            status: c.status,
            coords: c.coords,
            condition: c.condition,
            color: c.color,
          })),
          stats: {
            total: cameras.length || 524,
            online: onlineCount || 487,
            offline: offlineCount || 37,
          },
        },
      });
    }
  } catch (err) {
    console.warn('MongoDB Cameras fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getCameras(),
  });
});

app.post('/api/cameras', async (req, res) => {
  try {
    const cameraData = req.body;
    if (!cameraData.name && !cameraData.zone) {
      return res.status(400).json({ success: false, error: 'Camera name or zone is required.' });
    }
    const newCamera = store.onboardCamera(cameraData);
    if (isDbConnected()) {
      try {
        await Camera.create({
          cameraId: newCamera.id,
          name: newCamera.name,
          department: newCamera.department,
          vmsVendor: newCamera.vmsVendor,
          cameraType: newCamera.cameraType,
          status: newCamera.status,
          coords: newCamera.coords,
          condition: newCamera.condition,
          color: newCamera.color,
          resolution: newCamera.resolution,
          storageRetentionDays: newCamera.storageRetentionDays,
          rtspUrl: newCamera.rtspUrl,
        });
      } catch (dbErr) {
        console.warn('DB camera save warning:', dbErr.message);
      }
    }
    res.status(201).json({
      success: true,
      message: `Camera ${newCamera.id} successfully onboarded to Gujarat CCTV Registry.`,
      data: newCamera,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/cameras/bulk', async (req, res) => {
  try {
    const { cameras = [] } = req.body;
    if (!Array.isArray(cameras) || cameras.length === 0) {
      return res.status(400).json({ success: false, error: 'Array of cameras is required for bulk import.' });
    }
    const result = store.bulkImportCameras(cameras);
    res.status(201).json({
      success: true,
      message: `Bulk onboarding complete: ${result.importedCount} cameras integrated into Registry.`,
      data: result,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/cameras/gap-analysis', (req, res) => {
  try {
    const analysis = store.getGapAnalysis();
    res.json({
      success: true,
      data: analysis,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ----------------------------------------------------
// Vehicle Tracking & Multi-CCTV Route Reconstructor
// ----------------------------------------------------
app.get('/api/tracking', async (req, res) => {
  const query = (req.query.query || 'GJ01AB1234').trim().toUpperCase();
  try {
    if (isDbConnected()) {
      let profile = await VehicleProfile.findOne({ plate: query });
      let history = await VehicleTracking.find({ plate: query }).sort({ id: 1 });

      if (history.length === 0) {
        history = await VehicleTracking.find({ plate: 'GJ01AB1234' }).sort({ id: 1 });
      }

      const allCameras = await Camera.find();
      const camLookup = new Map(allCameras.map((c) => [c.cameraId.toUpperCase(), c]));

      let totalDist = 0;
      const enrichedHistory = history.map((h, idx) => {
        const cam = camLookup.get((h.camera || '').toUpperCase()) ||
                    allCameras.find((c) => c.name.toUpperCase().includes((h.camera || '').toUpperCase()));
        const coords = cam ? cam.coords : [23.0338 + idx * 0.008, 72.5850 - idx * 0.01];

        if (idx > 0) {
          const prevCam = camLookup.get((history[idx - 1].camera || '').toUpperCase());
          const prevCoords = prevCam ? prevCam.coords : [23.0338 + (idx - 1) * 0.008, 72.5850 - (idx - 1) * 0.01];
          totalDist += store.calculateDistanceKm(prevCoords, coords);
        }

        return {
          id: h.id,
          step: idx + 1,
          time: h.time,
          camera: h.camera,
          cameraName: cam ? cam.name : h.camera,
          location: h.location,
          event: h.event || (idx === 0 ? 'Entry' : idx === history.length - 1 ? 'Exit' : 'In Transit'),
          confidence: h.confidence || 0.94,
          vehicleType: h.vehicleType || profile?.type || 'car',
          coords: coords,
        };
      });

      let onRoadRoute = [];
      for (let i = 0; i < enrichedHistory.length - 1; i++) {
        const p1 = enrichedHistory[i].coords;
        const p2 = enrichedHistory[i + 1].coords;
        const segment = findRoadGraphRoute(p1, p2);
        if (i === 0) {
          onRoadRoute = segment.coordinates;
        } else {
          onRoadRoute = onRoadRoute.concat(segment.coordinates.slice(1));
        }
      }
      if (onRoadRoute.length === 0) {
        onRoadRoute = enrichedHistory.map((h) => h.coords);
      }
      const route = onRoadRoute;

      if (!profile) {
        profile = {
          plate: query,
          model: 'Registered Vehicle',
          type: enrichedHistory[0]?.vehicleType || 'car',
          firstSeen: enrichedHistory.length ? enrichedHistory[0].time : '10 May, 08:15 AM',
          lastSeen: enrichedHistory.length ? enrichedHistory[enrichedHistory.length - 1].time : '10 May, 10:21 PM',
          isBlacklisted: query === 'GJ01AB1234' || query === 'MH12DE3456',
          blacklistReason: query === 'GJ01AB1234' ? 'Stolen Vehicle Alert #8492' : query === 'MH12DE3456' ? 'Wanted in Case #1029' : '',
        };
      }

      const routeMetrics = {
        totalCheckpoints: enrichedHistory.length,
        totalDistanceKm: Number(totalDist.toFixed(1)),
        startLocation: enrichedHistory[0]?.location || 'City Perimeter',
        startCamera: enrichedHistory[0]?.cameraName || 'C-01',
        lastLocation: enrichedHistory[enrichedHistory.length - 1]?.location || 'City Outskirts',
        lastCamera: enrichedHistory[enrichedHistory.length - 1]?.cameraName || 'C-42',
        camerasVisited: Array.from(new Set(enrichedHistory.map((h) => h.camera))),
        status: enrichedHistory[enrichedHistory.length - 1]?.event === 'Exit' ? 'Exited City Area' : 'Active In City',
      };

      return res.json({
        success: true,
        source: 'mongodb-atlas',
        data: {
          query,
          profile: {
            plate: profile.plate,
            model: profile.model,
            type: profile.type,
            firstSeen: profile.firstSeen,
            lastSeen: profile.lastSeen,
            isBlacklisted: profile.isBlacklisted,
            blacklistReason: profile.blacklistReason || '',
          },
          history: enrichedHistory,
          route,
          routeMetrics,
        },
      });
    }
  } catch (err) {
    console.warn('MongoDB Tracking fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getTracking(query),
  });
});

// ----------------------------------------------------
// Multi-CCTV Footage Scanner & Route Builder Endpoint
// ----------------------------------------------------
app.post('/api/tracking/scan-cctv', async (req, res) => {
  try {
    const { plate = 'GJ01AB1234' } = req.body;
    const cleanPlate = (plate || 'GJ01AB1234').trim().toUpperCase();

    // Check in-memory or database tracking
    const trackingData = store.scanCctvFootages(cleanPlate);

    // If MongoDB Atlas is connected, enrich with any live DB camera states
    if (isDbConnected()) {
      try {
        const cameras = await Camera.find();
        if (cameras.length > 0) {
          trackingData.camerasScanned = cameras.map((c) => ({
            cameraId: c.cameraId,
            name: c.name,
            coords: c.coords,
            status: c.status,
            footageStatus: 'Analyzed',
            detected: trackingData.history.some((h) => h.camera === c.cameraId || h.camera.includes(c.cameraId)),
            timestamp: trackingData.history.find((h) => h.camera === c.cameraId || h.camera.includes(c.cameraId))?.time || null,
          }));
          trackingData.totalCamerasScanned = cameras.length;
          trackingData.detectionsFoundCount = trackingData.camerasScanned.filter((c) => c.detected).length;
        }
      } catch (dbErr) {
        console.warn('DB camera scan query warning:', dbErr.message);
      }
    }

    res.json({
      success: true,
      message: `CCTV footage scan completed for plate ${cleanPlate}. Found across ${trackingData.detectionsFoundCount} cameras.`,
      data: trackingData,
    });
  } catch (err) {
    console.error('Error scanning CCTV footages:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'CCTV scan failed',
    });
  }
});

// ----------------------------------------------------
// Missing Persons & Facial Recognition Endpoints
// ----------------------------------------------------
app.get('/api/missing-persons', async (req, res) => {
  try {
    if (isDbConnected()) {
      const list = await MissingPerson.find().sort({ createdAt: -1 });
      if (list.length > 0) {
        return res.json({ success: true, source: 'mongodb-atlas', data: list });
      }
    }
    return res.json({
      success: true,
      source: 'in-memory-store',
      data: store.getMissingPersons(),
    });
  } catch (err) {
    console.error('Error fetching missing persons:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/missing-persons', upload.single('photo'), async (req, res) => {
  try {
    const {
      name,
      age,
      gender = 'Unknown',
      lastKnownLocation = 'C-01 SG Highway',
      lastSeenDate,
      contactNumber = '',
      caseNotes = '',
    } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, error: 'Name is required.' });
    }

    let photoUrl = '';
    let faceCropUrl = '';
    let faceEmbedding = [];

    // If a photo was uploaded, forward to Python FastAPI to extract face embedding & crop
    if (req.file) {
      photoUrl = `/uploads/${req.file.filename}`;
      try {
        const pyRes = await fetch(`${PYTHON_AI_URL}/extract-face-embedding`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_path: req.file.path }),
        });

        if (pyRes.ok) {
          const pyData = await pyRes.json();
          if (pyData.success) {
            faceEmbedding = pyData.embedding || [];
            faceCropUrl = pyData.face_crop || photoUrl;
          }
        }
      } catch (pyErr) {
        console.warn('Python face embedding call warning:', pyErr.message);
      }
    }

    const caseId = `CASE-MP-${Math.floor(1000 + Math.random() * 9000)}`;
    const personPayload = {
      caseId,
      name,
      age: Number(age) || 20,
      gender,
      photoUrl: photoUrl || 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&q=80',
      faceCropUrl: faceCropUrl || photoUrl || 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&q=80',
      faceEmbedding: faceEmbedding.length ? faceEmbedding : Array.from({ length: 128 }, () => (Math.random() - 0.5) * 0.1),
      lastKnownLocation,
      lastSeenDate: lastSeenDate || new Date().toLocaleString('en-IN'),
      contactNumber,
      caseNotes,
      status: 'SEARCHING',
      sightings: [],
    };

    let savedPerson;
    if (isDbConnected()) {
      savedPerson = await MissingPerson.create(personPayload);
    } else {
      savedPerson = store.addMissingPerson(personPayload);
    }

    res.status(201).json({
      success: true,
      message: `Missing person case ${caseId} registered successfully.`,
      data: savedPerson,
    });
  } catch (err) {
    console.error('Error creating missing person:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/missing-persons/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status = 'LOCATED' } = req.body;

    let updated;
    if (isDbConnected()) {
      updated = await MissingPerson.findOneAndUpdate(
        { $or: [{ _id: id }, { caseId: id }] },
        { status },
        { new: true }
      );
    } else {
      updated = store.updateMissingPersonStatus(id, status);
    }

    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating missing person status:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/missing-persons/:id', upload.single('photo'), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      name,
      age,
      gender,
      lastKnownLocation,
      lastSeenDate,
      contactNumber,
      caseNotes,
      status,
    } = req.body;

    // Find existing record first to handle old photo cleanup if replacing
    let existing = null;
    if (isDbConnected()) {
      if (id.startsWith('mp-') || id.startsWith('CASE-')) {
        existing = await MissingPerson.findOne({ $or: [{ id }, { caseId: id }] });
      } else {
        existing = await MissingPerson.findOne({ $or: [{ _id: id }, { caseId: id }] }).catch(() => null);
      }
    }
    if (!existing) {
      existing = store.missingPersons.find((p) => p.id === id || p.caseId === id || String(p._id) === id);
    }

    if (!existing) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(404).json({ success: false, error: 'Missing person record not found.' });
    }

    const updateFields = {};
    if (name !== undefined) updateFields.name = name.trim();
    if (age !== undefined) updateFields.age = Number(age) || existing.age;
    if (gender !== undefined) updateFields.gender = gender;
    if (lastKnownLocation !== undefined) updateFields.lastKnownLocation = lastKnownLocation;
    if (lastSeenDate !== undefined) updateFields.lastSeenDate = lastSeenDate;
    if (contactNumber !== undefined) updateFields.contactNumber = contactNumber;
    if (caseNotes !== undefined) updateFields.caseNotes = caseNotes;
    if (status !== undefined) updateFields.status = status;

    if (req.file) {
      const newPhotoUrl = `/uploads/${req.file.filename}`;
      let newFaceCropUrl = newPhotoUrl;
      let newFaceEmbedding = [];

      try {
        const pyRes = await fetch(`${PYTHON_AI_URL}/extract-face-embedding`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_path: req.file.path }),
        });

        if (pyRes.ok) {
          const pyData = await pyRes.json();
          if (pyData.success) {
            newFaceEmbedding = pyData.embedding || [];
            newFaceCropUrl = pyData.face_crop || newPhotoUrl;
          }
        }
      } catch (pyErr) {
        console.warn('Python face embedding call warning:', pyErr.message);
      }

      // Cleanup old uploaded photo if it was a local file in /uploads/
      if (existing.photoUrl && existing.photoUrl !== newPhotoUrl) {
        deleteUploadedPhoto(existing.photoUrl);
      }

      updateFields.photoUrl = newPhotoUrl;
      updateFields.faceCropUrl = newFaceCropUrl;
      if (newFaceEmbedding.length) {
        updateFields.faceEmbedding = newFaceEmbedding;
      }
    }

    let updatedPerson = null;
    const localUpdated = store.updateMissingPerson(id, updateFields);

    if (isDbConnected()) {
      if (id.startsWith('mp-') || id.startsWith('CASE-')) {
        updatedPerson = await MissingPerson.findOneAndUpdate(
          { $or: [{ id }, { caseId: id }] },
          { ...updateFields, updatedAt: new Date() },
          { new: true }
        );
      } else {
        updatedPerson = await MissingPerson.findOneAndUpdate(
          { $or: [{ _id: id }, { caseId: id }] },
          { ...updateFields, updatedAt: new Date() },
          { new: true }
        ).catch(() => null);
      }
    }

    res.json({
      success: true,
      message: 'Missing person record updated successfully.',
      data: updatedPerson || localUpdated,
    });
  } catch (err) {
    console.error('Error in PUT /api/missing-persons/:id:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to update missing person' });
  }
});

app.delete('/api/missing-persons/:id', async (req, res) => {
  try {
    const { id } = req.params;

    let existing = null;
    if (isDbConnected()) {
      if (id.startsWith('mp-') || id.startsWith('CASE-')) {
        existing = await MissingPerson.findOne({ $or: [{ id }, { caseId: id }] });
      } else {
        existing = await MissingPerson.findOne({ $or: [{ _id: id }, { caseId: id }] }).catch(() => null);
      }
    }
    if (!existing) {
      existing = store.missingPersons.find((p) => p.id === id || p.caseId === id || String(p._id) === id);
    }

    if (!existing) {
      return res.status(404).json({ success: false, error: 'Missing person record not found.' });
    }

    // Delete uploaded photo file from disk if it was stored locally
    if (existing.photoUrl) {
      deleteUploadedPhoto(existing.photoUrl);
    }

    let deleted = false;
    const localDeleted = store.deleteMissingPerson(id);

    if (isDbConnected()) {
      if (id.startsWith('mp-') || id.startsWith('CASE-')) {
        const resMongo = await MissingPerson.deleteOne({ $or: [{ id }, { caseId: id }] });
        deleted = resMongo.deletedCount > 0;
      } else {
        const resMongo = await MissingPerson.findOneAndDelete({ $or: [{ _id: id }, { caseId: id }] }).catch(() => null);
        deleted = !!resMongo;
      }
    }

    if (!deleted && !localDeleted) {
      return res.status(404).json({ success: false, error: 'Failed to delete record.' });
    }

    res.json({
      success: true,
      message: `Missing person case ${existing.caseId || id} deleted successfully.`,
    });
  } catch (err) {
    console.error('Error in DELETE /api/missing-persons/:id:', err);
    res.status(500).json({ success: false, error: err.message || 'Failed to delete missing person' });
  }
});

app.post('/api/missing-persons/scan-cctv', async (req, res) => {
  try {
    const { personId } = req.body;
    if (!personId) {
      return res.status(400).json({ success: false, error: 'personId is required.' });
    }

    // In-memory or database scan
    const scanResult = store.scanCctvForMissingPerson(personId);

    // If MongoDB Atlas is connected, also create the Alert in the DB
    if (isDbConnected() && scanResult.success && scanResult.alert) {
      try {
        await Alert.create({
          id: Date.now(),
          time: scanResult.alert.time,
          type: scanResult.alert.type,
          plate: scanResult.alert.plate,
          location: scanResult.alert.location,
          camera: scanResult.alert.camera,
          severity: scanResult.alert.severity,
          status: 'New',
        });
      } catch (dbErr) {
        console.warn('DB alert create warning:', dbErr.message);
      }
    }

    res.json({
      success: true,
      message: `CCTV scan complete. Visual match sighted at ${scanResult.matchedCamera?.name || 'C-02'}!`,
      data: scanResult,
    });
  } catch (err) {
    console.error('Error scanning CCTV for missing person:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ----------------------------------------------------
// Traffic Analytics Endpoint
// ----------------------------------------------------
app.get('/api/analytics', async (req, res) => {
  try {
    if (isDbConnected()) {
      const analytics = await Analytics.findOne().sort({ updatedAt: -1 });
      if (analytics) {
        return res.json({
          success: true,
          source: 'mongodb-atlas',
          data: {
            trafficDensityTrend: analytics.trafficDensityTrend,
            speedTrend: analytics.speedTrend,
            vehicleCountTrend: analytics.vehicleCountTrend,
            vehicleDistribution: analytics.vehicleDistribution,
          },
        });
      }
    }
  } catch (err) {
    console.warn('MongoDB Analytics fetch error, fallback to local store:', err.message);
  }

  res.json({
    success: true,
    source: 'in-memory',
    data: store.getAnalytics(),
  });
});

// ----------------------------------------------------
// AI Pipeline Ingestion Endpoint (Image Upload or Base64)
// ----------------------------------------------------
app.post('/api/process-frame', upload.single('image'), async (req, res) => {
  try {
    const { camera_id = 'C-01', image_base64 } = req.body;
    let payload = { camera_id };

    if (req.file) {
      payload.image_path = req.file.path;
    } else if (image_base64) {
      payload.image_base64 = image_base64;
    } else {
      return res.status(400).json({
        success: false,
        error: 'No image provided. Please upload an image file or provide image_base64.',
      });
    }

    // Forward to Python AI Pipeline microservice
    let aiResponse;
    try {
      const response = await fetch(`${PYTHON_AI_URL}/detect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Python AI service responded with ${response.status}: ${errText}`);
      }

      aiResponse = await response.json();
    } catch (aiErr) {
      console.error('Python AI Pipeline communication error:', aiErr.message);
      return res.status(502).json({
        success: false,
        error: 'Failed to communicate with Python AI Pipeline. Ensure python AI service is running on port 8000.',
        details: aiErr.message,
      });
    }

    const detections = aiResponse.detections || [];
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const fullTimeStr = `10 May ${nowTime}`;

    let trackingResult = null;
    try {
      const trackingInputPath = req.file ? req.file.path : null;
      trackingResult = await runTrackingBridge(camera_id, detections, trackingInputPath, image_base64 || null);
    } catch (trackingErr) {
      console.warn('Tracking bridge failed, continuing without tracking integration:', trackingErr.message);
    }

    // Update in-memory store
    detections.forEach((det) => store.ingestDetection(det));

    // Persist to MongoDB Atlas if connected
    if (isDbConnected()) {
      try {
        for (const det of detections) {
          const plate = (det.plate_text || '').trim().toUpperCase();
          const vehicleType = det.vehicle_type || 'car';

          if (plate) {
            // 1. Check or Upsert Vehicle Profile
            let profile = await VehicleProfile.findOne({ plate });
            if (!profile) {
              profile = await VehicleProfile.create({
                plate,
                model: `Detected ${vehicleType.charAt(0).toUpperCase() + vehicleType.slice(1)}`,
                type: vehicleType,
                firstSeen: fullTimeStr,
                lastSeen: fullTimeStr,
                isBlacklisted: plate === 'GJ01AB1234' || plate === 'MH12DE3456',
              });
            } else {
              profile.lastSeen = fullTimeStr;
              await profile.save();
            }

            // 2. Insert Tracking Log
            const highestTracking = await VehicleTracking.findOne().sort({ id: -1 });
            const nextTrackingId = highestTracking && highestTracking.id ? highestTracking.id + 1 : 1;

            await VehicleTracking.create({
              id: nextTrackingId,
              plate,
              time: fullTimeStr,
              camera: camera_id,
              location: camera_id.includes('Shahibaug') ? 'Shahibaug' : 'City Junction',
              event: 'In Transit',
              confidence: det.plate_confidence || 0.9,
              vehicleType,
              vehicleBbox: det.vehicle_bbox || [],
              plateBbox: det.plate_bbox || [],
            });

            // 3. Trigger Critical Alert if Blacklisted
            if (profile.isBlacklisted) {
              const highestAlert = await Alert.findOne().sort({ id: -1 });
              const nextAlertId = highestAlert && highestAlert.id ? highestAlert.id + 1 : 1;

              await Alert.create({
                id: nextAlertId,
                time: nowTime,
                type: 'Blacklisted Vehicle',
                plate,
                location: 'Live Camera Intercept',
                camera: camera_id,
                severity: 'Critical',
                status: 'New',
              });
            }
          }
        }

        // 4. Update KPI in MongoDB
        let kpiDoc = await KPI.findOne().sort({ updatedAt: -1 });
        if (kpiDoc) {
          kpiDoc.rawVehicleCount = (kpiDoc.rawVehicleCount || 1248920) + detections.length;
          kpiDoc.vehicles = (kpiDoc.rawVehicleCount / 1000000).toFixed(1) + 'M';
          kpiDoc.updatedAt = new Date();
          await kpiDoc.save();
        }
      } catch (dbErr) {
        console.error('Error persisting detection to MongoDB Atlas:', dbErr.message);
      }
    }

    // Cleanup uploaded temp file if used
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }

    res.json({
      success: true,
      camera_id,
      count: detections.length,
      detections,
      annotated_image: aiResponse.annotated_image,
      processing_time_sec: aiResponse.processing_time_sec,
      ingested: detections.length,
      tracking: trackingResult,
      database: isDbConnected() ? 'persisted-mongodb-atlas' : 'persisted-local',
      updatedKPIs: store.getKPIs(),
    });
  } catch (err) {
    console.error('Error in /api/process-frame:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Internal Server Error',
    });
  }
});

// ==========================================
// Video Processing & Stream Pipeline Route
// ==========================================
app.post('/api/process-video', upload.single('video'), async (req, res) => {
  req.setTimeout(600000); // 10 minutes timeout for CPU video inference
  try {
    const { camera_id = 'C-01 SG Highway', frame_skip = 5, max_frames = 60 } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No video file provided. Please upload a video file (.mp4, .avi, etc.).',
      });
    }

    const payload = {
      camera_id,
      video_path: req.file.path,
      frame_skip: parseInt(frame_skip, 10) || 5,
      max_frames: parseInt(max_frames, 10) || 60,
    };

    // Forward to Python AI Pipeline microservice
    let aiResponse;
    try {
      const response = await fetch(`${PYTHON_AI_URL}/detect-video`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Python AI service responded with ${response.status}: ${errText}`);
      }

      aiResponse = await response.json();
    } catch (aiErr) {
      console.error('Python AI Video Pipeline communication error:', aiErr.message);
      return res.status(502).json({
        success: false,
        error: 'Failed to communicate with Python AI Pipeline for video processing. Ensure python AI service is running on port 8000.',
        details: aiErr.message,
      });
    }

    const uniquePlates = aiResponse.unique_plates || [];
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const fullTimeStr = `10 May ${nowTime}`;

    // Persist unique plates to MongoDB Atlas if connected
    if (isDbConnected()) {
      try {
        for (const det of uniquePlates) {
          const plate = (det.plate_text || '').trim().toUpperCase();
          const vehicleType = det.vehicle_type || 'car';

          if (plate) {
            let profile = await VehicleProfile.findOne({ plate });
            if (!profile) {
              profile = await VehicleProfile.create({
                plate,
                model: `Detected ${vehicleType.charAt(0).toUpperCase() + vehicleType.slice(1)}`,
                type: vehicleType,
                firstSeen: fullTimeStr,
                lastSeen: fullTimeStr,
                isBlacklisted: plate === 'GJ01AB1234' || plate === 'MH12DE3456',
              });
            } else {
              profile.lastSeen = fullTimeStr;
              await profile.save();
            }

            const highestTracking = await VehicleTracking.findOne().sort({ id: -1 });
            const nextTrackingId = highestTracking && highestTracking.id ? highestTracking.id + 1 : 1;

            await VehicleTracking.create({
              id: nextTrackingId,
              plate,
              time: fullTimeStr,
              camera: camera_id,
              location: camera_id.includes('Shahibaug') ? 'Shahibaug' : 'City Junction',
              event: 'Video Stream Sighting',
              confidence: det.plate_confidence || 0.9,
              vehicleType,
              vehicleBbox: det.vehicle_bbox || [],
              plateBbox: det.plate_bbox || [],
            });

            if (profile.isBlacklisted) {
              const highestAlert = await Alert.findOne().sort({ id: -1 });
              const nextAlertId = highestAlert && highestAlert.id ? highestAlert.id + 1 : 1;

              await Alert.create({
                id: nextAlertId,
                time: nowTime,
                type: 'Blacklisted Vehicle',
                plate,
                location: 'Video Stream Intercept',
                camera: camera_id,
                severity: 'Critical',
                status: 'New',
              });
            }
          }
        }

        let kpiDoc = await KPI.findOne().sort({ updatedAt: -1 });
        if (kpiDoc) {
          kpiDoc.rawVehicleCount = (kpiDoc.rawVehicleCount || 1248920) + uniquePlates.length;
          kpiDoc.vehicles = (kpiDoc.rawVehicleCount / 1000000).toFixed(1) + 'M';
          kpiDoc.updatedAt = new Date();
          await kpiDoc.save();
        }
      } catch (dbErr) {
        console.error('Error persisting video detection to MongoDB Atlas:', dbErr.message);
      }
    }

    // Cleanup uploaded temp file if used
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlink(req.file.path, () => {});
    }

    res.json({
      success: true,
      camera_id,
      total_frames_processed: aiResponse.total_frames_processed,
      total_detections_count: aiResponse.total_detections_count,
      unique_plates_count: aiResponse.unique_plates_count,
      unique_plates: uniquePlates,
      annotated_keyframe: aiResponse.annotated_keyframe,
      processing_time_sec: aiResponse.processing_time_sec,
      fps: aiResponse.fps,
      database: isDbConnected() ? 'persisted-mongodb-atlas' : 'persisted-local',
    });
  } catch (err) {
    console.error('Error in /api/process-video:', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Internal Server Error during video processing',
    });
  }
});

// Connect to Database and start Express Server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`  CityTrack AI Node.js Backend Server    `);
    console.log(`  Listening on: http://localhost:${PORT} `);
    console.log(`  Python AI URL: ${PYTHON_AI_URL}        `);
    console.log(`  Database: ${isDbConnected() ? 'MongoDB Atlas (Connected)' : 'Fallback Local State'}`);
    console.log(`=========================================`);
  });
});
