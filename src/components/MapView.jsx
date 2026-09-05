import React, { useEffect, useMemo } from 'react';
import { 
  MapContainer, TileLayer, CircleMarker, Marker, Popup, 
  Tooltip, Polyline, useMap, useMapEvents 
} from 'react-leaflet';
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

// Custom DivIcon generator for numbered route checkpoints with tactical cyber styling
const createCheckpointIcon = (step, isFirst, isLast, isActive) => {
  const bg = isActive
    ? '#ffb700'
    : isFirst
    ? '#00ff66'
    : isLast
    ? '#ff0055'
    : '#00f0ff';

  const textColor = '#030712';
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
  recommendedRoute = null,
  alternativeRoutes = [],
  vipRoutes = [],
  startPoint = null,
  destPoint = null,
  pins = null,
  waypoints = null,
  cameras = null,
  activeWaypointIndex = null,
  onSelectWaypoint = null,
  onMapClick = null,
  center = null,
  zoom = 12,
}) {
  const getCyberPinColor = (status, condition) => {
    if (condition === 'Congested' || status === 'Offline') return '#ff0055';
    if (condition === 'Moderate') return '#ffb700';
    return '#00ff66';
  };

  const generalPins = useMemo(() => {
    if (pins) return pins;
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
  }, [pins, cameras]);

  const activeCoords = useMemo(() => {
    if (activeWaypointIndex !== null && waypoints?.[activeWaypointIndex]?.coords) {
      return waypoints[activeWaypointIndex].coords;
    }
    return null;
  }, [activeWaypointIndex, waypoints]);

  const mapCenter = center || (route?.length ? route[0] : [23.0338, 72.5450]);

  return (
    <div style={{ width: '100%', height: height, minHeight: '100%', position: 'relative' }}>
      <MapContainer
        center={mapCenter}
        zoom={zoom}
        zoomControl={true}
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#020617' }}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          attribution="&copy; OpenStreetMap &copy; CARTO"
        />

        <MapBoundsController route={route} activeCoords={activeCoords} />
        {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

        {/* 1. General Camera Pins */}
        {generalPins.map((pin, i) => (
          <CircleMarker
            key={`cam-pin-${pin.id || i}`}
            center={pin.coords}
            pathOptions={{
              color: '#ffffff',
              fillColor: pin.color || '#00f0ff',
              fillOpacity: 0.9,
              weight: 2,
            }}
            radius={pin.radius || 6}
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
                  {pin.detail && <div style={{ fontSize: 11, marginBottom: 2 }}>{pin.detail}</div>}
                  {pin.department && (
                    <div style={{ color: '#475569' }}>
                      <strong style={{ color: '#1e293b' }}>DEPT:</strong> {pin.department}
                    </div>
                  )}
                  {pin.cameraType && (
                    <div style={{ color: '#475569' }}>
                      <strong style={{ color: '#1e293b' }}>TYPE:</strong> {pin.cameraType} {pin.resolution ? `(${pin.resolution})` : ''}
                    </div>
                  )}
                  {pin.vmsVendor && (
                    <div style={{ color: '#475569' }}>
                      <strong style={{ color: '#1e293b' }}>VMS:</strong> {pin.vmsVendor} {pin.storageRetentionDays ? `• ${pin.storageRetentionDays}d Retention` : ''}
                    </div>
                  )}
                  {pin.rtspUrl && (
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
                  )}
                </div>
              </div>
            </Popup>
          </CircleMarker>
        ))}

        {/* 2. Active VIP Movement Corridors (Crimson Red with warning halo) */}
        {vipRoutes && vipRoutes.map((vip, idx) => (
          <React.Fragment key={`vip-${vip.id || idx}`}>
            {vip.routeCoords && vip.routeCoords.length > 1 && (
              <>
                <Polyline
                  positions={vip.routeCoords}
                  pathOptions={{ color: '#E11D48', weight: 10, opacity: 0.35 }}
                />
                <Polyline
                  positions={vip.routeCoords}
                  pathOptions={{ color: '#BE123C', weight: 4, opacity: 0.95 }}
                />
              </>
            )}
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
              opacity: 0.85,
            }}
          />
        ))}

        {/* 4. Recommended Ambulance Route (Glowing Teal / Green) */}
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

        {/* 5. Start / Origin Point (Ambulance Pickup) */}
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

        {/* 6. Destination Point (Emergency Hospital) */}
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

        {/* 7. Single Legacy Route */}
        {route && !recommendedRoute && (
          <>
            <Polyline
              positions={route}
              pathOptions={{ color: '#00f0ff', weight: 8, opacity: 0.25 }}
            />
            <Polyline
              positions={route}
              pathOptions={{ color: '#00f0ff', weight: 4, dashArray: '8, 8', opacity: 0.9 }}
            />
          </>
        )}

        {/* 8. Vehicle Tracking Waypoint Checkpoints */}
        {waypoints && waypoints.map((wp, idx) => {
          const isFirst = idx === 0;
          const isLast = idx === waypoints.length - 1;
          const isActive = activeWaypointIndex === idx;

          return (
            <Marker
              key={`wp-${wp.id || idx}`}
              position={wp.coords}
              icon={createCheckpointIcon(wp.step || idx + 1, isFirst, isLast, isActive)}
              eventHandlers={{
                click: () => onSelectWaypoint && onSelectWaypoint(idx),
              }}
            >
              <Tooltip direction="top" offset={[0, -18]} opacity={0.95} permanent={isActive}>
                <div style={{ padding: '2px 4px', fontSize: 11, fontFamily: 'monospace' }}>
                  <b>#{wp.step || idx + 1} {wp.location}</b> ({wp.time})
                </div>
              </Tooltip>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}