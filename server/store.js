// In-memory data store with live state management for CityTrack AI
import { hashPassword } from './auth.js';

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
    ];

    this.cameraDetails = [
      { id: "C-01", name: "C-01 SG Highway", status: "Online", coords: [23.0450, 72.5200], condition: "Fluid", color: "#0D9488" },
      { id: "C-02", name: "C-02 Prahladnagar", status: "Online", coords: [23.0120, 72.5100], condition: "Fluid", color: "#0D9488" },
      { id: "C-06", name: "C-06 Vastrapur", status: "Online", coords: [23.0350, 72.5300], condition: "Moderate", color: "#D97706" },
      { id: "C-42", name: "C-42 Shahibaug", status: "Online", coords: [23.0600, 72.5900], condition: "Congested", color: "#E11D48" },
    ];

    this.trackingHistory = [
      { id: 1, plate: "GJ01AB1234", time: "10 May 08:15 AM", camera: "C-12", location: "Vastrapur", event: "Entry" },
      { id: 2, plate: "GJ01AB1234", time: "10 May 08:42 AM", camera: "C-18", location: "Prahladnagar", event: "In Transit" },
      { id: 3, plate: "GJ01AB1234", time: "10 May 09:17 AM", camera: "C-27", location: "Ellisbridge", event: "In Transit" },
      { id: 4, plate: "GJ01AB1234", time: "10 May 09:56 AM", camera: "C-33", location: "Kalupur", event: "In Transit" },
      { id: 5, plate: "GJ01AB1234", time: "10 May 10:21 PM", camera: "C-42", location: "Shahibaug", event: "Exit" },
    ];

    this.vehicleProfiles = {
      "GJ01AB1234": {
        plate: "GJ01AB1234",
        model: "White Hyundai Creta",
        type: "car",
        firstSeen: "10 May, 08:15 AM",
        lastSeen: "10 May, 10:21 PM",
        isBlacklisted: true,
      },
      "GJ05CD5678": {
        plate: "GJ05CD5678",
        model: "Black Honda City",
        type: "car",
        firstSeen: "10 May, 07:30 AM",
        lastSeen: "10 May, 09:56 PM",
        isBlacklisted: false,
      },
      "GJ03EF9012": {
        plate: "GJ03EF9012",
        model: "Red Maruti Swift",
        type: "car",
        firstSeen: "10 May, 09:00 AM",
        lastSeen: "10 May, 09:41 PM",
        isBlacklisted: false,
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

    // Initial VIP Movements
    const now = new Date();
    const plusTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const plusFourHours = new Date(now.getTime() + 4 * 60 * 60 * 1000);
    const plusSixHours = new Date(now.getTime() + 6 * 60 * 60 * 1000);
    const minusTwoHours = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const minusOneHour = new Date(now.getTime() - 1 * 60 * 60 * 1000);

    this.vipMovements = [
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
    return updated;
  }

  deleteVipMovement(id) {
    const initialLen = this.vipMovements.length;
    this.vipMovements = this.vipMovements.filter((m) => m.id !== id && String(m._id) !== String(id));
    return this.vipMovements.length < initialLen;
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
    return {
      cameraNames: this.cameras,
      details: this.cameraDetails,
      stats: {
        total: 524,
        online: 487,
        offline: 37,
      },
    };
  }

  getTracking(plateQuery) {
    const query = (plateQuery || "GJ01AB1234").trim().toUpperCase();
    const history = this.trackingHistory.filter(
      (h) => !h.plate || h.plate.toUpperCase() === query
    );

    const profile = this.vehicleProfiles[query] || {
      plate: query,
      model: "Unknown Vehicle",
      type: "car",
      firstSeen: history.length ? history[0].time : "Just now",
      lastSeen: history.length ? history[history.length - 1].time : "Just now",
      isBlacklisted: this.blacklist.has(query),
    };

    return {
      query,
      profile,
      history: history.length ? history : this.trackingHistory,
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
}

export const store = new CityTrackStore();
