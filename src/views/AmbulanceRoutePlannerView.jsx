import React, { useState, useEffect } from 'react';
import { 
  Navigation, AlertTriangle, ShieldAlert, CheckCircle, Clock, 
  MapPin, ArrowRight, ShieldCheck, Zap, RefreshCw, Car, ChevronRight,
  Flame, Crosshair, HelpCircle, Activity
} from 'lucide-react';
import MapView from '../components/MapView';
import { calculateAmbulanceRoute, fetchActiveVIPMovements } from '../services/api';

// Popular emergency presets in the city
const PRESET_LOCATIONS = [
  { name: 'Civil Hospital (Asarwa)', coords: [23.0534, 72.6025], type: 'hospital' },
  { name: 'VS General Hospital (Ellisbridge)', coords: [23.0185, 72.5714], type: 'hospital' },
  { name: 'Apollo International Hospital (Bhat)', coords: [23.1110, 72.6280], type: 'hospital' },
  { name: 'SG Highway Accident Hotspot (Prahladnagar)', coords: [23.0120, 72.5100], type: 'emergency' },
  { name: 'Ahmedabad International Airport', coords: [23.0734, 72.6266], type: 'transit' },
  { name: 'Kalupur Central Railway Station', coords: [23.0230, 72.5990], type: 'transit' },
  { name: 'Vastrapur Lake Junction', coords: [23.0350, 72.5300], type: 'junction' },
  { name: 'Shahibaug Underpass', coords: [23.0600, 72.5900], type: 'junction' },
];

