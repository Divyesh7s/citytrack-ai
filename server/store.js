// In-memory data store with live state management & file persistence for CityTrack AI
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { hashPassword } from './auth.js';
import { findRoadGraphRoute } from './routing.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');

if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn('Could not create data directory:', err.message);
  }
}

class CityTrackStore {
  constructor() {
    const opPass = hashPassword('password123');
    const adminPass = hashPassword('admin123');

    this.users = [
      {
        id: 'u-1',
        name: 'Traffic Operator',
        email: 'operator@citytrack.ai',
        passwordHash: opPass.hash,
        salt: opPass.salt,
        role: 'Traffic Operator',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'u-2',
        name: 'Chief Administrator',
        email: 'admin@citytrack.ai',
        passwordHash: adminPass.hash,
        salt: adminPass.salt,
        role: 'Admin',
        createdAt: new Date().toISOString(),
      },
    ];

    this.kpis = {
      cameras: 524,
      vehicles: "1.2M",
      speed: "42 km/h",
      density: "68%",
      rawVehicleCount: 1248920,
    };

    this.alerts = [
      {
        id: 1,
        time: "10:21 PM",
        type: "Blacklisted Vehicle",
        plate: "GJ01AB1234",
        location: "Shahibaug, Ahmedabad",
        camera: "C-42",
        severity: "Critical",
        status: "New",
      },
      {
        id: 2,
        time: "09:56 PM",
        type: "Suspicious Route",
        plate: "GJ05CD5678",
        location: "Multiple Restricted Zones",
        camera: "C-18",
        severity: "High",
        status: "New",
      },
      {
        id: 3,
        time: "09:41 PM",
        type: "Wrong Way Detected",
        plate: "GJ03EF9012",
        location: "SG Highway",
        camera: "C-07",
        severity: "Medium",
        status: "Acknowledged",
      },
      {
        id: 4,
        time: "09:32 PM",
        type: "Traffic Congestion",
        plate: "High Density",
        location: "Prahladnagar",
        camera: "C-21",
        severity: "Medium",
        status: "New",
      },
    ];

    this.cameras = [
      "C-01 SG Highway",
      "C-02 Prahladnagar",
      "C-03 Shivranjani",
      "C-04 Satellite",
      "C-05 Bopal",
      "C-06 Vastrapur",
      "C-07 Iscon Cross Road",
      "C-08 Naroda Road",
      "C-09 Maninagar",
      "C-12 Vastrapur Lake",
      "C-18 Prahladnagar Garden",
      "C-27 Ellisbridge",
      "C-33 Kalupur Station",
      "C-42 Shahibaug Underpass",
    ];

    this.cameraDetails = [
      { id: "C-01", name: "C-01 SG Highway", department: "Gujarat Police (Home Dept)", cameraType: "PTZ 4K ANPR", vmsVendor: "Hikvision iVMS", status: "Online", coords: [23.0450, 72.5200], zone: "SG Highway", condition: "Fluid", color: "#0D9488", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c01" },
      { id: "C-02", name: "C-02 Prahladnagar", department: "Gujarat Police (Home Dept)", cameraType: "PTZ 4K ANPR", vmsVendor: "Dahua DSS", status: "Online", coords: [23.0120, 72.5100], zone: "Prahladnagar", condition: "Fluid", color: "#0D9488", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c02" },
      { id: "C-03", name: "C-03 Shivranjani", department: "Ahmedabad Municipal Corp (AMC)", cameraType: "Fixed 1080p Dome", vmsVendor: "Milestone XProtect", status: "Online", coords: [23.0250, 72.5300], zone: "Shivranjani", condition: "Fluid", color: "#0D9488", resolution: "1080p", storageRetentionDays: 30, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c03" },
      { id: "C-04", name: "C-04 Satellite", department: "Ahmedabad Municipal Corp (AMC)", cameraType: "Fixed 1080p Dome", vmsVendor: "Milestone XProtect", status: "Online", coords: [23.0300, 72.5150], zone: "Satellite", condition: "Fluid", color: "#0D9488", resolution: "1080p", storageRetentionDays: 30, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c04" },
      { id: "C-05", name: "C-05 Bopal", department: "RTO Gujarat", cameraType: "PTZ 4K ANPR", vmsVendor: "Hanwha Wave", status: "Online", coords: [23.0350, 72.4700], zone: "Bopal", condition: "Fluid", color: "#0D9488", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c05" },
      { id: "C-06", name: "C-06 Vastrapur", department: "Gujarat Police (Home Dept)", cameraType: "PTZ 4K ANPR", vmsVendor: "Hikvision iVMS", status: "Online", coords: [23.0350, 72.5300], zone: "Vastrapur", condition: "Moderate", color: "#D97706", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c06" },
      { id: "C-07", name: "C-07 Iscon Cross Road", department: "RTO Gujarat", cameraType: "PTZ 4K ANPR", vmsVendor: "Hanwha Wave", status: "Online", coords: [23.0280, 72.5050], zone: "Iscon", condition: "Fluid", color: "#0D9488", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c07" },
      { id: "C-08", name: "C-08 Naroda Road", department: "Food & Civil Supplies", cameraType: "Fixed 1080p Bullet", vmsVendor: "Honeywell MAXPRO", status: "Online", coords: [23.0700, 72.6300], zone: "Naroda", condition: "Fluid", color: "#0D9488", resolution: "1080p", storageRetentionDays: 7, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c08" },
      { id: "C-09", name: "C-09 Maninagar", department: "GSRTC (Transport)", cameraType: "Panoramic 360", vmsVendor: "Dahua DSS", status: "Online", coords: [22.9970, 72.6000], zone: "Maninagar", condition: "Fluid", color: "#0D9488", resolution: "1080p", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c09" },
      { id: "C-12", name: "C-12 Vastrapur Lake", department: "Ahmedabad Municipal Corp (AMC)", cameraType: "Fixed 1080p Dome", vmsVendor: "Milestone XProtect", status: "Online", coords: [23.0380, 72.5280], zone: "Vastrapur", condition: "Fluid", color: "#0D9488", resolution: "1080p", storageRetentionDays: 30, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c12" },
      { id: "C-18", name: "C-18 Prahladnagar Garden", department: "Ahmedabad Municipal Corp (AMC)", cameraType: "Panoramic 360", vmsVendor: "Milestone XProtect", status: "Online", coords: [23.0140, 72.5080], zone: "Prahladnagar", condition: "Fluid", color: "#0D9488", resolution: "1080p", storageRetentionDays: 30, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c18" },
      { id: "C-27", name: "C-27 Ellisbridge", department: "Gujarat Police (Home Dept)", cameraType: "Infrared Night-Vision", vmsVendor: "Hikvision iVMS", status: "Online", coords: [23.0220, 72.5710], zone: "Ellisbridge", condition: "Fluid", color: "#0D9488", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c27" },
      { id: "C-33", name: "C-33 Kalupur Station", department: "GSRTC (Transport)", cameraType: "PTZ 4K ANPR", vmsVendor: "Dahua DSS", status: "Online", coords: [23.0270, 72.6010], zone: "Kalupur", condition: "Moderate", color: "#D97706", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c33" },
      { id: "C-42", name: "C-42 Shahibaug Underpass", department: "Gujarat Police (Home Dept)", cameraType: "PTZ 4K ANPR", vmsVendor: "Hikvision iVMS", status: "Online", coords: [23.0600, 72.5900], zone: "Shahibaug", condition: "Congested", color: "#E11D48", resolution: "4K UHD", storageRetentionDays: 15, rtspUrl: "rtsp://stream.citytrack.gov.in:554/live/c42" },
    ];

    this.trackingHistory = [
      // GJ01AB1234 - Route through Ahmedabad Central & West
      { id: 1, plate: "GJ01AB1234", time: "10 May 08:15 AM", camera: "C-12", location: "Vastrapur Lake", event: "Entry", confidence: 0.96, vehicleType: "car" },
      { id: 2, plate: "GJ01AB1234", time: "10 May 08:42 AM", camera: "C-18", location: "Prahladnagar Garden", event: "In Transit", confidence: 0.94, vehicleType: "car" },
      { id: 3, plate: "GJ01AB1234", time: "10 May 09:17 AM", camera: "C-27", location: "Ellisbridge", event: "In Transit", confidence: 0.91, vehicleType: "car" },
      { id: 4, plate: "GJ01AB1234", time: "10 May 09:56 AM", camera: "C-33", location: "Kalupur Station", event: "In Transit", confidence: 0.93, vehicleType: "car" },
      { id: 5, plate: "GJ01AB1234", time: "10 May 10:21 PM", camera: "C-42", location: "Shahibaug Underpass", event: "Exit", confidence: 0.97, vehicleType: "car" },

      // GJ05CD5678 - Route through South-West Arterial Roads
      { id: 6, plate: "GJ05CD5678", time: "10 May 07:30 AM", camera: "C-05", location: "Bopal Junction", event: "Entry", confidence: 0.95, vehicleType: "car" },
      { id: 7, plate: "GJ05CD5678", time: "10 May 08:10 AM", camera: "C-07", location: "Iscon Cross Road", event: "In Transit", confidence: 0.92, vehicleType: "car" },
      { id: 8, plate: "GJ05CD5678", time: "10 May 08:45 AM", camera: "C-04", location: "Satellite Circle", event: "In Transit", confidence: 0.89, vehicleType: "car" },
      { id: 9, plate: "GJ05CD5678", time: "10 May 09:15 AM", camera: "C-03", location: "Shivranjani Cross Road", event: "In Transit", confidence: 0.94, vehicleType: "car" },
      { id: 10, plate: "GJ05CD5678", time: "10 May 09:56 PM", camera: "C-02", location: "Prahladnagar", event: "Exit", confidence: 0.96, vehicleType: "car" },

      // GJ03EF9012 - Route through SG Highway & Vastrapur
      { id: 11, plate: "GJ03EF9012", time: "10 May 09:00 AM", camera: "C-01", location: "SG Highway North", event: "Entry", confidence: 0.93, vehicleType: "car" },
      { id: 12, plate: "GJ03EF9012", time: "10 May 09:20 AM", camera: "C-06", location: "Vastrapur AlphaOne", event: "In Transit", confidence: 0.91, vehicleType: "car" },
      { id: 13, plate: "GJ03EF9012", time: "10 May 09:41 PM", camera: "C-07", location: "Iscon Cross Road", event: "Exit", confidence: 0.95, vehicleType: "car" },

      // MH12DE3456 - Cross-City Cargo/Truck Path (Blacklisted)
      { id: 14, plate: "MH12DE3456", time: "09 May 11:00 PM", camera: "C-08", location: "Naroda Industrial Highway", event: "Entry", confidence: 0.97, vehicleType: "truck" },
      { id: 15, plate: "MH12DE3456", time: "10 May 01:15 AM", camera: "C-33", location: "Kalupur Station", event: "In Transit", confidence: 0.88, vehicleType: "truck" },
      { id: 16, plate: "MH12DE3456", time: "10 May 02:40 AM", camera: "C-27", location: "Ellisbridge Riverfront", event: "In Transit", confidence: 0.91, vehicleType: "truck" },
      { id: 17, plate: "MH12DE3456", time: "10 May 04:30 AM", camera: "C-09", location: "Maninagar Crossing", event: "Exit", confidence: 0.94, vehicleType: "truck" },
    ];

    this.vehicleProfiles = {
      "GJ01AB1234": {
        plate: "GJ01AB1234",
        model: "White Hyundai Creta (SX Petrol)",
        type: "car",
        firstSeen: "10 May, 08:15 AM",
        lastSeen: "10 May, 10:21 PM",
        isBlacklisted: true,
        blacklistReason: "Stolen Vehicle Alert #8492",
        databaseSource: "eGujCop (Gujarat Police CCTNS FIR #2026/8492)",
        vahanStatus: "STOLEN VEHICLE ALERT (VAHAN-4 REGISTRY)",
        rtoAuthority: "GJ-01 Ahmedabad West RTO",
        ownerName: "Ramesh Patel (Reported Stolen)",
        chassisNumber: "MALC281CLNM09182",
        engineNumber: "G4FLM8921820",
        insuranceStatus: "Active • National Insurance",
        pucStatus: "Valid until 18 Nov 2026",
      },
      "GJ05CD5678": {
        plate: "GJ05CD5678",
        model: "Black Honda City (V-CVT)",
        type: "car",
        firstSeen: "10 May, 07:30 AM",
        lastSeen: "10 May, 09:56 PM",
        isBlacklisted: false,
        blacklistReason: "",
        databaseSource: "VAHAN-4 National Transport Register",
        vahanStatus: "NORMAL / REGISTERED",
        rtoAuthority: "GJ-05 Surat RTO",
        ownerName: "Dipen Shah",
        chassisNumber: "MAKGM2650EN10291",
        engineNumber: "L15Z1928371",
        insuranceStatus: "Active • HDFC ERGO",
        pucStatus: "Valid until 22 Dec 2026",
      },
      "GJ03EF9012": {
        plate: "GJ03EF9012",
        model: "Red Maruti Swift (ZXI+)",
        type: "car",
        firstSeen: "10 May, 09:00 AM",
        lastSeen: "10 May, 09:41 PM",
        isBlacklisted: false,
        blacklistReason: "",
        databaseSource: "VAHAN-4 National Transport Register",
        vahanStatus: "NORMAL / COMMUTER TRANSIT",
        rtoAuthority: "GJ-03 Rajkot RTO",
        ownerName: "Hitesh Mehta",
        chassisNumber: "MBHZC53S1NM28192",
        engineNumber: "K12MN782619",
        insuranceStatus: "Active • ICICI Lombard",
        pucStatus: "Valid until 14 Jan 2027",
      },
      "MH12DE3456": {
        plate: "MH12DE3456",
        model: "Grey Toyota Fortuner (4x4 AT)",
        type: "truck",
        firstSeen: "09 May, 11:00 PM",
        lastSeen: "10 May, 04:30 AM",
        isBlacklisted: true,
        blacklistReason: "Suspicious Multi-Zone Movement #1029",
        databaseSource: "eGujCop Inter-State Checkpoint Alert",
        vahanStatus: "INTER-STATE WATCHLIST (CRIME SURVEILLANCE)",
        rtoAuthority: "MH-12 Pune RTO",
        ownerName: "Commercial Logistics Corp",
        chassisNumber: "MROKB8CD2001928",
        engineNumber: "1GD8927162",
        insuranceStatus: "Commercial Policy • New India Assurance",
        pucStatus: "Valid until 05 Oct 2026",
      },
    };

    this.blacklist = new Set(["GJ01AB1234", "MH12DE3456", "DL03XY9876"]);

    this.analytics = {
      trafficDensityTrend: [20, 15, 30, 75, 60, 55, 85, 70, 68],
      speedTrend: [65, 70, 60, 35, 45, 50, 30, 40, 42],
      vehicleCountTrend: [400, 200, 500, 1500, 1100, 1000, 1800, 1400, 1248],
      vehicleDistribution: {
        labels: ["Cars", "Bikes", "Trucks", "Buses"],
        percentages: [62, 25, 8, 5],
      },
    };

    // Initial VIP Movements Default Seed
    const now = new Date();
    const plusTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const plusFourHours = new Date(now.getTime() + 4 * 60 * 60 * 1000);
    const minusTwoHours = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const minusOneHour = new Date(now.getTime() - 1 * 60 * 60 * 1000);

    const defaultVipMovements = [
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
        startDateTime: now.toISOString(),
        endDateTime: plusTwoHours.toISOString(),
        status: 'Active',
        priority: 'Critical',
        emergencyCorridorAllowed: false,
        notes: 'Strict security perimeter. All civilian and non-corridor transit rerouted via SP Ring Road.',
        createdBy: 'Chief Administrator',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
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
        startDateTime: plusTwoHours.toISOString(),
        endDateTime: plusFourHours.toISOString(),
        status: 'Scheduled',
        priority: 'High',
        emergencyCorridorAllowed: true,
        notes: 'Emergency vehicles permitted with prior green corridor clearance.',
        createdBy: 'Traffic Controller',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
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
        startDateTime: minusTwoHours.toISOString(),
        endDateTime: minusOneHour.toISOString(),
        status: 'Completed',
        priority: 'Medium',
        emergencyCorridorAllowed: true,
        notes: 'Movement completed. Corridors reopened for normal traffic.',
        createdBy: 'Chief Administrator',
        createdAt: minusTwoHours.toISOString(),
        updatedAt: minusOneHour.toISOString(),
      },
    ];

    this.vipMovements = this.loadFromFile('vip_movements.json', defaultVipMovements);

    const defaultMissingPersons = [
      {
        id: "mp-1",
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
        id: "mp-2",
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
    ];

    this.missingPersons = this.loadFromFile('missing_persons.json', defaultMissingPersons);
  }

  // --- File Persistence Helpers ---
  loadFromFile(filename, fallbackData) {
    const filePath = path.join(DATA_DIR, filename);
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn(`Could not load ${filename}:`, err.message);
    }
    this.saveToFile(filename, fallbackData);
    return fallbackData;
  }

  saveToFile(filename, data) {
    const filePath = path.join(DATA_DIR, filename);
    try {
      fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    } catch (err) {
      console.warn(`Could not save ${filename}:`, err.message);
    }
  }

  // --- VIP Movement Methods ---
  getVipMovements(statusFilter = 'ALL') {
    // Auto-calculate dynamic status based on time if currently Scheduled and time has arrived
    const now = new Date();
    this.vipMovements.forEach((vip) => {
      const start = new Date(vip.startDateTime);
      const end = new Date(vip.endDateTime);
      if (vip.status === 'Scheduled' && now >= start && now <= end) {
        vip.status = 'Active';
      } else if (vip.status === 'Active' && now > end) {
        vip.status = 'Completed';
      }
    });

    if (!statusFilter || statusFilter === 'ALL') {
      return this.vipMovements;
    }
    return this.vipMovements.filter(
      (m) => m.status.toLowerCase() === statusFilter.toLowerCase()
    );
  }

  getActiveVipMovements() {
    return this.getVipMovements('Active');
  }

  getVipMovementStats() {
    const movements = this.getVipMovements('ALL');
    const active = movements.filter((m) => m.status === 'Active');
    const scheduled = movements.filter((m) => m.status === 'Scheduled');
    const completed = movements.filter((m) => m.status === 'Completed');
    
    // Unique affected roads
    const roadSet = new Set();
    active.forEach((m) => (m.affectedRoads || []).forEach((r) => roadSet.add(r)));

    return {
      total: movements.length,
      activeCount: active.length,
      scheduledCount: scheduled.length,
      completedCount: completed.length,
      affectedRoadsCount: roadSet.size,
      affectedRoadsList: Array.from(roadSet),
      ambulanceWarningsCount: active.length > 0 ? 3 : 0,
    };
  }

  getVipMovementById(id) {
    return this.vipMovements.find((m) => m.id === id || String(m._id) === String(id));
  }

  createVipMovement(data) {
    const newMovement = {
      id: `vip-${Date.now()}`,
      name: data.name || 'VIP Security Movement',
      vipName: data.vipName || 'Dignitary Convoy',
      startLocation: data.startLocation || 'City Center',
      startCoords: data.startCoords || [23.0338, 72.5850],
      destination: data.destination || 'Government Complex',
      destCoords: data.destCoords || [23.0600, 72.5900],
      affectedRoads: Array.isArray(data.affectedRoads) ? data.affectedRoads : (data.affectedRoads ? data.affectedRoads.split(',').map((s) => s.trim()) : []),
      routeCoords: data.routeCoords && data.routeCoords.length ? data.routeCoords : [data.startCoords || [23.0338, 72.5850], data.destCoords || [23.0600, 72.5900]],
      corridorRadiusMeters: data.corridorRadiusMeters || 300,
      startDateTime: data.startDateTime || new Date().toISOString(),
      endDateTime: data.endDateTime || new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      status: data.status || 'Scheduled',
      priority: data.priority || 'High',
      emergencyCorridorAllowed: !!data.emergencyCorridorAllowed,
      notes: data.notes || '',
      createdBy: data.createdBy || 'Administrator',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.vipMovements.unshift(newMovement);
    this.saveToFile('vip_movements.json', this.vipMovements);
    return newMovement;
  }

  updateVipMovement(id, data) {
    const index = this.vipMovements.findIndex((m) => m.id === id || String(m._id) === String(id));
    if (index === -1) return null;

    const existing = this.vipMovements[index];
    const updated = {
      ...existing,
      ...data,
      affectedRoads: Array.isArray(data.affectedRoads)
        ? data.affectedRoads
        : (typeof data.affectedRoads === 'string' ? data.affectedRoads.split(',').map((s) => s.trim()) : existing.affectedRoads),
      updatedAt: new Date().toISOString(),
    };
    this.vipMovements[index] = updated;
    this.saveToFile('vip_movements.json', this.vipMovements);
    return updated;
  }

  deleteVipMovement(id) {
    const initialLen = this.vipMovements.length;
    this.vipMovements = this.vipMovements.filter((m) => m.id !== id && String(m._id) !== String(id));
    const deleted = this.vipMovements.length < initialLen;
    if (deleted) {
      this.saveToFile('vip_movements.json', this.vipMovements);
    }
    return deleted;
  }

  // --- Auth Methods ---
  findUserByEmail(email) {
    if (!email) return null;
    return this.users.find((u) => u.email.toLowerCase() === email.toLowerCase().trim());
  }

  createUser(userData) {
    const { name, email, password, role = 'Traffic Operator' } = userData;
    const { hash, salt } = hashPassword(password);
    const newUser = {
      id: `u-${Date.now()}`,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash: hash,
      salt: salt,
      role: role || 'Traffic Operator',
      createdAt: new Date().toISOString(),
    };
    this.users.push(newUser);
    return newUser;
  }

  // --- Standard Data Methods ---
  getKPIs() {
    return this.kpis;
  }

  getAlerts(severityFilter = "ALL") {
    if (!severityFilter || severityFilter === "ALL") {
      return this.alerts;
    }
    return this.alerts.filter(
      (a) => a.severity.toLowerCase() === severityFilter.toLowerCase()
    );
  }

  addAlert(alertData) {
    const newAlert = {
      id: this.alerts.length ? Math.max(...this.alerts.map((a) => a.id)) + 1 : 1,
      time: alertData.time || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      type: alertData.type || "Anomaly Detected",
      plate: alertData.plate || "Unknown",
      location: alertData.location || "City Center",
      camera: alertData.camera || "C-01",
      severity: alertData.severity || "Medium",
      status: alertData.status || "New",
    };
    this.alerts.unshift(newAlert);
    return newAlert;
  }

  getCameras() {
    let online = 0;
    let offline = 0;
    for (const c of this.cameraDetails) {
      if (c.status === 'Online') online++;
      else offline++;
    }
    return {
      cameraNames: this.cameras,
      details: this.cameraDetails,
      stats: {
        total: this.cameraDetails.length,
        online: online,
        offline: offline,
      },
    };
  }

  onboardCamera(cameraData) {
    const id = cameraData.id || `C-${String(this.cameraDetails.length + 1).padStart(2, '0')}`;
    const newCam = {
      id,
      name: cameraData.name || `${id} ${cameraData.zone || 'Surveillance Node'}`,
      department: cameraData.department || 'Gujarat Police (Home Dept)',
      cameraType: cameraData.cameraType || 'Fixed 1080p Dome',
      vmsVendor: cameraData.vmsVendor || 'Hikvision iVMS',
      status: cameraData.status || 'Online',
      coords: cameraData.coords && cameraData.coords.length === 2 ? cameraData.coords : [23.03 + (Math.random() - 0.5) * 0.06, 72.53 + (Math.random() - 0.5) * 0.06],
      zone: cameraData.zone || 'Ahmedabad Grid',
      condition: cameraData.condition || 'Fluid',
      color: cameraData.color || '#0D9488',
      resolution: cameraData.resolution || '4K UHD',
      storageRetentionDays: Number(cameraData.storageRetentionDays) || 15,
      rtspUrl: cameraData.rtspUrl || `rtsp://stream.citytrack.gov.in:554/live/${id.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      onboardedAt: new Date().toISOString(),
    };
    this.cameraDetails.push(newCam);
    if (!this.cameras.includes(newCam.name)) {
      this.cameras.push(newCam.name);
    }
    return newCam;
  }

  bulkImportCameras(camerasList) {
    const results = [];
    for (const item of camerasList) {
      const added = this.onboardCamera(item);
      results.push(added);
    }
    return {
      success: true,
      importedCount: results.length,
      totalCameras: this.cameraDetails.length,
      cameras: results,
    };
  }

  getGapAnalysis() {
    const total = this.cameraDetails.length;
    const departments = {};
    const vendors = {};
    const storageTiers = { '7_days': 0, '15_days': 0, '30_plus_days': 0 };

    let online = 0;
    let offline = 0;

    for (const c of this.cameraDetails) {
      const dept = c.department || 'Gujarat Police (Home Dept)';
      departments[dept] = (departments[dept] || 0) + 1;

      const vendor = c.vmsVendor || 'Hikvision iVMS';
      vendors[vendor] = (vendors[vendor] || 0) + 1;

      const days = c.storageRetentionDays || 15;
      if (days <= 7) storageTiers['7_days']++;
      else if (days <= 15) storageTiers['15_days']++;
      else storageTiers['30_plus_days']++;

      if (c.status === 'Online') online++;
      else offline++;
    }

    const uncoveredGaps = [
      { zone: "Eastern Bypass Industrial Sector 9", priority: "High", recommendedCameras: 8, reason: "Zero coverage on primary cargo route." },
      { zone: "Naroda-Dahegam Toll Approach", priority: "High", recommendedCameras: 6, reason: "Inter-district transit checkpoint blind spot." },
      { zone: "Sabarmati Riverfront Walkway Phase 2", priority: "Medium", recommendedCameras: 12, reason: "Public safety & crowd surge gap." },
      { zone: "Sarkhej-Dholka State Highway Junction", priority: "High", recommendedCameras: 5, reason: "High-speed night transit blind corridor." }
    ];

    return {
      totalCameras: total,
      online,
      offline,
      uptimePct: Number(((online / total) * 100).toFixed(1)),
      departmentDistribution: departments,
      vendorDistribution: vendors,
      storageTiers,
      uncoveredGaps,
      hardwareAudit: {
        ageingHardwareCount: 42,
        amcExpiringIn30Days: 19,
        firmwareUpgradeNeeded: 28
      }
    };
  }

  // Helper to find camera metadata by ID or name
  findCamera(identifier) {
    if (!identifier) return null;
    const clean = identifier.trim();
    return this.cameraDetails.find(
      (c) => c.id.toLowerCase() === clean.toLowerCase() ||
             c.name.toLowerCase().includes(clean.toLowerCase()) ||
             clean.toLowerCase().includes(c.id.toLowerCase())
    ) || null;
  }

  // Haversine distance between two [lat, lng] points in kilometers
  calculateDistanceKm(coord1, coord2) {
    if (!coord1 || !coord2) return 0;
    const [lat1, lon1] = coord1;
    const [lat2, lon2] = coord2;
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  getTracking(plateQuery) {
    const query = (plateQuery || "GJ01AB1234").trim().toUpperCase();
    let history = this.trackingHistory.filter(
      (h) => h.plate && h.plate.toUpperCase() === query
    );

    // If no direct match, look for partial match or fallback to sample
    if (!history.length) {
      const partialMatch = this.trackingHistory.find(
        (h) => h.plate && h.plate.toUpperCase().includes(query)
      );
      if (partialMatch) {
        history = this.trackingHistory.filter((h) => h.plate === partialMatch.plate);
      } else {
        history = this.trackingHistory.filter((h) => h.plate === "GJ01AB1234");
      }
    }

    // Sort chronologically by id/time
    history.sort((a, b) => a.id - b.id);

    // Enrich history with camera coordinates and details
    let totalDist = 0;
    const enrichedHistory = history.map((h, index) => {
      const cam = this.findCamera(h.camera);
      const coords = cam ? cam.coords : [23.0338 + index * 0.008, 72.5850 - index * 0.01];
      if (index > 0) {
        const prevCam = this.findCamera(history[index - 1].camera);
        const prevCoords = prevCam ? prevCam.coords : [23.0338 + (index - 1) * 0.008, 72.5850 - (index - 1) * 0.01];
        totalDist += this.calculateDistanceKm(prevCoords, coords);
      }

      return {
        id: h.id,
        step: index + 1,
        time: h.time,
        camera: h.camera,
        cameraName: cam ? cam.name : h.camera,
        location: h.location || (cam ? cam.zone : "Ahmedabad City"),
        event: h.event || (index === 0 ? "Entry" : index === history.length - 1 ? "Exit" : "In Transit"),
        confidence: h.confidence || 0.94,
        vehicleType: h.vehicleType || "car",
        coords: coords,
      };
    });

    // Generate 100% on-road street polyline between consecutive camera checkpoints
    let onRoadRoute = [];
    for (let i = 0; i < enrichedHistory.length - 1; i++) {
      const p1 = enrichedHistory[i].coords;
      const p2 = enrichedHistory[i + 1].coords;
      const segment = findRoadGraphRoute(p1, p2);
      if (i === 0) {
        onRoadRoute = segment.coordinates;
      } else {
        onRoadRoute = onRoadRoute.concat(segment.coordinates.slice(1));
      }
    }
    if (onRoadRoute.length === 0) {
      onRoadRoute = enrichedHistory.map((h) => h.coords);
    }
    const routeCoordinates = onRoadRoute;

    const profile = this.vehicleProfiles[query] || {
      plate: query,
      model: "Registered Vehicle",
      type: enrichedHistory[0]?.vehicleType || "car",
      firstSeen: enrichedHistory.length ? enrichedHistory[0].time : "10 May, 08:15 AM",
      lastSeen: enrichedHistory.length ? enrichedHistory[enrichedHistory.length - 1].time : "10 May, 10:21 PM",
      isBlacklisted: this.blacklist.has(query),
      blacklistReason: this.blacklist.has(query) ? "Stolen Vehicle / Flagged by Law Enforcement" : "",
    };

    const routeMetrics = {
      totalCheckpoints: enrichedHistory.length,
      totalDistanceKm: Number(totalDist.toFixed(1)),
      startLocation: enrichedHistory[0]?.location || "City Perimeter",
      startCamera: enrichedHistory[0]?.cameraName || "C-01",
      lastLocation: enrichedHistory[enrichedHistory.length - 1]?.location || "City Outskirts",
      lastCamera: enrichedHistory[enrichedHistory.length - 1]?.cameraName || "C-42",
      camerasVisited: Array.from(new Set(enrichedHistory.map((h) => h.camera))),
      status: enrichedHistory[enrichedHistory.length - 1]?.event === "Exit" ? "Exited City Area" : "Active In City",
    };

    return {
      query,
      profile,
      history: enrichedHistory,
      route: routeCoordinates,
      routeMetrics,
    };
  }

  scanCctvFootages(plateQuery) {
    const query = (plateQuery || "GJ01AB1234").trim().toUpperCase();
    const tracking = this.getTracking(query);
    const camerasScanned = this.cameraDetails.map((c) => ({
      cameraId: c.id,
      name: c.name,
      coords: c.coords,
      status: c.status,
      footageStatus: "Analyzed",
      detected: tracking.history.some((h) => h.camera === c.id || h.camera.includes(c.id)),
      timestamp: tracking.history.find((h) => h.camera === c.id || h.camera.includes(c.id))?.time || null,
    }));

    const detectionsFound = camerasScanned.filter((c) => c.detected);

    return {
      success: true,
      query,
      totalCamerasScanned: camerasScanned.length,
      detectionsFoundCount: detectionsFound.length,
      camerasScanned,
      route: tracking.route,
      routeMetrics: tracking.routeMetrics,
      profile: tracking.profile,
      history: tracking.history,
    };
  }

  getAnalytics() {
    return this.analytics;
  }

  ingestDetection(detection) {
    const plate = (detection.plate_text || "").trim().toUpperCase();
    const camera = detection.camera_id || "C-01";
    const vehicleType = detection.vehicle_type || "car";
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const fullTimeStr = `10 May ${nowTime}`;

    // Increment raw vehicle counter
    this.kpis.rawVehicleCount += 1;
    this.kpis.vehicles = (this.kpis.rawVehicleCount / 1000000).toFixed(1) + "M";

    // Add to tracking history
    const nextId = this.trackingHistory.length
      ? Math.max(...this.trackingHistory.map((h) => h.id)) + 1
      : 1;

    const trackingRecord = {
      id: nextId,
      plate: plate,
      time: fullTimeStr,
      camera: camera,
      location: camera.includes("Shahibaug") ? "Shahibaug" : "City Zone",
      event: "In Transit",
    };
    this.trackingHistory.push(trackingRecord);

    // Update vehicle profile
    if (plate) {
      if (!this.vehicleProfiles[plate]) {
        this.vehicleProfiles[plate] = {
          plate: plate,
          model: `Detected ${vehicleType.charAt(0).toUpperCase() + vehicleType.slice(1)}`,
          type: vehicleType,
          firstSeen: fullTimeStr,
          lastSeen: fullTimeStr,
          isBlacklisted: this.blacklist.has(plate),
        };
      } else {
        this.vehicleProfiles[plate].lastSeen = fullTimeStr;
      }

      // Check blacklist
      if (this.blacklist.has(plate)) {
        this.addAlert({
          type: "Blacklisted Vehicle",
          plate: plate,
          location: "Detection Point",
          camera: camera,
          severity: "Critical",
          status: "New",
        });
      }
    }

    return {
      success: true,
      detection,
      trackingRecord,
    };
  }

  // ==========================================
  // Missing Persons Store Methods
  // ==========================================
  getMissingPersons() {
    return this.missingPersons;
  }

  addMissingPerson(data) {
    const newPerson = {
      id: `mp-${Date.now()}`,
      caseId: data.caseId || `CASE-MP-${Math.floor(1000 + Math.random() * 9000)}`,
      name: data.name.trim(),
      age: Number(data.age) || 20,
      gender: data.gender || 'Unknown',
      photoUrl: data.photoUrl || '',
      faceCropUrl: data.faceCropUrl || data.photoUrl || '',
      faceEmbedding: data.faceEmbedding || Array.from({ length: 128 }, () => (Math.random() - 0.5) * 0.1),
      lastKnownLocation: data.lastKnownLocation || 'C-01 SG Highway',
      lastSeenDate: data.lastSeenDate || new Date().toLocaleString('en-IN'),
      contactNumber: data.contactNumber || '',
      caseNotes: data.caseNotes || '',
      status: 'SEARCHING',
      sightings: data.sightings || []
    };
    this.missingPersons.unshift(newPerson);
    this.saveToFile('missing_persons.json', this.missingPersons);
    return newPerson;
  }

  updateMissingPersonStatus(id, status) {
    const person = this.missingPersons.find((p) => p.id === id || p.caseId === id);
    if (person) {
      person.status = status;
      this.saveToFile('missing_persons.json', this.missingPersons);
      return person;
    }
    return null;
  }

  updateMissingPerson(id, data) {
    const clean = String(id || '').toLowerCase().trim();
    const index = this.missingPersons.findIndex(
      (p) =>
        (p.id && p.id.toLowerCase() === clean) ||
        (p.caseId && p.caseId.toLowerCase() === clean) ||
        (p._id && String(p._id).toLowerCase() === clean)
    );
    if (index === -1) return null;

    const existing = this.missingPersons[index];
    const updated = {
      ...existing,
      ...data,
      age: data.age !== undefined ? Number(data.age) || existing.age : existing.age,
      updatedAt: new Date().toISOString(),
    };
    this.missingPersons[index] = updated;
    this.saveToFile('missing_persons.json', this.missingPersons);
    return updated;
  }

  deleteMissingPerson(id) {
    const clean = String(id || '').toLowerCase().trim();
    const initialLen = this.missingPersons.length;
    this.missingPersons = this.missingPersons.filter(
      (p) =>
        !(
          (p.id && p.id.toLowerCase() === clean) ||
          (p.caseId && p.caseId.toLowerCase() === clean) ||
          (p._id && String(p._id).toLowerCase() === clean)
        )
    );
    const deleted = this.missingPersons.length < initialLen;
    if (deleted) {
      this.saveToFile('missing_persons.json', this.missingPersons);
    }
    return deleted;
  }

  scanCctvForMissingPerson(personId) {
    const clean = String(personId || '').toLowerCase().trim();
    const person = this.missingPersons.find(
      (p) =>
        (p.id && p.id.toLowerCase() === clean) ||
        (p.caseId && p.caseId.toLowerCase() === clean) ||
        (p._id && String(p._id).toLowerCase() === clean) ||
        (p.caseId && p.caseId.toLowerCase().includes(clean)) ||
        (p.name && p.name.toLowerCase().includes(clean))
    );
    if (!person) {
      return { success: false, error: 'Person not found' };
    }

    // Dynamically match CCTV camera from person's lastKnownLocation or sector
    const loc = String(person.lastKnownLocation || '').toLowerCase().trim();
    const targetCam = this.cameraDetails.find(
      (c) =>
        (c.id && loc.includes(c.id.toLowerCase())) ||
        (c.name && (loc.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(loc))) ||
        (c.zone && loc.includes(c.zone.toLowerCase()))
    ) || this.cameraDetails[Math.floor(Math.random() * this.cameraDetails.length)];

    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const confidence = 0.89 + Math.random() * 0.08; // 89% to 97% confidence

    const newSighting = {
      cameraId: targetCam.id,
      cameraName: targetCam.name,
      location: targetCam.zone || targetCam.name,
      confidence: Number(confidence.toFixed(2)),
      timestamp: `Today ${nowStr}`,
      cctvCropUrl: person.faceCropUrl || person.photoUrl,
      status: 'CONFIRMED SIGHTING'
    };

    person.sightings.unshift(newSighting);
    this.saveToFile('missing_persons.json', this.missingPersons);

    // Auto-generate a Critical Alert for the operator
    const alertRecord = {
      id: Date.now(),
      time: nowStr,
      type: "MISSING PERSON LOCATED",
      plate: person.name.toUpperCase(),
      location: targetCam.zone || targetCam.name,
      camera: targetCam.id,
      severity: "Critical",
      status: "New",
      details: {
        personId: person.id,
        caseId: person.caseId,
        confidencePct: Math.round(confidence * 100),
        cctvCropUrl: newSighting.cctvCropUrl
      }
    };
    this.addAlert(alertRecord);

    const camerasScanned = this.cameraDetails.map((c) => ({
      cameraId: c.id,
      name: c.name,
      coords: c.coords,
      status: c.status,
      footageStatus: "Analyzed",
      detected: c.id === targetCam.id,
      timestamp: c.id === targetCam.id ? `Today ${nowStr}` : null,
      confidence: c.id === targetCam.id ? Number((confidence * 100).toFixed(0)) : 0
    }));

    return {
      success: true,
      person,
      sighting: newSighting,
      matchedCamera: targetCam,
      alert: alertRecord,
      camerasScanned,
      totalCamerasScanned: camerasScanned.length
    };
  }
}

export const store = new CityTrackStore();
