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
        name: camera.name,
        department: camera.department || 'Gujarat Police (Home Dept)',
        cameraType: camera.cameraType || 'Fixed 1080p Dome',
        vmsVendor: camera.vmsVendor || 'Hikvision iVMS',
        rtspUrl: camera.rtspUrl || `rtsp://stream.citytrack.gov.in:554/live/${(camera.id || 'c1').toLowerCase()}`,
        resolution: camera.resolution || '1080p FHD',
        storageRetentionDays: camera.storageRetentionDays || 15,
        color: getCyberPinColor(camera.status, camera.condition),
        status: camera.status || 'Online',
        condition: camera.condition || 'Fluid',
      }));
    }
    return [
      { id: 'C-01', coords: [23.0450, 72.5200], name: 'C-01 SG Highway', department: 'Gujarat Police (Home Dept)', cameraType: 'PTZ 4K ANPR', vmsVendor: 'Hikvision iVMS', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c01', resolution: '4K UHD', storageRetentionDays: 30, color: '#00ff66', status: 'Online', condition: 'Fluid' },
      { id: 'C-02', coords: [23.0120, 72.5100], name: 'C-02 Prahladnagar', department: 'Ahmedabad Municipal Corp (AMC)', cameraType: 'Fixed 1080p Dome', vmsVendor: 'Dahua SmartPSS', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c02', resolution: '1080p FHD', storageRetentionDays: 15, color: '#00ff66', status: 'Online', condition: 'Fluid' },
      { id: 'C-42', coords: [23.0600, 72.5900], name: 'C-42 Shahibaug Underpass', department: 'Gujarat Police (Home Dept)', cameraType: 'PTZ 4K ANPR', vmsVendor: 'Milestone XProtect', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c42', resolution: '4K UHD', storageRetentionDays: 30, color: '#ff0055', status: 'Online', condition: 'Congested' },
      { id: 'C-06', coords: [23.0350, 72.5300], name: 'C-06 Vastrapur', department: 'RTO Gujarat', cameraType: 'High-Speed ANPR', vmsVendor: 'Hanwha Wisenet', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c06', resolution: '4K UHD', storageRetentionDays: 15, color: '#ffb700', status: 'Online', condition: 'Moderate' },
      { id: 'C-12', coords: [23.0380, 72.5280], name: 'C-12 Vastrapur Lake', department: 'Ahmedabad Municipal Corp (AMC)', cameraType: 'Panoramic 360', vmsVendor: 'Honeywell MAXPRO', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c12', resolution: '4K UHD', storageRetentionDays: 7, color: '#00ff66', status: 'Online', condition: 'Fluid' },
      { id: 'C-18', coords: [23.0140, 72.5080], name: 'C-18 Prahladnagar Garden', department: 'Ahmedabad Municipal Corp (AMC)', cameraType: 'Fixed 1080p Dome', vmsVendor: 'Dahua SmartPSS', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c18', resolution: '1080p FHD', storageRetentionDays: 15, color: '#00ff66', status: 'Online', condition: 'Fluid' },
      { id: 'C-27', coords: [23.0220, 72.5710], name: 'C-27 Ellisbridge', department: 'Gujarat Police (Home Dept)', cameraType: 'Thermal / Night-Vision', vmsVendor: 'Milestone XProtect', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c27', resolution: '1080p FHD', storageRetentionDays: 30, color: '#00ff66', status: 'Online', condition: 'Fluid' },
      { id: 'C-33', coords: [23.0270, 72.6010], name: 'C-33 Kalupur Station', department: 'GSRTC (Transport Dept)', cameraType: 'PTZ 4K ANPR', vmsVendor: 'Hikvision iVMS', rtspUrl: 'rtsp://stream.citytrack.gov.in:554/live/c33', resolution: '4K UHD', storageRetentionDays: 15, color: '#ffb700', status: 'Online', condition: 'Moderate' },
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
                  <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#0f172a', minWidth: '220px', padding: '2px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: '4px', marginBottom: '6px' }}>
                      <b style={{ color: '#0f172a', fontSize: '12px' }}>{pin.name}</b>
                      <span style={{ 
                        fontSize: '9px', 
                        fontWeight: '700', 
                        padding: '1px 5px', 
                        borderRadius: '3px',
                        background: pin.status === 'Online' ? '#dcfce7' : '#fee2e2',
                        color: pin.status === 'Online' ? '#166534' : '#991b1b'
                      }}>
                        {pin.status?.toUpperCase() || 'ONLINE'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      <div style={{ color: '#475569' }}>
                        <strong style={{ color: '#1e293b' }}>DEPT:</strong> {pin.department}
                      </div>
                      <div style={{ color: '#475569' }}>
                        <strong style={{ color: '#1e293b' }}>TYPE:</strong> {pin.cameraType} ({pin.resolution})
                      </div>
                      <div style={{ color: '#475569' }}>
                        <strong style={{ color: '#1e293b' }}>VMS:</strong> {pin.vmsVendor} • {pin.storageRetentionDays}d Retention
                      </div>
                      <div style={{ 
                        background: '#f1f5f9', 
                        padding: '3px 6px', 
                        borderRadius: '3px', 
                        color: '#0284c7', 
                        fontSize: '10px', 
                        marginTop: '4px',
                        wordBreak: 'break-all',
                        fontFamily: 'monospace'
                      }}>
                        RTSP: {pin.rtspUrl}
                      </div>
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