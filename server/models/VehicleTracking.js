import mongoose from 'mongoose';

const vehicleTrackingSchema = new mongoose.Schema({
  id: { type: Number, index: true },
  plate: { type: String, required: true, uppercase: true, index: true },
  time: { type: String, required: true },
  camera: { type: String, required: true },
  location: { type: String, required: true },
  event: { type: String, enum: ['Entry', 'In Transit', 'Exit', 'Stopped'], default: 'In Transit' },
  confidence: { type: Number, default: 0.9 },
  vehicleType: { type: String, default: 'car' },
  vehicleBbox: { type: [Number], default: [] },
  plateBbox: { type: [Number], default: [] },
  createdAt: { type: Date, default: Date.now }
});

export const VehicleTracking = mongoose.model('VehicleTracking', vehicleTrackingSchema);
