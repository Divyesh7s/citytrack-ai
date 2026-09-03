import React from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export default function MapView({ height = "100%", route = null, cameras = null }) {
  const getCyberPinColor = (status, condition) => {
    if (condition === 'Congested' || status === 'Offline') return '#ff0055';
    if (condition === 'Moderate') return '#ffb700';
    return '#00ff66';
  };

  const pins = cameras?.length ? cameras.map((camera) => ({
    coords: camera.coords,
    name: `${camera.name} [${camera.condition || camera.status || 'ACTIVE'}]`,
    color: getCyberPinColor(camera.status, camera.condition),
  })) : [
    { coords: [23.0450, 72.5200], name: "C-01 SG Highway [FLUID]", color: "#00ff66" },
    { coords: [23.0120, 72.5100], name: "C-02 Prahladnagar [FLUID]", color: "#00ff66" },
    { coords: [23.0600, 72.5900], name: "C-42 Shahibaug [CONGESTED]", color: "#ff0055" },
    { coords: [23.0350, 72.5300], name: "C-06 Vastrapur [MODERATE]", color: "#ffb700" },
  ];

  return (
    <div style={{ width: '100%', height: height, minHeight: '100%', position: 'relative' }}>
      <MapContainer 
        center={[23.0338, 72.5850]} 
        zoom={12} 
        zoomControl={false} 
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#050811' }}
      >
        <TileLayer 
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" 
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
        />
        {pins.map((pin, i) => (
          <React.Fragment key={i}>
            {/* Outer radar pulse ring */}
            <CircleMarker 
              center={pin.coords} 
              pathOptions={{ color: pin.color, fillColor: pin.color, fillOpacity: 0.15, weight: 1 }}
              radius={14}
            />
            {/* Inner tactical pin */}
            <CircleMarker 
              center={pin.coords} 
              pathOptions={{ color: '#050811', fillColor: pin.color, fillOpacity: 1, weight: 2 }}
              radius={6}
            >
              <Popup>
                <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#0f172a' }}>
                  <b>{pin.name}</b>
                  <div style={{ fontSize: '10px', color: '#64748b' }}>GPS: {pin.coords[0].toFixed(4)}, {pin.coords[1].toFixed(4)}</div>
                </div>
              </Popup>
            </CircleMarker>
          </React.Fragment>
        ))}
        {route && (
          <Polyline 
            positions={route} 
            pathOptions={{ color: '#00f0ff', weight: 4, dashArray: '6, 8' }} 
          />
        )}
      </MapContainer>
      {/* Tactical HUD Map Coordinate Tag */}
      <div style={{
        position: 'absolute',
        top: 10,
        left: 10,
        zIndex: 1000,
        background: 'rgba(5, 8, 17, 0.85)',
        border: '1px solid rgba(0, 240, 255, 0.3)',
        borderRadius: '4px',
        padding: '4px 8px',
        fontSize: '10px',
        color: '#00f0ff',
        fontFamily: 'monospace',
        letterSpacing: '1px',
        pointerEvents: 'none'
      }}>
        SECTOR: 23.0338°N // 72.5850°E
      </div>
    </div>
  );
}