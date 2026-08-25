import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { store } from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    timestamp: new Date().toISOString(),
    python_ai_pipeline: pythonHealth,
  });
});

// ----------------------------------------------------
// KPIs Endpoint
// ----------------------------------------------------
app.get('/api/kpis', (req, res) => {
  res.json({
    success: true,
    data: store.getKPIs(),
  });
});

// ----------------------------------------------------
// Alerts Endpoints
// ----------------------------------------------------
app.get('/api/alerts', (req, res) => {
  const { severity } = req.query;
  res.json({
    success: true,
    data: store.getAlerts(severity),
  });
});

app.post('/api/alerts', (req, res) => {
  const newAlert = store.addAlert(req.body);
  res.status(201).json({
    success: true,
    data: newAlert,
  });
});

// ----------------------------------------------------
// Cameras Endpoint
// ----------------------------------------------------
app.get('/api/cameras', (req, res) => {
  res.json({
    success: true,
    data: store.getCameras(),
  });
});

// ----------------------------------------------------
// Vehicle Tracking Endpoint
// ----------------------------------------------------
app.get('/api/tracking', (req, res) => {
  const { query } = req.query;
  res.json({
    success: true,
    data: store.getTracking(query),
  });
});

// ----------------------------------------------------
// Traffic Analytics Endpoint
// ----------------------------------------------------
app.get('/api/analytics', (req, res) => {
  res.json({
    success: true,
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

    // Ingest all detected vehicles/plates into Node.js store
    const detections = aiResponse.detections || [];
    const ingestionResults = detections.map((det) => store.ingestDetection(det));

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
      ingested: ingestionResults.length,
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

// Start Express Server
app.listen(PORT, () => {
  console.log(`=========================================`);
  console.log(`  CityTrack AI Node.js Backend Server    `);
  console.log(`  Listening on: http://localhost:${PORT} `);
  console.log(`  Python AI URL: ${PYTHON_AI_URL}        `);
  console.log(`=========================================`);
});
