import React, { useState, useEffect, useMemo } from 'react';
import { 
  MapContainer, TileLayer, CircleMarker, Marker, Popup, 
  Tooltip, Polyline, useMap, useMapEvents 
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CITY_PLACES } from '../data/cityPlaces';
import { 
  Layers, MapPin, Navigation, ShieldAlert, Crosshair, 
  CheckCircle, Search
} from 'lucide-react';

// Tile providers with zero API keys and no watermarks
const TILE_PROVIDERS = {
  osm: {
    id: 'osm',
    name: 'OpenStreetMap (Standard)',
    badge: 'FREE / NO API KEY',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  hot: {
    id: 'hot',
    name: 'OSM Emergency & Roads (HOT)',
    badge: 'HUMANITARIAN',
    url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors, Humanitarian OpenStreetMap Team',
    maxZoom: 19,
  },
  esriStreet: {
    id: 'esriStreet',
    name: 'Esri World Street',
    badge: 'PROFESSIONAL',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
    maxZoom: 19,
  },
  satellite: {
    id: 'satellite',
    name: 'Satellite Imagery',
    badge: 'SATELLITE',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 19,
  },
};

// Dynamic map controller to pan/fit bounds to route or active checkpoint / live ambulance tracking
function MapBoundsController({ route, activeCoords, ambulanceLivePosition, followVehicle }) {
  const map = useMap();

  useEffect(() => {
    if (followVehicle && ambulanceLivePosition && Array.isArray(ambulanceLivePosition)) {
      map.panTo(ambulanceLivePosition, { animate: true, duration: 0.4 });
    } else if (activeCoords && Array.isArray(activeCoords) && activeCoords.length === 2) {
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
  }, [route, activeCoords, ambulanceLivePosition, followVehicle, map]);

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

// Custom DivIcon for Live Ambulance Vehicle with Siren Glow Pulse
const createAmbulanceIcon = (heading = 0) => {
  return L.divIcon({
    className: 'citytrack-ambulance-pin',
    html: `
      <div style="
        position: relative;
        width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: rgba(16, 185, 129, 0.4);
          animation: ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite;
          border: 2px solid #10B981;
        "></div>
        <div style="
          width: 34px;
          height: 34px;
          border-radius: 50%;
          background: #022c22;
          border: 2px solid #10B981;
          box-shadow: 0 0 16px rgba(16, 185, 129, 0.9), 0 0 6px #34D399;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
          transform: rotate(${heading}deg);
          transition: transform 0.2s ease;
        ">
          🚑
        </div>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  });
};

// Custom DivIcon for User Live GPS Location
const createLiveLocationIcon = () => {
  return L.divIcon({
    className: 'citytrack-live-location-pin',
    html: `
      <div style="
        position: relative;
        width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          background: rgba(56, 189, 248, 0.35);
          animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
          border: 1.5px solid #38BDF8;
        "></div>
        <div style="
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #0284C7;
          border: 2.5px solid #ffffff;
          box-shadow: 0 0 12px #38BDF8;
        "></div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

// Custom DivIcon for Green Corridor Traffic Signals
const createSignalIcon = (state = 'GREEN_PREEMPTED') => {
  const isGreen = state === 'GREEN_PREEMPTED';
  const color = isGreen ? '#10B981' : '#EF4444';
  const glow = isGreen ? '0 0 10px #10B981' : '0 0 10px #EF4444';
  return L.divIcon({
    className: 'citytrack-signal-marker',
    html: `
      <div style="
        background: #0F172A;
        border: 1.5px solid ${color};
        box-shadow: ${glow};
        width: 26px;
        height: 26px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
      ">
        ${isGreen ? '🟢' : '🔴'}
      </div>
    `,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
};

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

// Custom DivIcon for Category POI Places
const createPlaceIcon = (category) => {
  let bg = '#0284c7';
  let emoji = '📍';
  let border = '#38bdf8';

  if (category === 'hospital') {
    bg = '#059669';
    emoji = '🏥';
    border = '#34d399';
  } else if (category === 'transit') {
    bg = '#0284c7';
    emoji = '✈️';
    border = '#38bdf8';
  } else if (category === 'security') {
    bg = '#7c3aed';
    emoji = '🏛️';
    border = '#a78bfa';
  } else if (category === 'landmark') {
    bg = '#db2777';
    emoji = '⭐';
    border = '#f472b6';
  } else if (category === 'junction') {
    bg = '#d97706';
    emoji = '🚦';
    border = '#fbbf24';
  }

  return L.divIcon({
    className: 'citytrack-place-marker',
    html: `
      <div style="
        background: ${bg};
        border: 2px solid ${border};
        box-shadow: 0 2px 8px rgba(0,0,0,0.6), 0 0 8px ${border};
        width: 28px;
        height: 28px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 13px;
        cursor: pointer;
        transition: transform 0.2s;
      ">
        ${emoji}
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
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
  ambulanceLivePosition = null,
  ambulanceHeading = 0,
  liveLocationCoords = null,
  liveLocationAccuracy = null,
  trafficSignals = [],
  followVehicle = false,
  activeStep = null,
  pins = null,
  waypoints = null,
  cameras = null,
  activeWaypointIndex = null,
  onSelectWaypoint = null,
  onMapClick = null,
  onSelectPlaceAsStart = null,
  onSelectPlaceAsDest = null,
  center = null,
  zoom = 12,
  showPlacesDefault = true,
}) {
  const [tileMode, setTileMode] = useState('osm');
  const [placeFilter, setPlaceFilter] = useState('ALL');
  const [showLayerPicker, setShowLayerPicker] = useState(false);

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

  const displayedPlaces = useMemo(() => {
    if (placeFilter === 'NONE') return [];
    if (placeFilter === 'ALL') return CITY_PLACES;
    return CITY_PLACES.filter((p) => p.category === placeFilter);
  }, [placeFilter]);

  const activeCoords = useMemo(() => {
    if (activeWaypointIndex !== null && waypoints?.[activeWaypointIndex]?.coords) {
      return waypoints[activeWaypointIndex].coords;
    }
    return null;
  }, [activeWaypointIndex, waypoints]);

  const mapCenter = center || (route?.length ? route[0] : [23.0550, 72.5850]);
  const activeTile = TILE_PROVIDERS[tileMode] || TILE_PROVIDERS.osm;

  // Support VITE_CARTO_API_KEY if configured in root .env
  const cartoApiKey = import.meta.env.VITE_CARTO_API_KEY;
  const cartoUrl = cartoApiKey 
    ? `https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?api_key=${cartoApiKey}`
    : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";

  return (
    <div style={{ width: '100%', height: height, minHeight: '100%', position: 'relative' }}>
      {/* Tactical Map Places Filter HUD (Top Left) */}
      <div 
        style={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 1000,
          display: 'flex',
          flexWrap: 'wrap',
          gap: 5,
          alignItems: 'center',
          background: 'rgba(7, 11, 20, 0.92)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          padding: '5px 8px',
          borderRadius: 6,
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.6)',
          maxWidth: 'calc(100% - 130px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#38bdf8', fontSize: 10, fontWeight: 700, fontFamily: 'monospace' }}>
          <MapPin size={12} />
          <span>PLACES:</span>
        </div>

        <button
          type="button"
          onClick={() => setPlaceFilter('ALL')}
          style={{
            background: placeFilter === 'ALL' ? '#2563eb' : 'rgba(30, 41, 59, 0.8)',
            color: '#fff',
            border: '1px solid ' + (placeFilter === 'ALL' ? '#60a5fa' : '#334155'),
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            cursor: 'pointer',
            fontWeight: placeFilter === 'ALL' ? 700 : 500,
          }}
        >
          All ({CITY_PLACES.length})
        </button>

        <button
          type="button"
          onClick={() => setPlaceFilter('hospital')}
          style={{
            background: placeFilter === 'hospital' ? '#059669' : 'rgba(30, 41, 59, 0.8)',
            color: '#fff',
            border: '1px solid ' + (placeFilter === 'hospital' ? '#34d399' : '#334155'),
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            cursor: 'pointer',
            fontWeight: placeFilter === 'hospital' ? 700 : 500,
          }}
        >
          🏥 Hospitals (10)
        </button>

        <button
          type="button"
          onClick={() => setPlaceFilter('transit')}
          style={{
            background: placeFilter === 'transit' ? '#0284c7' : 'rgba(30, 41, 59, 0.8)',
            color: '#fff',
            border: '1px solid ' + (placeFilter === 'transit' ? '#38bdf8' : '#334155'),
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            cursor: 'pointer',
            fontWeight: placeFilter === 'transit' ? 700 : 500,
          }}
        >
          ✈️ Airport & Transit (5)
        </button>

        <button
          type="button"
          onClick={() => setPlaceFilter('security')}
          style={{
            background: placeFilter === 'security' ? '#7c3aed' : 'rgba(30, 41, 59, 0.8)',
            color: '#fff',
            border: '1px solid ' + (placeFilter === 'security' ? '#a78bfa' : '#334155'),
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            cursor: 'pointer',
            fontWeight: placeFilter === 'security' ? 700 : 500,
          }}
        >
          🏛️ VIP & Govt (7)
        </button>

        <button
          type="button"
          onClick={() => setPlaceFilter('junction')}
          style={{
            background: placeFilter === 'junction' ? '#d97706' : 'rgba(30, 41, 59, 0.8)',
            color: '#fff',
            border: '1px solid ' + (placeFilter === 'junction' ? '#fbbf24' : '#334155'),
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            cursor: 'pointer',
            fontWeight: placeFilter === 'junction' ? 700 : 500,
          }}
        >
          🚦 Junctions (10)
        </button>

        <button
          type="button"
          onClick={() => setPlaceFilter(placeFilter === 'NONE' ? 'ALL' : 'NONE')}
          style={{
            background: placeFilter === 'NONE' ? '#dc2626' : 'rgba(30, 41, 59, 0.8)',
            color: '#fff',
            border: '1px solid ' + (placeFilter === 'NONE' ? '#f87171' : '#334155'),
            fontSize: 10,
            padding: '2px 7px',
            borderRadius: 4,
            cursor: 'pointer',
          }}
        >
          {placeFilter === 'NONE' ? '👁️ Show Places' : 'Hide Places'}
        </button>
      </div>

      {/* Layer Switcher Button (Top Right) */}
      <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 1000 }}>
        <button
          type="button"
          onClick={() => setShowLayerPicker(!showLayerPicker)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            background: 'rgba(7, 11, 20, 0.92)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            color: '#38bdf8',
            padding: '5px 10px',
            borderRadius: 6,
            fontSize: 10,
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 16px rgba(0,0,0,0.6)',
          }}
        >
          <Layers size={13} />
          <span>{activeTile.name.split(' ')[0]}</span>
        </button>

        {showLayerPicker && (
          <div
            style={{
              position: 'absolute',
              top: 32,
              right: 0,
              width: 210,
              background: '#0b1120',
              border: '1px solid #334155',
              borderRadius: 6,
              padding: 5,
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.8)',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            {Object.values(TILE_PROVIDERS).map((tp) => (
              <button
                key={tp.id}
                type="button"
                onClick={() => {
                  setTileMode(tp.id);
                  setShowLayerPicker(false);
                }}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: tileMode === tp.id ? 'rgba(56, 189, 248, 0.15)' : 'transparent',
                  color: tileMode === tp.id ? '#38bdf8' : '#cbd5e1',
                  border: '1px solid ' + (tileMode === tp.id ? '#0284c7' : 'transparent'),
                  padding: '5px 8px',
                  borderRadius: 4,
                  fontSize: 10,
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span>{tp.name}</span>
                {tileMode === tp.id && <CheckCircle size={11} color="#38bdf8" />}
              </button>
            ))}
          </div>
        )}
      </div>

      <MapContainer
        center={mapCenter}
        zoom={zoom}
        zoomControl={true}
        style={{ width: '100%', height: '100%', minHeight: '100%', background: '#020617' }}
      >
        {/* Clean TileLayer with no API key requirement and zero watermarks */}
        <TileLayer
          key={tileMode}
          url={tileMode === 'osm' && cartoApiKey ? cartoUrl : activeTile.url}
          attribution={activeTile.attribution}
          maxZoom={activeTile.maxZoom || 19}
        />

        <MapBoundsController 
          route={route || recommendedRoute?.coordinates} 
          activeCoords={activeCoords} 
          ambulanceLivePosition={ambulanceLivePosition} 
          followVehicle={followVehicle} 
        />
        {onMapClick && <MapClickHandler onMapClick={onMapClick} />}

        {/* 1. Master City Places Directory (Hospitals, Transit, Govt, Junctions) */}
        {displayedPlaces.map((place) => (
          <Marker
            key={`city-place-${place.id}`}
            position={place.coords}
            icon={createPlaceIcon(place.category)}
          >
            <Popup>
              <div style={{ color: '#0F172A', fontSize: 12, minWidth: 220 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <span style={{ fontSize: 16 }}>
                    {place.category === 'hospital' ? '🏥' : place.category === 'transit' ? '✈️' : place.category === 'security' ? '🏛️' : '🚦'}
                  </span>
                  <div>
                    <b style={{ fontSize: 13, color: '#0F172A', lineHeight: 1.2 }}>{place.name}</b>
                    <div style={{ fontSize: 10, color: '#64748B', fontWeight: 600 }}>{place.type}</div>
                  </div>
                </div>

                <div style={{ color: '#475569', fontSize: 11, margin: '4px 0 8px 0', lineHeight: 1.3 }}>
                  {place.detail}
                </div>

                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  {onSelectPlaceAsStart && (
                    <button
                      type="button"
                      onClick={() => onSelectPlaceAsStart(place)}
                      style={{
                        flex: 1,
                        background: '#059669',
                        color: '#fff',
                        border: 'none',
                        padding: '4px 6px',
                        borderRadius: 4,
                        fontSize: 10,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      🚑 Set Pickup
                    </button>
                  )}
                  {onSelectPlaceAsDest && (
                    <button
                      type="button"
                      onClick={() => onSelectPlaceAsDest(place)}
                      style={{
                        flex: 1,
                        background: '#0284c7',
                        color: '#fff',
                        border: 'none',
                        padding: '4px 6px',
                        borderRadius: 4,
                        fontSize: 10,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      🏥 Set Hospital
                    </button>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* 1.1 Camera Surveillance Nodes */}
        {generalPins.map((pin) => (
          <CircleMarker
            key={`cam-pin-${pin.id}`}
            center={pin.coords}
            radius={7}
            pathOptions={{
              color: '#ffffff',
              fillColor: pin.color,
              fillOpacity: 0.9,
              weight: 2,
            }}
          >
            <Popup>
              <div style={{ color: '#0F172A', fontSize: 12, minWidth: 200 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <b style={{ color: '#0F172A', fontSize: 13 }}>{pin.name}</b>
                  <span style={{ 
                    background: pin.status === 'Online' ? '#10b981' : '#ef4444', 
                    color: '#fff', 
                    padding: '1px 5px', 
                    borderRadius: 3, 
                    fontSize: 9, 
                    fontWeight: 700 
                  }}>
                    {pin.status}
                  </span>
                </div>
                <div style={{ color: '#64748B', fontSize: 11, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div><b>Type:</b> {pin.cameraType} ({pin.resolution})</div>
                  <div><b>Department:</b> {pin.department}</div>
                  <div><b>VMS System:</b> {pin.vmsVendor}</div>
                  <div><b>Traffic Condition:</b> <b style={{ color: pin.color }}>{pin.condition}</b></div>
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

        {/* 4.1 Green Corridor Preempted Traffic Signals */}
        {trafficSignals && trafficSignals.map((sig, sIdx) => (
          <Marker
            key={`signal-${sig.id || sIdx}`}
            position={sig.coords}
            icon={createSignalIcon(sig.preemptionState)}
          >
            <Popup>
              <div style={{ color: '#0F172A', fontSize: 12 }}>
                <b style={{ color: '#059669' }}>🚦 {sig.name}</b>
                <div style={{ fontSize: 11, marginTop: 2 }}>
                  Status: <b style={{ color: '#10B981' }}>{sig.preemptionState === 'GREEN_PREEMPTED' ? 'Green Corridor Preempted' : 'Normal Cycle'}</b>
                </div>
                <div style={{ fontSize: 10, color: '#64748B', marginTop: 2 }}>
                  {sig.overrideStatus || 'Emergency Preemption Active'}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* 4.2 Active Step Maneuver Highlight Marker */}
        {activeStep && activeStep.coords && (
          <CircleMarker
            center={activeStep.coords}
            radius={14}
            pathOptions={{ color: '#F59E0B', fillColor: '#F59E0B', fillOpacity: 0.35, weight: 2.5 }}
          >
            <Tooltip direction="top" offset={[0, -14]} permanent>
              <span style={{ fontSize: 10, fontWeight: 700, color: '#B45309', background: '#FEF3C7', padding: '2px 6px', borderRadius: 4 }}>
                Next: {activeStep.instruction}
              </span>
            </Tooltip>
          </CircleMarker>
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

        {/* 6.1 User Live GPS Device Location Marker */}
        {liveLocationCoords && (
          <>
            {liveLocationAccuracy && liveLocationAccuracy > 0 && (
              <CircleMarker
                center={liveLocationCoords}
                radius={Math.min(30, Math.max(12, liveLocationAccuracy / 4))}
                pathOptions={{ color: '#38BDF8', fillColor: '#38BDF8', fillOpacity: 0.15, weight: 1 }}
              />
            )}
            <Marker position={liveLocationCoords} icon={createLiveLocationIcon()}>
              <Tooltip direction="top" offset={[0, -14]} permanent>
                <span style={{ fontSize: 10, fontWeight: 700, color: '#0284C7', background: '#E0F2FE', padding: '1px 5px', borderRadius: 3 }}>
                  📍 Live Location
                </span>
              </Tooltip>
            </Marker>
          </>
        )}

        {/* 6.2 Real-time Animated Ambulance Vehicle Marker */}
        {ambulanceLivePosition && (
          <Marker position={ambulanceLivePosition} icon={createAmbulanceIcon(ambulanceHeading)}>
            <Tooltip direction="top" offset={[0, -24]} permanent>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#10B981', background: '#022C22', padding: '3px 8px', borderRadius: 4, border: '1px solid #10B981', boxShadow: '0 2px 10px rgba(0,0,0,0.5)' }}>
                🚑 AMBULANCE EN ROUTE (Green Wave Active)
              </span>
            </Tooltip>
          </Marker>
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