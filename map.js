window.appMaps = {};

document.addEventListener("DOMContentLoaded", () => {
  // 1. Overview Map (Ahmedabad)
  if (document.getElementById('map')) {
    const mainMap = L.map('map', { zoomControl: false }).setView([23.0338, 72.5850], 13);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 19,
      subdomains: 'abcd'
    }).addTo(mainMap);
    L.control.zoom({ position: 'topright' }).addTo(mainMap);

    const cameraIcon = L.divIcon({
      className: 'custom-map-pin',
      html: `<div style="background:#10B981; width:10px; height:10px; border-radius:50%; border:2px solid #fff; box-shadow: 0 0 6px #10B981;"></div>`,
      iconSize: [12, 12]
    });

    const hotspotIcon = L.divIcon({
      className: 'custom-map-pin',
      html: `<div style="background:#EF4444; width:12px; height:12px; border-radius:50%; border:2px solid #fff; box-shadow: 0 0 8px #EF4444;"></div>`,
      iconSize: [14, 14]
    });

    const locations = [
      { name: "C-01 SG Highway", coords: [23.0450, 72.5200], icon: cameraIcon },
      { name: "C-02 Prahladnagar", coords: [23.0120, 72.5100], icon: cameraIcon },
      { name: "C-42 Shahibaug", coords: [23.0600, 72.5900], icon: hotspotIcon },
      { name: "C-06 Vastrapur", coords: [23.0350, 72.5300], icon: cameraIcon },
      { name: "C-08 Naroda Road", coords: [23.0700, 72.6300], icon: cameraIcon }
    ];

    locations.forEach(loc => {
      L.marker(loc.coords, { icon: loc.icon }).bindPopup(`<b>${loc.name}</b>`).addTo(mainMap);
    });

    window.appMaps.mainMap = mainMap;
  }

  // 2. Tracking Map
  if (document.getElementById('trackingMap')) {
    const trackingMap = L.map('trackingMap', { zoomControl: false }).setView([23.0338, 72.5850], 12);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png').addTo(trackingMap);

    const routePoints = [
      [23.0350, 72.5300],
      [23.0120, 72.5100],
      [23.0240, 72.5700],
      [23.0600, 72.5900]
    ];
    L.polyline(routePoints, { color: '#6366F1', weight: 3, dashArray: '6, 6' }).addTo(trackingMap);
    trackingMap.fitBounds(routePoints);
    window.appMaps.trackingMap = trackingMap;
  }

  // 3. Camera Network Map
  if (document.getElementById('networkMap')) {
    const networkMap = L.map('networkMap', { zoomControl: false }).setView([23.0338, 72.5850], 12);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png').addTo(networkMap);
    window.appMaps.networkMap = networkMap;
  }
});