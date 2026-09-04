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

// Custom DivIcon generator for numbered route checkpoints
const createCheckpointIcon = (step, isFirst, isLast, isActive) => {
  const bg = isActive
    ? '#F59E0B'
    : isFirst
    ? '#10B981'
    : isLast
    ? '#E11D48'
    : '#4F46E5';

  const size = isActive ? 34 : 26;
  const glow = isActive
    ? '0 0 0 6px rgba(245, 158, 11, 0.35), 0 4px 10px rgba(0,0,0,0.3)'
    : isFirst
    ? '0 0 0 4px rgba(16, 185, 129, 0.25), 0 2px 6px rgba(0,0,0,0.2)'
    : isLast
    ? '0 0 0 4px rgba(225, 29, 72, 0.25), 0 2px 6px rgba(0,0,0,0.2)'
    : '0 2px 6px rgba(0,0,0,0.25)';

  return L.divIcon({
    className: 'citytrack-route-pin',
    html: `
      <div style="
        background: ${bg};
        color: #ffffff;
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 800;
        font-size: ${isActive ? '13px' : '11px'};
        font-family: system-ui, -apple-system, sans-serif;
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
  const generalPins = useMemo(() => {
    if (cameras?.length) {
      return cameras.map((camera) => ({
        id: camera.id,
        coords: camera.coords,
        name: `${camera.name} (${camera.condition || camera.status})`,
        color: camera.color || (camera.status === 'Online' ? '#0D9488' : '#E11D48'),
        status: camera.status,
      }));
    }
    return [
      { coords: [23.0450, 72.5200], name: 'C-01 SG Highway (Fluid)', color: '#0D9488' },
      { coords: [23.0120, 72.5100], name: 'C-02 Prahladnagar (Fluid)', color: '#0D9488' },
      { coords: [23.0600, 72.5900], name: 'C-42 Shahibaug (Congested)', color: '#E11D48' },
      { coords: [23.0350, 72.5300], name: 'C-06 Vastrapur (Moderate)', color: '#D97706' },
      { coords: [23.0380, 72.5280], name: 'C-12 Vastrapur Lake (Fluid)', color: '#0D9488' },
      { coords: [23.0140, 72.5080], name: 'C-18 Prahladnagar Garden (Fluid)', color: '#0D9488' },
      { coords: [23.0220, 72.5710], name: 'C-27 Ellisbridge (Fluid)', color: '#0D9488' },
      { coords: [23.0270, 72.6010], name: 'C-33 Kalupur Station (Moderate)', color: '#D97706' },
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
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#F8FAFC' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://carto.com/">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />

        <MapBoundsController route={route} activeCoords={activeCoords} />

        {/* Static Camera Network Pins */}
        {(!waypoints || waypoints.length === 0) &&
          generalPins.map((pin, i) => (
            <CircleMarker
              key={`camera-${pin.id || i}`}
              center={pin.coords}
              pathOptions={{
                color: '#ffffff',
                fillColor: pin.color,
                fillOpacity: 0.9,
                weight: 2,
              }}
              radius={7}
            >
              <Popup>
                <div style={{ fontSize: '12px', lineHeight: '1.4' }}>
                  <b style={{ color: '#0f172a' }}>{pin.name}</b>
                  <div style={{ color: '#64748b', marginTop: '3px' }}>
                    Status: <span style={{ color: pin.color, fontWeight: 600 }}>{pin.status || 'Active'}</span>
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}

        {/* Reconstructed Multi-CCTV Route Lines */}
        {route && route.length > 1 && (
          <>
            <Polyline
              positions={route}
              pathOptions={{
                color: '#818CF8',
                weight: 8,
                opacity: 0.35,
                lineCap: 'round',
                lineJoin: 'round',
              }}
            />
            <Polyline
              positions={route}
              pathOptions={{
                color: '#4F46E5',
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
                <Tooltip direction="top" offset={[0, -14]} opacity={0.95} permanent={isActive}>
                  <span style={{ fontSize: '11px', fontWeight: 600 }}>
                    #{idx + 1} {wp.camera} — {wp.time}
                  </span>
                </Tooltip>
                <Popup>
                  <div style={{ minWidth: '180px', fontSize: '12px', color: '#1e293b' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span
                        style={{
                          background: isFirst ? '#10B981' : isLast ? '#E11D48' : '#4F46E5',
                          color: '#fff',
                          padding: '2px 7px',
                          borderRadius: '10px',
                          fontWeight: '700',
                          fontSize: '10px',
                        }}
                      >
                        Checkpoint #{idx + 1} ({isFirst ? 'ENTRY' : isLast ? 'EXIT' : 'IN TRANSIT'})
                      </span>
                      <span style={{ color: '#64748b', fontSize: '11px' }}>{wp.time}</span>
                    </div>

                    <div style={{ fontWeight: '700', fontSize: '13px', color: '#0f172a' }}>
                      {wp.cameraName || wp.camera}
                    </div>

                    <div style={{ color: '#475569', marginTop: '2px' }}>
                      📍 <b>{wp.location}</b>
                    </div>

                    <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#64748b' }}>
                      <span>Detection Conf:</span>
                      <b style={{ color: '#059669' }}>{Math.round((wp.confidence || 0.94) * 100)}%</b>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>
    </div>
  );
}