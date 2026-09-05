import React from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, Polyline, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

// Component to handle map clicks for coordinate selection
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick([e.latlng.lat, e.latlng.lng]);
      }
    },
  });
  return null;
}

export default function MapView({ 
  height = "100%", 
  route = null,
  recommendedRoute = null,
  alternativeRoutes = [],
  vipRoutes = [],
  startPoint = null,
  destPoint = null,
  pins = null,
  onMapClick = null,
  center = [23.0338, 72.5850],
  zoom = 12
}) {
  const defaultPins = [
    { coords: [23.0450, 72.5200], name: "C-01 SG Highway (Fluid)", color: "#0D9488" },
    { coords: [23.0120, 72.5100], name: "C-02 Prahladnagar (Fluid)", color: "#0D9488" },
    { coords: [23.0600, 72.5900], name: "C-42 Shahibaug (Congested)", color: "#E11D48" },
    { coords: [23.0350, 72.5300], name: "C-06 Vastrapur (Moderate)", color: "#D97706" },
  ];

  const mapPins = pins || defaultPins;

  return (
    <div style={{ width: '100%', height: height, minHeight: '100%', position: 'relative' }}>
      <MapContainer 
        center={center} 
        zoom={zoom} 
        zoomControl={true} 
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#0F172A' }}
      >
        <TileLayer 
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" 
          attribution="&copy; OpenStreetMap &copy; CARTO"
        />

        {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

        {/* 1. Base Pins / Cameras */}
        {mapPins.map((pin, i) => (
          <CircleMarker 
            key={`pin-${i}`} 
            center={pin.coords} 
            pathOptions={{ color: '#ffffff', fillColor: pin.color || '#0D9488', fillOpacity: 1, weight: 2 }}
            radius={pin.radius || 6}
          >
            <Popup>
              <div style={{ color: '#0F172A', fontSize: 12 }}>
                <b>{pin.name}</b>
                {pin.detail && <div style={{ fontSize: 11, marginTop: 4 }}>{pin.detail}</div>}
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* 2. Active VIP Movement Corridors (Crimson Red with warning halo) */}
        {vipRoutes && vipRoutes.map((vip, idx) => (
          <React.Fragment key={`vip-${vip.id || idx}`}>
            {vip.routeCoords && vip.routeCoords.length > 1 && (
              <>
                {/* Outer corridor glow */}
                <Polyline 
                  positions={vip.routeCoords} 
                  pathOptions={{ color: '#E11D48', weight: 10, opacity: 0.35 }} 
                />
                {/* Core route line */}
                <Polyline 
                  positions={vip.routeCoords} 
                  pathOptions={{ color: '#BE123C', weight: 4, opacity: 0.95 }} 
                />
              </>
            )}
            {/* VIP Convoy Waypoints */}
            {vip.routeCoords && vip.routeCoords.map((coord, cIdx) => (
              <CircleMarker 
                key={`vip-pt-${idx}-${cIdx}`}
                center={coord}
                pathOptions={{ color: '#FFF', fillColor: '#E11D48', fillOpacity: 1, weight: 2 }}
                radius={5}
              >
                <Popup>
                  <div style={{ color: '#0F172A', fontSize: 12 }}>
                    <b style={{ color: '#E11D48' }}>🛡️ {vip.name || 'Active VIP Corridor'}</b>
                    <div>VIP: {vip.vipName}</div>
                    <div>Status: {vip.status} ({vip.priority} Priority)</div>
                    <div>Roads: {(vip.affectedRoads || []).join(', ')}</div>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </React.Fragment>
        ))}

        {/* 3. Alternative Routes (Dashed Indigo) */}
        {alternativeRoutes && alternativeRoutes.map((alt, i) => (
          <Polyline 
            key={`alt-${alt.id || i}`} 
            positions={alt.coordinates || alt} 
            pathOptions={{ 
              color: alt.isVipAffected ? '#F59E0B' : '#6366F1', 
              weight: 4, 
              dashArray: '6, 8',
              opacity: 0.85 
            }} 
          />
        ))}

        {/* 4. Single Legacy Route (if passed) */}
        {route && (
          <Polyline 
            positions={route} 
            pathOptions={{ color: '#4F46E5', weight: 4, dashArray: '6, 6' }} 
          />
        )}

        {/* 5. Recommended Route (Glowing Teal / Green) */}
        {recommendedRoute && recommendedRoute.coordinates && (
          <>
            <Polyline 
              positions={recommendedRoute.coordinates} 
              pathOptions={{ color: '#10B981', weight: 8, opacity: 0.3 }} 
            />
            <Polyline 
              positions={recommendedRoute.coordinates} 
              pathOptions={{ color: '#059669', weight: 5, opacity: 1 }} 
            />
          </>
        )}

        {/* 6. Start / Origin Point (Ambulance Pickup) */}
        {startPoint && startPoint.coords && (
          <CircleMarker 
            center={startPoint.coords} 
            pathOptions={{ color: '#ffffff', fillColor: '#10B981', fillOpacity: 1, weight: 3 }}
            radius={9}
          >
            <Popup>
              <div style={{ color: '#0F172A', fontSize: 12 }}>
                <b style={{ color: '#059669' }}>🚑 Ambulance Origin</b>
                <div>{startPoint.name || 'Start Location'}</div>
              </div>
            </Popup>
          </CircleMarker>
        )}

        {/* 7. Destination Point (Emergency Hospital) */}
        {destPoint && destPoint.coords && (
          <CircleMarker 
            center={destPoint.coords} 
            pathOptions={{ color: '#ffffff', fillColor: '#0284C7', fillOpacity: 1, weight: 3 }}
            radius={9}
          >
            <Popup>
              <div style={{ color: '#0F172A', fontSize: 12 }}>
                <b style={{ color: '#0284C7' }}>🏥 Emergency Destination</b>
                <div>{destPoint.name || 'Destination Hospital'}</div>
              </div>
            </Popup>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}