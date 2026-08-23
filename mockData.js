// Centralized mock data for dynamic queries, demo actions, or API simulation
window.CityTrackData = {
  kpis: {
    totalCameras: 524,
    vehiclesToday: "1.2M",
    avgSpeed: 42,
    trafficDensity: 68
  },

  vehicles: [
    {
      plate: "GJ01AB1234",
      model: "White Hyundai Creta",
      status: "Blacklisted",
      firstSeen: "10 May 2025, 08:15 AM",
      lastSeen: "10 May 2025, 10:21 PM",
      totalTime: "2h 06m",
      history: [
        { id: 1, time: "08:15 AM", camera: "C-12", location: "Vastrapur", event: "Entry" },
        { id: 2, time: "08:42 AM", camera: "C-18", location: "Prahladnagar", event: "In Transit" },
        { id: 3, time: "09:17 AM", camera: "C-27", location: "Ellisbridge", event: "In Transit" },
        { id: 4, time: "09:56 AM", camera: "C-33", location: "Kalupur", event: "In Transit" },
        { id: 5, time: "10:21 PM", camera: "C-42", location: "Shahibaug", event: "Exit" }
      ]
    },
    {
      plate: "GJ05CD5678",
      model: "Black Mahindra Thar",
      status: "Suspicious Route",
      firstSeen: "10 May 2025, 09:10 PM",
      lastSeen: "10 May 2025, 09:56 PM",
      totalTime: "0h 46m",
      history: [
        { id: 1, time: "09:10 PM", camera: "C-05", location: "Bopal", event: "Entry" },
        { id: 2, time: "09:56 PM", camera: "C-33", location: "Kalupur", event: "Restricted Zone Entry" }
      ]
    }
  ],

  cameras: [
    { id: "C-01", name: "SG Highway", status: "Online", zone: "West", ip: "192.168.1.101" },
    { id: "C-02", name: "Prahladnagar", status: "Online", zone: "South-West", ip: "192.168.1.102" },
    { id: "C-03", name: "Shivranjani", status: "Online", zone: "West", ip: "192.168.1.103" },
    { id: "C-04", name: "Satellite", status: "Online", zone: "West", ip: "192.168.1.104" },
    { id: "C-05", name: "Bopal", status: "Online", zone: "West", ip: "192.168.1.105" },
    { id: "C-06", name: "Vastrapur", status: "Online", zone: "West", ip: "192.168.1.106" },
    { id: "C-07", name: "Iscon Cross Road", status: "Online", zone: "West", ip: "192.168.1.107" },
    { id: "C-08", name: "Naroda Road", status: "Online", zone: "North-East", ip: "192.168.1.108" },
    { id: "C-09", name: "Maninagar", status: "Online", zone: "South", ip: "192.168.1.109" },
    { id: "C-42", name: "Shahibaug", status: "Online", zone: "North", ip: "192.168.1.142" }
  ],

  alerts: [
    { time: "10:21 PM", type: "Blacklisted Vehicle", plate: "GJ01AB1234", location: "Shahibaug", camera: "C-42", severity: "Critical", status: "New" },
    { time: "09:56 PM", type: "Suspicious Route", plate: "GJ05CD5678", location: "Kalupur", camera: "C-33", severity: "High", status: "New" },
    { time: "09:41 PM", type: "Wrong Way Detected", plate: "GJ03EF9012", location: "SG Highway", camera: "C-07", severity: "Medium", status: "Acknowledged" },
    { time: "09:32 PM", type: "Traffic Congestion", plate: "High Density", location: "Prahladnagar", camera: "C-21", severity: "Medium", status: "New" },
    { time: "09:15 PM", type: "Stopped Vehicle", plate: "GJ02HL7788", location: "Vastrapur", camera: "C-12", severity: "Low", status: "Resolved" }
  ]
};