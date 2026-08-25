import mongoose from 'mongoose';

const vehicleProfileSchema = new mongoose.Schema({
  plate: { type: String, required: true, unique: true, uppercase: true, index: true },
  model: { type: String, default: 'Unknown Vehicle' },
  type: { type: String, default: 'car' },
  firstSeen: { type: String, default: 'Just now' },
  lastSeen: { type: String, default: 'Just now' },
  isBlacklisted: { type: Boolean, default: false, index: true },
  blacklistReason: { type: String, default: '' },
  updatedAt: { type: Date, default: Date.now }
});

export const VehicleProfile = mongoose.model('VehicleProfile', vehicleProfileSchema);
