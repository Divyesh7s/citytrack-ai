import mongoose from 'mongoose';

const analyticsSchema = new mongoose.Schema({
  trafficDensityTrend: { type: [Number], default: [20, 15, 30, 75, 60, 55, 85, 70, 68] },
  speedTrend: { type: [Number], default: [65, 70, 60, 35, 45, 50, 30, 40, 42] },
  vehicleCountTrend: { type: [Number], default: [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248] },
  vehicleDistribution: {
    labels: { type: [String], default: ["Cars", "Bikes", "Trucks", "Buses"] },
    percentages: { type: [Number], default: [62, 25, 8, 5] },
  },
  updatedAt: { type: Date, default: Date.now }
});

export const Analytics = mongoose.model('Analytics', analyticsSchema);
