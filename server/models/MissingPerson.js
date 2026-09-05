import mongoose from 'mongoose';

const sightingSchema = new mongoose.Schema({
  cameraId: { type: String, required: true },
  cameraName: { type: String, default: '' },
  location: { type: String, default: '' },
  confidence: { type: Number, default: 0.9 },
  timestamp: { type: String, default: '' },
  cctvCropUrl: { type: String, default: '' },
  status: { type: String, default: 'CONFIRMED SIGHTING' }
}, { _id: false });

const missingPersonSchema = new mongoose.Schema(
  {
    caseId: { type: String, unique: true, required: true },
    name: { type: String, required: true },
    age: { type: Number, required: true },
    gender: { type: String, default: 'Unknown' },
    photoUrl: { type: String, default: '' },
    faceCropUrl: { type: String, default: '' },
    faceEmbedding: { type: [Number], default: [] },
    lastKnownLocation: { type: String, required: true },
    lastSeenDate: { type: String, default: '' },
    contactNumber: { type: String, default: '' },
    caseNotes: { type: String, default: '' },
    status: {
      type: String,
      enum: ['SEARCHING', 'LOCATED'],
      default: 'SEARCHING'
    },
    sightings: [sightingSchema]
  },
  { timestamps: true }
);

export const MissingPerson = mongoose.model('MissingPerson', missingPersonSchema);
