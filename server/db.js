import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { KPI } from './models/KPI.js';
import { Alert } from './models/Alert.js';
import { Camera } from './models/Camera.js';
import { VehicleProfile } from './models/VehicleProfile.js';
import { VehicleTracking } from './models/VehicleTracking.js';
import { Analytics } from './models/Analytics.js';
import { User } from './models/User.js';
import { VIPMovement } from './models/VIPMovement.js';
import { MissingPerson } from './models/MissingPerson.js';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

let isConnected = false;

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri || uri.includes('admin:citytrack123@cluster0.mongodb.net')) {
    console.log('ℹ️  MongoDB Atlas: Default URI detected. Provide your actual Atlas cluster URI in server/.env when ready.');
  }

  if (!uri) {
    console.warn('⚠️  MONGODB_URI not found in server/.env. Running with local fallback store.');
    return false;
  }

  try {
    console.log('⏳ Attempting connection to MongoDB Atlas...');
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    console.log('✅ Connected to MongoDB Atlas successfully!');

    // Seed database if empty
    await seedDatabaseIfEmpty();
    return true;
  } catch (err) {
    console.warn(`ℹ️  MongoDB Atlas connection attempt finished (${err.message}). Running with resilient fallback.`);
    isConnected = false;
    return false;
  }
}

export function isDbConnected() {
  return isConnected && mongoose.connection.readyState === 1;
}

