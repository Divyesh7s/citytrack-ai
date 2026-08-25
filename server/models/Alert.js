import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema({
  id: { type: Number, index: true },
  time: { type: String, required: true },
  type: { type: String, required: true },
  plate: { type: String, required: true, index: true },
  location: { type: String, required: true },
  camera: { type: String, required: true },
  severity: { type: String, enum: ['Critical', 'High', 'Medium', 'Low'], default: 'Medium' },
  status: { type: String, enum: ['New', 'Acknowledged', 'Resolved'], default: 'New' },
  createdAt: { type: Date, default: Date.now }
});

export const Alert = mongoose.model('Alert', alertSchema);
