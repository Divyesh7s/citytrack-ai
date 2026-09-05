import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

import { connectDB, isDbConnected } from './db.js';
import { KPI } from './models/KPI.js';
import { Alert } from './models/Alert.js';
import { Camera } from './models/Camera.js';
import { VehicleProfile } from './models/VehicleProfile.js';
import { VehicleTracking } from './models/VehicleTracking.js';
import { Analytics } from './models/Analytics.js';
import { User } from './models/User.js';
import { VIPMovement } from './models/VIPMovement.js';
import { hashPassword, verifyPassword, generateToken, verifyToken } from './auth.js';
import { calculateAmbulanceRouting } from './routing.js';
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

// ----------------------------------------------------
// Vehicle Tracking Endpoint
// ----------------------------------------------------
app.get('/api/tracking', async (req, res) => {
  const query = (req.query.query || 'GJ01AB1234').trim().toUpperCase();
  try {
    if (isDbConnected()) {
      let profile = await VehicleProfile.findOne({ plate: query });
      let history = await VehicleTracking.find({ plate: query }).sort({ id: 1 });

      if (history.length === 0) {
        history = await VehicleTracking.find().sort({ id: 1 }).limit(10);
      }

      if (!profile) {
        profile = {
          plate: query,
          model: 'Registered Vehicle',
          type: 'car',
          firstSeen: history.length ? history[0].time : '10 May, 08:15 AM',
          lastSeen: history.length ? history[history.length - 1].time : '10 May, 10:21 PM',
          isBlacklisted: false,
        };
      }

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
          },
          history: history.map((h) => ({
            id: h.id,
            time: h.time,
            camera: h.camera,
            location: h.location,
            event: h.event,
          })),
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
      processing_time_sec: aiResponse.processing_time_sec,
      ingested: detections.length,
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
