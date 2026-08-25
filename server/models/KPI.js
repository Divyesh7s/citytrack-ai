import mongoose from 'mongoose';

const kpiSchema = new mongoose.Schema({
  cameras: { type: Number, default: 524 },
  vehicles: { type: String, default: "1.2M" },
  speed: { type: String, default: "42 km/h" },
  density: { type: String, default: "68%" },
  rawVehicleCount: { type: Number, default: 1248920 },
  updatedAt: { type: Date, default: Date.now }
});

export const KPI = mongoose.model('KPI', kpiSchema);
