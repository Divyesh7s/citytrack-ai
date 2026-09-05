/**
 * CityTrack AI — MongoDB Compass & Atlas Database Seeder
 * 
 * Usage:
 *   npm run seed
 *   node server/seed.js "mongodb://localhost:27017/citytrack"
 *   node server/seed.js "mongodb+srv://<user>:<pass>@cluster0.mongodb.net/citytrack"
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { User } from './models/User.js';
import { KPI } from './models/KPI.js';
import { Alert } from './models/Alert.js';
import { Camera } from './models/Camera.js';
import { VehicleProfile } from './models/VehicleProfile.js';
import { VehicleTracking } from './models/VehicleTracking.js';
import { Analytics } from './models/Analytics.js';
import { VIPMovement } from './models/VIPMovement.js';
import { hashPassword } from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const targetUri = process.argv[2] || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/citytrack';

async function runSeed() {
  console.log('====================================================');
  console.log('  CityTrack AI — MongoDB Database Seeder');
  console.log('====================================================');
  console.log(`📡 Connecting to: ${targetUri}`);

  try {
    await mongoose.connect(targetUri, { serverSelectionTimeoutMS: 8000 });
    console.log('✅ Connected to MongoDB successfully!\n');

    // 1. Users
    console.log('👤 Seeding Users...');
    await User.deleteMany({});
    const opPass = hashPassword('password123');
    const adminPass = hashPassword('admin123');
    const vedPass = hashPassword('mypassword123');

    const users = await User.insertMany([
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
      {
        name: 'Ved Chaudhary',
        email: 'ved@citytrack.ai',
        passwordHash: vedPass.hash,
        salt: vedPass.salt,
        role: 'Admin',
      },
    ]);
    console.log(`   ✓ Created ${users.length} users in 'users' collection`);

    // 2. KPIs
    console.log('📊 Seeding KPIs...');
    await KPI.deleteMany({});
    await KPI.create({
      cameras: 524,
      vehicles: "1.2M",
      speed: "42 km/h",
      density: "68%",
      rawVehicleCount: 1248920,
    });
    console.log(`   ✓ Created metrics in 'kpis' collection`);

    // 3. Alerts
    console.log('🚨 Seeding Alerts...');
    await Alert.deleteMany({});
    const alerts = await Alert.insertMany([
      { id: 1, time: "10:21 PM", type: "Blacklisted Vehicle", plate: "GJ01AB1234", location: "Shahibaug, Ahmedabad", camera: "C-42", severity: "Critical", status: "New" },
      { id: 2, time: "09:56 PM", type: "Suspicious Route", plate: "GJ05CD5678", location: "Multiple Restricted Zones", camera: "C-18", severity: "High", status: "New" },
      { id: 3, time: "09:41 PM", type: "Wrong Way Detected", plate: "GJ03EF9012", location: "SG Highway", camera: "C-07", severity: "Medium", status: "Acknowledged" },
      { id: 4, time: "09:32 PM", type: "Traffic Congestion", plate: "High Density", location: "Prahladnagar", camera: "C-21", severity: "Medium", status: "New" },
    ]);
    console.log(`   ✓ Created ${alerts.length} alerts in 'alerts' collection`);

    // 4. Cameras
    console.log('📷 Seeding Cameras...');
    await Camera.deleteMany({});
    const cameras = await Camera.insertMany([
      { cameraId: "C-01", name: "C-01 SG Highway", status: "Online", coords: [23.0450, 72.5200], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-02", name: "C-02 Prahladnagar", status: "Online", coords: [23.0120, 72.5100], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-03", name: "C-03 Shivranjani", status: "Online", coords: [23.0250, 72.5300], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-04", name: "C-04 Satellite", status: "Online", coords: [23.0300, 72.5150], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-05", name: "C-05 Bopal", status: "Online", coords: [23.0350, 72.4700], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-06", name: "C-06 Vastrapur", status: "Online", coords: [23.0350, 72.5300], condition: "Moderate", color: "#D97706" },
      { cameraId: "C-07", name: "C-07 Iscon Cross Road", status: "Online", coords: [23.0280, 72.5050], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-08", name: "C-08 Naroda Road", status: "Online", coords: [23.0700, 72.6300], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-09", name: "C-09 Maninagar", status: "Online", coords: [22.9970, 72.6000], condition: "Fluid", color: "#0D9488" },
      { cameraId: "C-42", name: "C-42 Shahibaug", status: "Online", coords: [23.0600, 72.5900], condition: "Congested", color: "#E11D48" },
    ]);
    console.log(`   ✓ Created ${cameras.length} cameras in 'cameras' collection`);

    // 5. Vehicle Profiles
    console.log('🚗 Seeding Vehicle Profiles & Blacklist...');
    await VehicleProfile.deleteMany({});
    const profiles = await VehicleProfile.insertMany([
      { plate: "GJ01AB1234", model: "White Hyundai Creta", type: "car", firstSeen: "10 May, 08:15 AM", lastSeen: "10 May, 10:21 PM", isBlacklisted: true, blacklistReason: "Stolen Vehicle Report #8492" },
      { plate: "GJ05CD5678", model: "Black Honda City", type: "car", firstSeen: "10 May, 07:30 AM", lastSeen: "10 May, 09:56 PM", isBlacklisted: false },
      { plate: "GJ03EF9012", model: "Red Maruti Swift", type: "car", firstSeen: "10 May, 09:00 AM", lastSeen: "10 May, 09:41 PM", isBlacklisted: false },
      { plate: "MH12DE3456", model: "Grey Toyota Fortuner", type: "truck", firstSeen: "09 May, 11:00 PM", lastSeen: "10 May, 04:30 AM", isBlacklisted: true, blacklistReason: "Wanted in Case #1029" },
    ]);
    console.log(`   ✓ Created ${profiles.length} vehicle profiles in 'vehicleprofiles' collection`);

    // 6. Tracking Logs
    console.log('📍 Seeding Vehicle Tracking Logs...');
    await VehicleTracking.deleteMany({});
    const logs = await VehicleTracking.insertMany([
      { id: 1, plate: "GJ01AB1234", time: "10 May 08:15 AM", camera: "C-12", location: "Vastrapur", event: "Entry", vehicleType: "car" },
      { id: 2, plate: "GJ01AB1234", time: "10 May 08:42 AM", camera: "C-18", location: "Prahladnagar", event: "In Transit", vehicleType: "car" },
      { id: 3, plate: "GJ01AB1234", time: "10 May 09:17 AM", camera: "C-27", location: "Ellisbridge", event: "In Transit", vehicleType: "car" },
      { id: 4, plate: "GJ01AB1234", time: "10 May 09:56 AM", camera: "C-33", location: "Kalupur", event: "In Transit", vehicleType: "car" },
      { id: 5, plate: "GJ01AB1234", time: "10 May 10:21 PM", camera: "C-42", location: "Shahibaug", event: "Exit", vehicleType: "car" },
    ]);
    console.log(`   ✓ Created ${logs.length} tracking logs in 'vehicletrackings' collection`);

    // 7. Analytics
    console.log('📈 Seeding Analytics...');
    await Analytics.deleteMany({});
    await Analytics.create({
      trafficDensityTrend: [20, 15, 30, 75, 60, 55, 85, 70, 68],
      speedTrend: [65, 70, 60, 35, 45, 50, 30, 40, 42],
      vehicleCountTrend: [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248],
      vehicleDistribution: {
        labels: ["Cars", "Bikes", "Trucks", "Buses"],
        percentages: [62, 25, 8, 5],
      },
    });
    console.log(`   ✓ Created analytics trends in 'analytics' collection`);

    // 8. VIP Movements
    console.log('🛡️ Seeding VIP Movements & Security Corridors...');
    await VIPMovement.deleteMany({});
    const now = new Date();
    const plusTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const plusFourHours = new Date(now.getTime() + 4 * 60 * 60 * 1000);

    const vipMovements = await VIPMovement.insertMany([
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
    ]);
    console.log(`   ✓ Created ${vipMovements.length} VIP movements in 'vipmovements' collection`);

    console.log('\n🎉 DATABASE SEEDING COMPLETED SUCCESSFULLY!');
    console.log('====================================================');
    console.log('Open MongoDB Compass and connect to view the database:');
    console.log(`Database Name: citytrack`);
    console.log('Collections:');
    console.log('  - users');
    console.log('  - kpis');
    console.log('  - alerts');
    console.log('  - cameras');
    console.log('  - vehicleprofiles');
    console.log('  - vehicletrackings');
    console.log('  - analytics');
    console.log('  - vipmovements');
    console.log('====================================================\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Database Seeding Failed:', err.message);
    process.exit(1);
  }
}

runSeed();
