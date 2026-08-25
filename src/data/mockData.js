export const mockData = {
  kpis: {
    cameras: 524,
    vehicles: "1.2M",
    speed: "42 km/h",
    density: "68%"
  },
  alerts: [
    { id: 1, time: "10:21 PM", type: "Blacklisted Vehicle", plate: "GJ01AB1234", location: "Shahibaug, Ahmedabad", camera: "C-42", severity: "Critical", status: "New" },
    { id: 2, time: "09:56 PM", type: "Suspicious Route", plate: "GJ05CD5678", location: "Multiple Restricted Zones", camera: "C-18", severity: "High", status: "New" },
    { id: 3, time: "09:41 PM", type: "Wrong Way Detected", plate: "GJ03EF9012", location: "SG Highway", camera: "C-07", severity: "Medium", status: "Acknowledged" },
    { id: 4, time: "09:32 PM", type: "Traffic Congestion", plate: "High Density", location: "Prahladnagar", camera: "C-21", severity: "Medium", status: "New" }
  ],
  cameras: [
    "C-01 SG Highway", "C-02 Prahladnagar", "C-03 Shivranjani",
    "C-04 Satellite", "C-05 Bopal", "C-06 Vastrapur",
    "C-07 Iscon Cross Road", "C-08 Naroda Road", "C-09 Maninagar"
  ],
  trackingHistory: [
    { id: 1, time: "10 May 08:15 AM", camera: "C-12", location: "Vastrapur", event: "Entry" },
    { id: 2, time: "10 May 08:42 AM", camera: "C-18", location: "Prahladnagar", event: "In Transit" },
    { id: 3, time: "10 May 09:17 AM", camera: "C-27", location: "Ellisbridge", event: "In Transit" },
    { id: 4, time: "10 May 09:56 AM", camera: "C-33", location: "Kalupur", event: "In Transit" },
    { id: 5, time: "10 May 10:21 PM", camera: "C-42", location: "Shahibaug", event: "Exit" }
  ]
};