export default function AmbulanceRoutePlannerView() {
  const [startName, setStartName] = useState('Ahmedabad International Airport');
  const [startCoords, setStartCoords] = useState([23.0734, 72.6266]);

  const [destName, setDestName] = useState('Civil Hospital (Asarwa)');
  const [destCoords, setDestCoords] = useState([23.0534, 72.6025]);

  const [activeVipList, setActiveVipList] = useState([]);
  const [routeResult, setRouteResult] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // Load active VIP movements
  const loadActiveVIPs = async () => {
    try {
      const vips = await fetchActiveVIPMovements();
      setActiveVipList(vips || []);
    } catch (err) {
      console.warn('Failed to load active VIP list:', err);
    }
  };

  useEffect(() => {
    loadActiveVIPs();
    // Auto-calculate initial route for default origin & destination
    handleCalculateRoute([23.0734, 72.6266], [23.0534, 72.6025]);
  }, []);

  const handleCalculateRoute = async (customStart, customDest) => {
    setIsCalculating(true);
    setErrorMessage(null);

    const sCoords = customStart || startCoords;
    const dCoords = customDest || destCoords;

    try {
      const res = await calculateAmbulanceRoute(
        { name: startName, lat: sCoords[0], lng: sCoords[1] },
        { name: destName, lat: dCoords[0], lng: dCoords[1] }
      );

      setRouteResult(res);
      if (res.recommendedRoute) {
        setSelectedRouteId(res.recommendedRoute.id);
      }
      loadActiveVIPs();
    } catch (err) {
      console.error('Routing calculation failed:', err);
      setErrorMessage(err.message || 'Unable to calculate ambulance route. Please try again.');
    } finally {
      setIsCalculating(false);
    }
  };

  const handleSelectPreset = (preset, target) => {
    if (target === 'start') {
      setStartName(preset.name);
      setStartCoords(preset.coords);
    } else {
      setDestName(preset.name);
      setDestCoords(preset.coords);
    }
  };

  const activeRoute = routeResult?.allRoutes?.find((r) => r.id === selectedRouteId) || routeResult?.recommendedRoute;

  return (
    <main className="content-body">
      {/* View Header */}
      <div className="overview-header" style={{ marginBottom: 18 }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Navigation color="var(--brand-teal)" size={24} />
            Ambulance Smart Route Planner
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            AI emergency dispatch, active VIP convoy bypass & real-time traffic route optimizer
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {activeVipList.length > 0 ? (
            <div className="status-indicator warning" style={{ background: 'rgba(225, 29, 72, 0.15)', color: '#F43F5E', border: '1px solid rgba(225, 29, 72, 0.3)' }}>
              <span className="status-dot red"></span>
              {activeVipList.length} VIP Security Corridor(s) Active
            </div>
          ) : (
            <div className="status-indicator" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10B981' }}>
              <span className="status-dot"></span>
              All Corridors Clear
            </div>
          )}

          <button className="btn-secondary" onClick={() => handleCalculateRoute()} title="Refresh Route">
            <RefreshCw size={14} className={isCalculating ? 'spin' : ''} />
            <span>Recalculate</span>
          </button>
        </div>
      </div>

      {/* Prominent VIP Alert Banner (If shortest or standard route is affected) */}
      {routeResult?.vipWarning?.hasWarning && (
        <div 
          className="alert-banner vip-warning-box"
          style={{
            background: 'linear-gradient(90deg, rgba(225, 29, 72, 0.2) 0%, rgba(15, 23, 42, 0.8) 100%)',
            border: '1px solid #E11D48',
            borderRadius: 8,
            padding: '14px 18px',
            marginBottom: 18,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 0 20px rgba(225, 29, 72, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ background: '#E11D48', padding: 8, borderRadius: '50%', color: '#FFF' }}>
              <ShieldAlert size={22} />
            </div>
            <div>
              <div style={{ color: '#F43F5E', fontWeight: 700, fontSize: 15 }}>
                {routeResult.vipWarning.title}
              </div>
              <div style={{ color: '#CBD5E1', fontSize: 13, marginTop: 2 }}>
                {routeResult.vipWarning.message}
              </div>
              {routeResult.vipWarning.affectedRoads?.length > 0 && (
                <div style={{ color: '#94A3B8', fontSize: 12, marginTop: 4 }}>
                  <b>Affected Road Segments:</b> {routeResult.vipWarning.affectedRoads.join(', ')}
                </div>
              )}
            </div>
          </div>

          {routeResult.vipWarning.timeSavedMinutes > 0 && (
            <div style={{ textAlign: 'right', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.4)', padding: '8px 14px', borderRadius: 8 }}>
              <div style={{ color: '#10B981', fontWeight: 700, fontSize: 16 }}>
                ⚡ ~{Math.round(routeResult.vipWarning.timeSavedMinutes)} min Saved
              </div>
              <div style={{ color: '#A7F3D0', fontSize: 11 }}>
                via Recommended Bypass
              </div>
            </div>
          )}
        </div>
      )}

      {errorMessage && (
        <div className="alert-banner error" style={{ marginBottom: 16 }}>
          <AlertTriangle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Main Grid: Left Controls & Route Comparison, Right Interactive Map */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.3fr', gap: 20 }}>
        {/* Left Column: Route Planner Form & Comparison Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Dispatch Origin & Destination Card */}
          <div className="card" style={{ padding: 18 }}>
            <h3 style={{ fontSize: 14, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={16} color="var(--brand-teal)" />
              Ambulance Dispatch Parameters
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {/* Origin */}
              <div>
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>🚑 Starting Location (Pickup / Accident Spot)</span>
                  <span style={{ color: '#0D9488', fontSize: 11 }}>[{startCoords[0].toFixed(4)}, {startCoords[1].toFixed(4)}]</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={startName}
                  onChange={(e) => setStartName(e.target.value)}
                  placeholder="Enter starting location..."
                />
                {/* Quick presets for Start */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {PRESET_LOCATIONS.slice(4, 8).map((p, idx) => (
                    <button
                      key={`p-start-${idx}`}
                      onClick={() => handleSelectPreset(p, 'start')}
                      style={{
                        padding: '3px 8px',
                        fontSize: 10,
                        background: startName === p.name ? 'rgba(13, 148, 136, 0.3)' : 'rgba(255,255,255,0.05)',
                        border: startName === p.name ? '1px solid #0D9488' : '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 4,
                        color: '#CBD5E1',
                        cursor: 'pointer',
                      }}
                    >
                      {p.name.split('(')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Destination */}
              <div>
                <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>🏥 Destination (Emergency Hospital)</span>
                  <span style={{ color: '#38BDF8', fontSize: 11 }}>[{destCoords[0].toFixed(4)}, {destCoords[1].toFixed(4)}]</span>
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={destName}
                  onChange={(e) => setDestName(e.target.value)}
                  placeholder="Enter destination hospital..."
                />
                {/* Quick presets for Destination */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                  {PRESET_LOCATIONS.slice(0, 4).map((p, idx) => (
                    <button
                      key={`p-dest-${idx}`}
                      onClick={() => handleSelectPreset(p, 'dest')}
                      style={{
                        padding: '3px 8px',
                        fontSize: 10,
                        background: destName === p.name ? 'rgba(56, 189, 248, 0.3)' : 'rgba(255,255,255,0.05)',
                        border: destName === p.name ? '1px solid #38BDF8' : '1px solid rgba(255,255,255,0.1)',
                        borderRadius: 4,
                        color: '#CBD5E1',
                        cursor: 'pointer',
                      }}
                    >
                      {p.name.split('(')[0]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Find Best Route Action */}
              <button 
                className="btn-primary" 
                onClick={() => handleCalculateRoute()}
                disabled={isCalculating}
                style={{
                  padding: '12px 18px',
                  fontSize: 14,
                  fontWeight: 600,
                  marginTop: 6,
                  background: 'linear-gradient(135deg, #0D9488 0%, #059669 100%)',
                  boxShadow: '0 4px 15px rgba(13, 148, 136, 0.3)',
                  justifyContent: 'center',
                }}
              >
                <Navigation size={18} className={isCalculating ? 'spin' : ''} />
                <span>{isCalculating ? 'Analyzing Corridors & VIP Convoys...' : 'Find Fastest & Safest Route'}</span>
              </button>
            </div>
          </div>

          {/* Multiple Routes Comparison Cards */}
          {routeResult && routeResult.allRoutes && (
            <div className="card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Activity size={16} color="#38BDF8" />
                  Route Recommendations ({routeResult.allRoutes.length} options)
                </h3>
                <span style={{ fontSize: 11, color: '#94A3B8' }}>
                  Click to select route
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {routeResult.allRoutes.map((route) => {
                  const isSelected = route.id === selectedRouteId;
                  const isRecommended = route.isRecommended;

                  return (
                    <div
                      key={route.id}
                      onClick={() => setSelectedRouteId(route.id)}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        background: isSelected
                          ? isRecommended
                            ? 'rgba(16, 185, 129, 0.12)'
                            : 'rgba(99, 102, 241, 0.12)'
                          : 'rgba(255, 255, 255, 0.03)',
                        border: isSelected
                          ? isRecommended
                            ? '1.5px solid #10B981'
                            : '1.5px solid #6366F1'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        boxShadow: isSelected ? '0 4px 12px rgba(0,0,0,0.3)' : 'none',
                      }}
                    >
                      {/* Top Header of Route Card */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontWeight: 600, fontSize: 13, color: '#F8FAFC' }}>
                            {route.name}
                          </span>
                          {isRecommended && (
                            <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: '#10B981', color: '#022C22', fontWeight: 700 }}>
                              ★ RECOMMENDED
                            </span>
                          )}
                          {route.isShortest && !isRecommended && (
                            <span style={{ fontSize: 10, padding: '2px 6px', borderRadius: 4, background: 'rgba(255,255,255,0.1)', color: '#CBD5E1' }}>
                              SHORTEST DISTANCE
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {route.isVipAffected ? (
                            <span style={{ fontSize: 11, color: '#F43F5E', background: 'rgba(225, 29, 72, 0.15)', padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <ShieldAlert size={12} /> VIP Blocked
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: '#10B981', background: 'rgba(16, 185, 129, 0.15)', padding: '2px 6px', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <ShieldCheck size={12} /> VIP Clear
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Route Metrics Row */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 6, fontSize: 12, color: '#94A3B8', marginTop: 4 }}>
                        <div>
                          <Clock size={12} style={{ display: 'inline', marginRight: 4, color: isRecommended ? '#10B981' : '#F59E0B' }} />
                          <b style={{ color: '#F1F5F9', fontSize: 14 }}>{route.totalDurationMinutes} min</b>
                          {route.trafficDelayMinutes > 0 && (
                            <span style={{ fontSize: 10, color: '#F59E0B', marginLeft: 4 }}>
                              (+{route.trafficDelayMinutes}m delay)
                            </span>
                          )}
                        </div>
                        <div>
                          <MapPin size={12} style={{ display: 'inline', marginRight: 4, color: '#38BDF8' }} />
                          <b style={{ color: '#F1F5F9' }}>{route.distanceKm} km</b>
                        </div>
                        <div>
                          <Car size={12} style={{ display: 'inline', marginRight: 4, color: route.trafficLevel === 'Heavy' ? '#E11D48' : '#10B981' }} />
                          <span>Traffic: <b style={{ color: route.trafficLevel === 'Heavy' ? '#F43F5E' : '#10B981' }}>{route.trafficLevel}</b></span>
                        </div>
                      </div>

                      {/* VIP Warning notice inside individual card */}
                      {route.isVipAffected && (
                        <div style={{ marginTop: 6, fontSize: 11, color: '#FDA4AF', background: 'rgba(225, 29, 72, 0.1)', padding: '4px 8px', borderRadius: 4 }}>
                          ⚠ Road obstructed by active VIP escort. Expected delay +{route.vipDelayMinutes} min.
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Recommendation Reason Callout */}
              {routeResult.recommendationReason && (
                <div style={{ marginTop: 14, padding: 10, borderRadius: 6, background: 'rgba(13, 148, 136, 0.1)', border: '1px solid rgba(13, 148, 136, 0.25)', fontSize: 12, color: '#99F6E4' }}>
                  <b>Dispatcher Note: </b> {routeResult.recommendationReason}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Interactive Map Visualization */}
        <div className="card map-container" style={{ padding: 14, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Navigation size={16} color="#0D9488" />
              Live Route & VIP Security Map
            </h3>
            <div style={{ display: 'flex', gap: 12, fontSize: 11 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 10, height: 3, background: '#10B981', display: 'inline-block' }}></span> Recommended
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 10, height: 3, background: '#6366F1', display: 'inline-block' }}></span> Alternative
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 10, height: 3, background: '#E11D48', display: 'inline-block' }}></span> Active VIP Corridor
              </span>
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 480, borderRadius: 8, overflow: 'hidden' }}>
            <MapView 
              height="100%"
              recommendedRoute={activeRoute}
              alternativeRoutes={routeResult?.allRoutes?.filter((r) => r.id !== selectedRouteId) || []}
              vipRoutes={activeVipList}
              startPoint={{ name: startName, coords: startCoords }}
              destPoint={{ name: destName, coords: destCoords }}
              onSelectPlaceAsStart={(place) => {
                setStartName(place.name);
                setStartCoords(place.coords);
                handleCalculateRoute(place.coords, destCoords);
              }}
              onSelectPlaceAsDest={(place) => {
                setDestName(place.name);
                setDestCoords(place.coords);
                handleCalculateRoute(startCoords, place.coords);
              }}
              center={startCoords}
              zoom={12}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
