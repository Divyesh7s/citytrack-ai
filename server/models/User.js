import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true },
  salt: { type: String, required: true },
  role: { 
    type: String, 
    enum: ['Traffic Operator', 'Admin', 'Analyst', 'Supervisor'], 
    default: 'Traffic Operator' 
  },
  avatar: { type: String, default: '' },
  lastLogin: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
});

export const User = mongoose.model('User', userSchema);
