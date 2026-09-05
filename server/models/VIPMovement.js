import mongoose from 'mongoose';

const vipMovementSchema = new mongoose.Schema({
  id: { type: String, index: true },
  name: { type: String, required: true, trim: true },
  vipName: { type: String, required: true, trim: true },
  startLocation: { type: String, required: true },
  startCoords: { type: [Number], default: [23.0734, 72.6266] }, // [lat, lng]
  destination: { type: String, required: true },
  destCoords: { type: [Number], default: [23.0600, 72.5900] }, // [lat, lng]
  affectedRoads: { type: [String], default: [] },
  routeCoords: { type: [[Number]], default: [] }, // Array of [lat, lng] points along VIP corridor
  corridorRadiusMeters: { type: Number, default: 300 }, // Proximity buffer
  startDateTime: { type: Date, required: true },
  endDateTime: { type: Date, required: true },
  status: { 
    type: String, 
    enum: ['Scheduled', 'Active', 'Completed', 'Cancelled'], 
    default: 'Scheduled',
    index: true 
  },
  priority: { 
    type: String, 
    enum: ['Low', 'Medium', 'High', 'Critical'], 
    default: 'High' 
  },
  emergencyCorridorAllowed: { type: Boolean, default: false },
  notes: { type: String, default: '' },
  createdBy: { type: String, default: 'Chief Administrator' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

export const VIPMovement = mongoose.model('VIPMovement', vipMovementSchema);
