import React from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export default function MapView({ height = "100%", route = null, cameras = null }) {
  const pins = cameras?.length ? cameras.map((camera) => ({
    coords: camera.coords,
    name: `${camera.name} (${camera.condition || camera.status})`,
    color: camera.color || (camera.status === 'Online' ? '#0D9488' : '#E11D48'),
  })) : [
    { coords: [23.0450, 72.5200], name: "C-01 SG Highway (Fluid)", color: "#0D9488" },
    { coords: [23.0120, 72.5100], name: "C-02 Prahladnagar (Fluid)", color: "#0D9488" },
    { coords: [23.0600, 72.5900], name: "C-42 Shahibaug (Congested)", color: "#E11D48" },
    { coords: [23.0350, 72.5300], name: "C-06 Vastrapur (Moderate)", color: "#D97706" },
  ];

  return (
    <div style={{ width: '100%', height: height, minHeight: '100%', position: 'relative' }}>
      <MapContainer 
        center={[23.0338, 72.5850]} 
        zoom={12} 
        zoomControl={false} 
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#F8FAFC' }}
      >
        <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
        {pins.map((pin, i) => (
          <CircleMarker 
            key={i} 
            center={pin.coords} 
            pathOptions={{ color: '#ffffff', fillColor: pin.color, fillOpacity: 1, weight: 3 }}
            radius={7}
          >
            <Popup><b>{pin.name}</b></Popup>
          </CircleMarker>
        ))}
        {route && <Polyline positions={route} pathOptions={{ color: '#4F46E5', weight: 4, dashArray: '6, 6' }} />}
      </MapContainer>
    </div>
  );
}