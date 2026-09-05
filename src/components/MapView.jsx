import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Tooltip, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Dynamic map controller to pan/fit bounds to route or active checkpoint
function MapBoundsController({ route, activeCoords }) {
  const map = useMap();

  useEffect(() => {
    if (activeCoords && Array.isArray(activeCoords) && activeCoords.length === 2) {
      map.flyTo(activeCoords, Math.max(map.getZoom(), 14), { duration: 0.6 });
    } else if (route && route.length > 1) {
      try {
        const bounds = L.latLngBounds(route);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      } catch (err) {
        // Fallback silently if bounds are invalid
      }
    } else if (route && route.length === 1) {
      map.flyTo(route[0], 14, { duration: 0.6 });
    }
  }, [route, activeCoords, map]);

  return null;
}

// Custom DivIcon generator for numbered route checkpoints with tactical cyber styling
const createCheckpointIcon = (step, isFirst, isLast, isActive) => {
  const bg = isActive
    ? '#ffb700'
    : isFirst
    ? '#00ff66'
    : isLast
    ? '#ff0055'
    : '#00f0ff';

  const textColor = isFirst || isActive || isLast ? '#030712' : '#030712';
  const size = isActive ? 34 : 26;
  const glow = isActive
    ? '0 0 0 6px rgba(255, 183, 0, 0.45), 0 0 15px #ffb700'
    : isFirst
    ? '0 0 0 4px rgba(0, 255, 102, 0.35), 0 0 10px #00ff66'
    : isLast
    ? '0 0 0 4px rgba(255, 0, 85, 0.35), 0 0 10px #ff0055'
    : '0 0 0 3px rgba(0, 240, 255, 0.3), 0 0 8px #00f0ff';

  return L.divIcon({
    className: 'citytrack-route-pin',
    html: `
      <div style="
        background: ${bg};
        color: ${textColor};
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: ${isActive ? '13px' : '11px'};
        font-family: 'JetBrains Mono', monospace;
        border: 2px solid #ffffff;
        box-shadow: ${glow};
        cursor: pointer;
        transition: all 0.25s ease;
      ">
        ${step}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

export default function MapView({
  height = '100%',
  route = null,
  waypoints = null,
  cameras = null,
  activeWaypointIndex = null,
  onSelectWaypoint = null,
}) {
  const getCyberPinColor = (status, condition) => {
    if (condition === 'Congested' || status === 'Offline') return '#ff0055';
    if (condition === 'Moderate') return '#ffb700';
    return '#00ff66';
  };

  const generalPins = useMemo(() => {
    if (cameras?.length) {
      return cameras.map((camera) => ({
        id: camera.id,
        coords: camera.coords,
        name: `${camera.name} [${camera.condition || camera.status || 'ACTIVE'}]`,
        color: getCyberPinColor(camera.status, camera.condition),
        status: camera.status,
      }));
    }
    return [
      { coords: [23.0450, 72.5200], name: 'C-01 SG Highway [FLUID]', color: '#00ff66' },
      { coords: [23.0120, 72.5100], name: 'C-02 Prahladnagar [FLUID]', color: '#00ff66' },
      { coords: [23.0600, 72.5900], name: 'C-42 Shahibaug [CONGESTED]', color: '#ff0055' },
      { coords: [23.0350, 72.5300], name: 'C-06 Vastrapur [MODERATE]', color: '#ffb700' },
      { coords: [23.0380, 72.5280], name: 'C-12 Vastrapur Lake [FLUID]', color: '#00ff66' },
      { coords: [23.0140, 72.5080], name: 'C-18 Prahladnagar Garden [FLUID]', color: '#00ff66' },
      { coords: [23.0220, 72.5710], name: 'C-27 Ellisbridge [FLUID]', color: '#00ff66' },
      { coords: [23.0270, 72.6010], name: 'C-33 Kalupur Station [MODERATE]', color: '#ffb700' },
    ];
  }, [cameras]);

  const activeCoords = useMemo(() => {
    if (activeWaypointIndex !== null && waypoints?.[activeWaypointIndex]?.coords) {
      return waypoints[activeWaypointIndex].coords;
    }
    return null;
  }, [activeWaypointIndex, waypoints]);

  const initialCenter = route?.length ? route[0] : [23.0338, 72.5450];

  return (
    <div style={{ width: '100%', height: height, minHeight: '100%', position: 'relative' }}>
      <MapContainer
        center={initialCenter}
        zoom={12}
        zoomControl={true}
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#050811' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        <MapBoundsController route={route} activeCoords={activeCoords} />

        {/* Static Camera Network Pins */}
        {(!waypoints || waypoints.length === 0) &&
          generalPins.map((pin, i) => (
            <React.Fragment key={`camera-${pin.id || i}`}>
              {/* Outer radar pulse ring */}
              <CircleMarker
                center={pin.coords}
                pathOptions={{ color: pin.color, fillColor: pin.color, fillOpacity: 0.15, weight: 1 }}
                radius={14}
              />
              {/* Inner tactical pin */}
              <CircleMarker
                center={pin.coords}
                pathOptions={{
                  color: '#050811',
                  fillColor: pin.color,
                  fillOpacity: 1,
                  weight: 2,
                }}
                radius={6}
              >
                <Popup>
                  <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#0f172a' }}>
                    <b>{pin.name}</b>
                    <div style={{ color: '#64748b', marginTop: '3px' }}>
                      Status: <span style={{ color: pin.color, fontWeight: 700 }}>{pin.status || 'ACTIVE'}</span>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            </React.Fragment>
          ))}

        {/* Reconstructed Multi-CCTV Route Lines */}
        {route && route.length > 1 && (
          <>
            {/* Outer neon cyan trajectory aura */}
            <Polyline
              positions={route}
              pathOptions={{
                color: '#00f0ff',
                weight: 8,
                opacity: 0.3,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            {/* Inner dashed tactical polyline */}
            <Polyline
              positions={route}
              pathOptions={{
                color: '#00f0ff',
                weight: 4,
                dashArray: '8, 8',
                opacity: 0.95,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
          </>
        )}

        {/* Sequential Numbered Checkpoints on the Reconstructed Route */}
        {waypoints &&
          waypoints.map((wp, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === waypoints.length - 1;
            const isActive = activeWaypointIndex === idx;

            return (
              <Marker
                key={`waypoint-${wp.id || idx}`}
                position={wp.coords}
                icon={createCheckpointIcon(idx + 1, isFirst, isLast, isActive)}
                eventHandlers={{
                  click: () => onSelectWaypoint && onSelectWaypoint(idx),
                }}
              >
                <Tooltip direction="top" offset={[0, -16]} opacity={0.95} permanent={isActive}>
                  <span style={{ fontSize: '11px', fontWeight: 700, fontFamily: 'monospace' }}>
                    #{idx + 1} {wp.camera} — {wp.time}
                  </span>
                </Tooltip>
                <Popup>
                  <div style={{ minWidth: '200px', fontSize: '12px', color: '#0f172a', fontFamily: 'monospace' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span
                        style={{
                          background: isFirst ? '#00ff66' : isLast ? '#ff0055' : '#00f0ff',
                          color: '#030712',
                          padding: '2px 7px',
                          borderRadius: '4px',
                          fontWeight: '800',
                          fontSize: '10px',
                        }}
                      >
                        CHECKPOINT #{idx + 1} ({isFirst ? 'ENTRY' : isLast ? 'EXIT' : 'TRANSIT'})
                      </span>
                      <span style={{ color: '#64748b', fontSize: '11px' }}>{wp.time}</span>
                    </div>

                    <div style={{ fontWeight: '800', fontSize: '13px', color: '#0f172a' }}>
                      {wp.cameraName || wp.camera}
                    </div>

                    <div style={{ color: '#475569', marginTop: '3px' }}>
                      📍 <b>{wp.location}</b>
                    </div>

                    <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #cbd5e1', display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
                      <span>DETECTION CONF:</span>
                      <b style={{ color: '#059669' }}>{Math.round((wp.confidence || 0.94) * 100)}%</b>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>

      {/* Tactical HUD Map Coordinate Tag */}
      <div style={{
        position: 'absolute',
        top: 10,
        left: 10,
        zIndex: 1000,
        background: 'rgba(5, 8, 17, 0.88)',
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