export async function seedDatabaseIfEmpty() {
  try {
    // 1. Seed Users (Demo Accounts)
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const opPass = hashPassword('password123');
      const adminPass = hashPassword('admin123');

      await User.insertMany([
        {
          name: 'Traffic Operator',
          email: 'operator@citytrack.ai',
          passwordHash: opPass.hash,
          salt: opPass.salt,
          role: 'Traffic Operator',
        },
        {
          name: 'Chief Administrator',
          email: 'admin@citytrack.ai',
          passwordHash: adminPass.hash,
          salt: adminPass.salt,
          role: 'Admin',
        },
      ]);
      console.log('🌱 Seeded default demo users to MongoDB Atlas (operator@citytrack.ai / admin@citytrack.ai)');
    }

    // 2. Seed KPIs
    const kpiCount = await KPI.countDocuments();
    if (kpiCount === 0) {
      await KPI.create({
        cameras: 524,
        vehicles: "1.2M",
        speed: "42 km/h",
        density: "68%",
        rawVehicleCount: 1248920,
      });
      console.log('🌱 Seeded initial KPIs to MongoDB Atlas');
    }

    // 3. Seed Alerts
    const alertCount = await Alert.countDocuments();
    if (alertCount === 0) {
      await Alert.insertMany([
        { id: 1, time: "10:21 PM", type: "Blacklisted Vehicle", plate: "GJ01AB1234", location: "Shahibaug, Ahmedabad", camera: "C-42", severity: "Critical", status: "New" },
        { id: 2, time: "09:56 PM", type: "Suspicious Route", plate: "GJ05CD5678", location: "Multiple Restricted Zones", camera: "C-18", severity: "High", status: "New" },
        { id: 3, time: "09:41 PM", type: "Wrong Way Detected", plate: "GJ03EF9012", location: "SG Highway", camera: "C-07", severity: "Medium", status: "Acknowledged" },
        { id: 4, time: "09:32 PM", type: "Traffic Congestion", plate: "High Density", location: "Prahladnagar", camera: "C-21", severity: "Medium", status: "New" }
      ]);
      console.log('🌱 Seeded initial Alerts to MongoDB Atlas');
    }

    // 4. Seed Cameras
    const cameraCount = await Camera.countDocuments();
    if (cameraCount === 0) {
      await Camera.insertMany([
        { cameraId: "C-01", name: "C-01 SG Highway", status: "Online", coords: [23.0450, 72.5200], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-02", name: "C-02 Prahladnagar", status: "Online", coords: [23.0120, 72.5100], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-03", name: "C-03 Shivranjani", status: "Online", coords: [23.0250, 72.5300], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-04", name: "C-04 Satellite", status: "Online", coords: [23.0300, 72.5150], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-05", name: "C-05 Bopal", status: "Online", coords: [23.0350, 72.4700], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-06", name: "C-06 Vastrapur", status: "Online", coords: [23.0350, 72.5300], condition: "Moderate", color: "#D97706" },
        { cameraId: "C-07", name: "C-07 Iscon Cross Road", status: "Online", coords: [23.0280, 72.5050], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-08", name: "C-08 Naroda Road", status: "Online", coords: [23.0700, 72.6300], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-09", name: "C-09 Maninagar", status: "Online", coords: [22.9970, 72.6000], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-12", name: "C-12 Vastrapur Lake", status: "Online", coords: [23.0380, 72.5280], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-18", name: "C-18 Prahladnagar Garden", status: "Online", coords: [23.0140, 72.5080], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-27", name: "C-27 Ellisbridge", status: "Online", coords: [23.0220, 72.5710], condition: "Fluid", color: "#0D9488" },
        { cameraId: "C-33", name: "C-33 Kalupur Station", status: "Online", coords: [23.0270, 72.6010], condition: "Moderate", color: "#D97706" },
        { cameraId: "C-42", name: "C-42 Shahibaug Underpass", status: "Online", coords: [23.0600, 72.5900], condition: "Congested", color: "#E11D48" },
      ]);
      console.log('🌱 Seeded initial Cameras to MongoDB Atlas');
    }

    // 5. Seed Vehicle Profiles & Blacklist
    const profileCount = await VehicleProfile.countDocuments();
    if (profileCount === 0) {
      await VehicleProfile.insertMany([
        { plate: "GJ01AB1234", model: "White Hyundai Creta", type: "car", firstSeen: "10 May, 08:15 AM", lastSeen: "10 May, 10:21 PM", isBlacklisted: true, blacklistReason: "Stolen Vehicle Report #8492" },
        { plate: "GJ05CD5678", model: "Black Honda City", type: "car", firstSeen: "10 May, 07:30 AM", lastSeen: "10 May, 09:56 PM", isBlacklisted: false },
        { plate: "GJ03EF9012", model: "Red Maruti Swift", type: "car", firstSeen: "10 May, 09:00 AM", lastSeen: "10 May, 09:41 PM", isBlacklisted: false },
        { plate: "MH12DE3456", model: "Grey Toyota Fortuner", type: "truck", firstSeen: "09 May, 11:00 PM", lastSeen: "10 May, 04:30 AM", isBlacklisted: true, blacklistReason: "Wanted in Case #1029" },
      ]);
      console.log('🌱 Seeded initial Vehicle Profiles to MongoDB Atlas');
    }

    // 6. Seed Vehicle Tracking History
    const trackingCount = await VehicleTracking.countDocuments();
    if (trackingCount === 0) {
      await VehicleTracking.insertMany([
        { id: 1, plate: "GJ01AB1234", time: "10 May 08:15 AM", camera: "C-12", location: "Vastrapur", event: "Entry", vehicleType: "car" },
        { id: 2, plate: "GJ01AB1234", time: "10 May 08:42 AM", camera: "C-18", location: "Prahladnagar", event: "In Transit", vehicleType: "car" },
        { id: 3, plate: "GJ01AB1234", time: "10 May 09:17 AM", camera: "C-27", location: "Ellisbridge", event: "In Transit", vehicleType: "car" },
        { id: 4, plate: "GJ01AB1234", time: "10 May 09:56 AM", camera: "C-33", location: "Kalupur", event: "In Transit", vehicleType: "car" },
        { id: 5, plate: "GJ01AB1234", time: "10 May 10:21 PM", camera: "C-42", location: "Shahibaug", event: "Exit", vehicleType: "car" },
      ]);
      console.log('🌱 Seeded initial Vehicle Tracking to MongoDB Atlas');
    }

    // 7. Seed Analytics
    const analyticsCount = await Analytics.countDocuments();
    if (analyticsCount === 0) {
      await Analytics.create({
        trafficDensityTrend: [20, 15, 30, 75, 60, 55, 85, 70, 68],
        speedTrend: [65, 70, 60, 35, 45, 50, 30, 40, 42],
        vehicleCountTrend: [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248],
        vehicleDistribution: {
          labels: ["Cars", "Bikes", "Trucks", "Buses"],
          percentages: [62, 25, 8, 5],
        },
      });
      console.log('🌱 Seeded initial Analytics to MongoDB Atlas');
    }

    // 8. Seed VIP Movements
    const vipCount = await VIPMovement.countDocuments();
    if (vipCount === 0) {
      const now = new Date();
      const plusTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      const plusFourHours = new Date(now.getTime() + 4 * 60 * 60 * 1000);
      const minusTwoHours = new Date(now.getTime() - 2 * 60 * 60 * 1000);
      const minusOneHour = new Date(now.getTime() - 1 * 60 * 60 * 1000);

      await VIPMovement.insertMany([
        {
          id: 'vip-1',
          name: 'State Dignitary Convoy — Airport to Raj Bhavan',
          vipName: 'Prime Minister Escort & Delegation',
          startLocation: 'Ahmedabad International Airport',
          startCoords: [23.0734, 72.6266],
          destination: 'Raj Bhavan / Gandhinagar',
          destCoords: [23.2156, 72.6369],
          affectedRoads: ['Airport Road', 'Indira Bridge', 'Koba Circle', 'Gandhinagar Highway'],
          routeCoords: [
            [23.0734, 72.6266],
            [23.0800, 72.6250],
            [23.0950, 72.6200],
            [23.1200, 72.6220],
            [23.1600, 72.6300],
            [23.2156, 72.6369],
          ],
          corridorRadiusMeters: 350,
          startDateTime: now,
          endDateTime: plusTwoHours,
          status: 'Active',
          priority: 'Critical',
          emergencyCorridorAllowed: false,
          notes: 'Strict security perimeter. All civilian and non-corridor transit rerouted via SP Ring Road.',
          createdBy: 'Chief Administrator',
        },
        {
          id: 'vip-2',
          name: 'International Trade Summit Delegation',
          vipName: 'Diplomatic Convoy',
          startLocation: 'Hotel Courtyard by Marriott (SG Highway)',
          startCoords: [23.0280, 72.5050],
          destination: 'Mahatma Mandir Convention Centre',
          destCoords: [23.2150, 72.6500],
          affectedRoads: ['SG Highway', 'Iscon Cross Road', 'Pakwan Junction', 'Thaltej Cross Road'],
          routeCoords: [
            [23.0280, 72.5050],
            [23.0350, 72.5100],
            [23.0500, 72.5200],
            [23.0800, 72.5350],
            [23.1400, 72.5800],
            [23.2150, 72.6500],
          ],
          corridorRadiusMeters: 300,
          startDateTime: plusTwoHours,
          endDateTime: plusFourHours,
          status: 'Scheduled',
          priority: 'High',
          emergencyCorridorAllowed: true,
          notes: 'Emergency vehicles permitted with prior green corridor clearance.',
          createdBy: 'Traffic Controller',
        },
        {
          id: 'vip-3',
          name: 'Ministerial Cultural Event Visit',
          vipName: 'Cabinet Minister',
          startLocation: 'Sabarmati Riverfront',
          startCoords: [23.0380, 72.5780],
          destination: 'Science City Road',
          destCoords: [23.0780, 72.4950],
          affectedRoads: ['Ashram Road', 'Drive-In Road', 'Science City Road'],
          routeCoords: [
            [23.0380, 72.5780],
            [23.0450, 72.5500],
            [23.0600, 72.5200],
            [23.0780, 72.4950],
          ],
          corridorRadiusMeters: 250,
          startDateTime: minusTwoHours,
          endDateTime: minusOneHour,
          status: 'Completed',
          priority: 'Medium',
          emergencyCorridorAllowed: true,
          notes: 'Movement completed. Corridors reopened for normal traffic.',
          createdBy: 'Chief Administrator',
        },
      ]);
      console.log('🌱 Seeded initial VIP Movements to MongoDB Atlas');
    }

    // 9. Seed Missing Persons
    const missingCount = await MissingPerson.countDocuments();
    if (missingCount === 0) {
      await MissingPerson.insertMany([
        {
          caseId: "CASE-MP-4921",
          name: "Aarav Sharma",
          age: 14,
          gender: "Male",
          photoUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=400&q=80",
          faceCropUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&q=80",
          faceEmbedding: Array.from({ length: 128 }, (_, i) => Math.sin(i * 0.4) * 0.088),
          lastKnownLocation: "C-02 Prahladnagar",
          lastSeenDate: "04 Sep 2026, 04:30 PM",
          contactNumber: "+91 98250 12345",
          caseNotes: "Last seen near Prahladnagar Garden wearing a blue school backpack. Case filed by guardian.",
          status: "SEARCHING",
          sightings: [
            {
              cameraId: "C-02",
              cameraName: "C-02 Prahladnagar",
              location: "Prahladnagar Crossroad",
              confidence: 0.91,
              timestamp: "Today 10:45 AM",
              cctvCropUrl: "https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&q=80",
              status: "CONFIRMED SIGHTING"
            }
          ]
        },
        {
          caseId: "CASE-MP-5012",
          name: "Ananya Patel",
          age: 22,
          gender: "Female",
          photoUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&q=80",
          faceCropUrl: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&q=80",
          faceEmbedding: Array.from({ length: 128 }, (_, i) => Math.cos(i * 0.35) * 0.088),
          lastKnownLocation: "C-01 SG Highway",
          lastSeenDate: "03 Sep 2026, 08:15 PM",
          contactNumber: "+91 97240 67890",
          caseNotes: "College student missed transit connection near SG Highway. Silver wristwatch, black jacket.",
          status: "SEARCHING",
          sightings: []
        }
      ]);
      console.log('🌱 Seeded initial Missing Persons to MongoDB Atlas');
    }
  } catch (seedErr) {
    console.error('Error during database seeding:', seedErr.message);
  }
}
