import mongoose from 'mongoose';

const cameraSchema = new mongoose.Schema({
  cameraId: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  status: { type: String, enum: ['Online', 'Offline', 'Maintenance'], default: 'Online' },
  coords: { type: [Number], default: [23.0338, 72.5850] },
  condition: { type: String, default: 'Fluid' },
  color: { type: String, default: '#0D9488' },
  zone: { type: String, default: 'Central' },
  lastActive: { type: Date, default: Date.now }
});

export const Camera = mongoose.model('Camera', cameraSchema);
