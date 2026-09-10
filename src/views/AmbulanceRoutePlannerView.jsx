import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Navigation, AlertTriangle, ShieldAlert, CheckCircle, Clock, 
  MapPin, ArrowRight, ShieldCheck, Zap, RefreshCw, Car, ChevronRight,
  Flame, Crosshair, HelpCircle, Activity, Volume2, VolumeX,
  Play, Pause, FastForward, Square, Radio, Compass, PhoneCall,
  CornerUpRight, CornerUpLeft, ArrowUp, LocateFixed, Eye, ExternalLink, Map,
  Globe, Route
} from 'lucide-react';
import MapView from '../components/MapView';
import { calculateAmbulanceRoute, fetchActiveVIPMovements, fetchNearestHospitals } from '../services/api';

// Popular emergency presets categorized by Gujarat State regions
const GUJARAT_EMERGENCY_PRESETS = {
  AHMEDABAD: [
    { name: 'Civil Hospital (Asarwa)', coords: [23.0534, 72.6025], type: 'hospital' },
    { name: 'GMERS Sola Civil Hospital', coords: [23.0760, 72.5260], type: 'hospital' },
    { name: 'SVP Hospital (Riverfront)', coords: [23.0185, 72.5714], type: 'hospital' },
    { name: 'UN Mehta Heart Institute', coords: [23.0550, 72.6040], type: 'hospital' },
    { name: 'Apollo Hospital (Bhat)', coords: [23.1110, 72.6280], type: 'hospital' },
    { name: 'Zydus Hospital (Thaltej)', coords: [23.0645, 72.5220], type: 'hospital' },
    { name: 'Ahmedabad Int Airport (AMD)', coords: [23.0734, 72.6266], type: 'transit' },
    { name: 'Sarkhej Cross Road (SW Hub)', coords: [22.9850, 72.5020], type: 'emergency' },
    { name: 'Kalupur Central Railway Station', coords: [23.0230, 72.5990], type: 'transit' },
    { name: 'SG Highway Hotspot (Prahladnagar)', coords: [23.0120, 72.5100], type: 'emergency' },
  ],
  GANDHINAGAR: [
    { name: 'Civil Hospital Gandhinagar (Sector 12)', coords: [23.2156, 72.6369], type: 'hospital' },
    { name: 'Gandhinagar Police Station HQ (Sector 18/27)', coords: [23.2210, 72.6480], type: 'security' },
    { name: 'Gujarat Vidhan Sabha & Sachivalaya', coords: [23.2250, 72.6580], type: 'security' },
    { name: 'GIFT City IFSC Hub', coords: [23.1610, 72.6840], type: 'transit' },
    { name: 'Mahatma Mandir Convention Centre', coords: [23.2150, 72.6500], type: 'security' },
    { name: 'Koba Circle Highway Junction', coords: [23.1550, 72.6320], type: 'junction' },
  ],
  SURAT: [
    { name: 'New Civil Hospital Surat (Majura Gate)', coords: [21.1780, 72.8220], type: 'hospital' },
    { name: 'SMIMER Hospital Surat', coords: [21.1960, 72.8520], type: 'hospital' },
    { name: 'Kiran Super Specialty Hospital', coords: [21.2260, 72.8360], type: 'hospital' },
    { name: 'Surat International Airport (STV)', coords: [21.1140, 72.7420], type: 'transit' },
    { name: 'Hazira Deep Port & Industrial Hub', coords: [21.1000, 72.6200], type: 'transit' },
    { name: 'Surat Central Railway Station', coords: [21.2050, 72.8410], type: 'transit' },
    { name: 'Vapi GIDC Trauma Hospital', coords: [20.3700, 72.9150], type: 'hospital' },
    { name: 'Valsad Civil Hospital', coords: [20.6120, 72.9300], type: 'hospital' },
  ],
  VADODARA: [
    { name: 'SSG Hospital Vadodara', coords: [22.3110, 73.1920], type: 'hospital' },
    { name: 'Sterling Hospital (Alkapuri)', coords: [22.3180, 73.1680], type: 'hospital' },
    { name: 'Vadodara Airport (BDQ)', coords: [22.3360, 73.2260], type: 'transit' },
    { name: 'Vadodara Central Junction', coords: [22.3100, 73.1810], type: 'transit' },
    { name: 'NE-1 Expressway Toll Terminal', coords: [22.3480, 73.1980], type: 'highway' },
    { name: 'Shree Krishna Hospital (Karamsad)', coords: [22.5480, 72.9020], type: 'hospital' },
  ],
  RAJKOT: [
    { name: 'AIIMS Rajkot (Khandheri)', coords: [22.3820, 70.7380], type: 'hospital' },
    { name: 'PDU Civil Hospital Rajkot', coords: [22.2980, 70.8020], type: 'hospital' },
    { name: 'Rajkot Int Airport (Hirasar)', coords: [22.3480, 70.9980], type: 'transit' },
    { name: 'GG Hospital Jamnagar', coords: [22.4680, 70.0620], type: 'hospital' },
    { name: 'Jamnagar IAF & Civil Airport', coords: [22.4650, 70.0120], type: 'transit' },
    { name: 'Reliance Jamnagar Complex', coords: [22.3550, 69.8650], type: 'transit' },
    { name: 'Sir T Hospital Bhavnagar', coords: [21.7680, 72.1480], type: 'hospital' },
    { name: 'Civil Hospital Junagadh', coords: [21.5280, 70.4610], type: 'hospital' },
  ],
  KUTCH_NORTH: [
    { name: 'GK General Hospital Bhuj', coords: [23.2540, 69.6640], type: 'hospital' },
    { name: 'Bhuj Airport (BHJ)', coords: [23.2870, 69.6700], type: 'transit' },
    { name: 'Kandla Major Port (DPA)', coords: [23.0100, 70.2200], type: 'transit' },
    { name: 'Mundra Mega Port (APSEZ)', coords: [22.8400, 69.7000], type: 'transit' },
    { name: 'Civil Hospital Vadnagar (Mehsana)', coords: [23.7850, 72.6350], type: 'hospital' },
    { name: 'Palanpur Civil Trauma Hospital', coords: [24.1750, 72.4350], type: 'hospital' },
    { name: 'Mehsana Railway Junction', coords: [23.6000, 72.3900], type: 'transit' },
  ],
};

// Popular Long Emergency Arterial Routes across Gujarat State Metros
const LONG_ROUTE_PRESETS = [
  {
    id: 'long-1',
    name: 'Sarkhej Cross Road → Civil Hospital Asarwa (17.4 km)',
    subtitle: 'South-West Hub to Asarwa Civil via 132ft Ring Road & Riverfront Corridor',
    start: { name: 'Sarkhej Cross Road (SW Hub)', coords: [22.9850, 72.5020] },
    dest: { name: 'Civil Hospital Ahmedabad (Asarwa)', coords: [23.0534, 72.6025] },
    distanceEstimate: '17.4 km',
    estimatedMinutes: '22 min',
  },
  {
    id: 'long-2',
    name: 'Gandhinagar Police Station → GMERS Sola Civil Hospital (22.2 km)',
    subtitle: 'State Police Bhavan HQ down SG Highway to Sola Trauma Center',
    start: { name: 'Gandhinagar Police Station HQ (Sector 18/27)', coords: [23.2210, 72.6480] },
    dest: { name: 'GMERS Sola Civil Hospital (SG Highway)', coords: [23.0760, 72.5260] },
    distanceEstimate: '22.2 km',
    estimatedMinutes: '26 min',
  },
  {
    id: 'long-3',
    name: 'Sanand GIDC Industrial Hub → Zydus Hospital Thaltej (24.5 km)',
    subtitle: 'Auto Manufacturing Belt to West Ahmedabad Super-Specialty',
    start: { name: 'Sanand GIDC Industrial Gate', coords: [22.9860, 72.3800] },
    dest: { name: 'Zydus Hospital (Thaltej)', coords: [23.0645, 72.5220] },
    distanceEstimate: '24.5 km',
    estimatedMinutes: '28 min',
  },
  {
    id: 'long-4',
    name: 'GIFT City Multimodal Hub → SVP Hospital Riverfront (23.8 km)',
    subtitle: 'International Finance Zone to Sabarmati Riverfront Apex Trauma',
    start: { name: 'GIFT City IFSC Hub', coords: [23.1610, 72.6840] },
    dest: { name: 'SVP Hospital (Riverfront)', coords: [23.0185, 72.5714] },
    distanceEstimate: '23.8 km',
    estimatedMinutes: '27 min',
  },
];

// Inter-District Apex Emergency Transfer Corridors across Gujarat State
const INTER_DISTRICT_CORRIDORS = [
  {
    name: 'Vadodara SSG → Ahmedabad UN Mehta Heart (NE-1)',
    corridorName: 'NE-1 Expressway High-Speed Corridor',
    start: { name: 'SSG Hospital Vadodara', coords: [22.3072, 73.1812] },
    dest: { name: 'UN Mehta Heart Institute (Asarwa)', coords: [23.0550, 72.6040] },
    distanceEstimate: '112 km',
  },
  {
    name: 'Rajkot AIIMS → Ahmedabad Civil Trauma (NH-27)',
    corridorName: 'NH-27 Saurashtra Golden Corridor',
    start: { name: 'AIIMS Rajkot (Khandheri)', coords: [22.3820, 70.7380] },
    dest: { name: 'Civil Hospital Ahmedabad (Asarwa)', coords: [23.0534, 72.6025] },
    distanceEstimate: '228 km',
  },
  {
    name: 'Surat New Civil → Ahmedabad SVP Hospital (NH-48)',
    corridorName: 'NH-48 / NE-1 South Gujarat Arterial',
    start: { name: 'New Civil Hospital Surat', coords: [21.1780, 72.8220] },
    dest: { name: 'SVP Hospital (Riverfront)', coords: [23.0185, 72.5714] },
    distanceEstimate: '265 km',
  },
  {
    name: 'Kutch Kandla Port → Bhuj GK General Hospital',
    corridorName: 'NH-41 Coastal Emergency Arterial',
    start: { name: 'Kandla Major Port (DPA)', coords: [23.0100, 70.2200] },
    dest: { name: 'GK General Hospital Bhuj', coords: [23.2540, 69.6640] },
    distanceEstimate: '65 km',
  },
];

// Flattened list for backwards compatibility
const PRESET_LOCATIONS = [
  ...GUJARAT_EMERGENCY_PRESETS.AHMEDABAD,
  ...GUJARAT_EMERGENCY_PRESETS.GANDHINAGAR,
  ...GUJARAT_EMERGENCY_PRESETS.SURAT,
  ...GUJARAT_EMERGENCY_PRESETS.VADODARA,
  ...GUJARAT_EMERGENCY_PRESETS.RAJKOT,
  ...GUJARAT_EMERGENCY_PRESETS.KUTCH_NORTH,
];

/**
 * Calculates bearing between two coordinates in degrees
 */
function calculateBearing(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const toDeg = (rad) => (rad * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  const brng = toDeg(Math.atan2(y, x));
  return (brng + 360) % 360;
}

export default function AmbulanceRoutePlannerView() {
  const [startName, setStartName] = useState('Ahmedabad International Airport');
  const [startCoords, setStartCoords] = useState([23.0734, 72.6266]);

  const [destName, setDestName] = useState('Civil Hospital (Asarwa)');
  const [destCoords, setDestCoords] = useState([23.0534, 72.6025]);

  const [activeRegionTab, setActiveRegionTab] = useState('AHMEDABAD');
  const [activeVipList, setActiveVipList] = useState([]);
  const [routeResult, setRouteResult] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  // --- Geolocation & Hospitals ---
  const [liveLocation, setLiveLocation] = useState(null);
  const [isLocating, setIsLocating] = useState(false);
  const [hospitalsList, setHospitalsList] = useState([]);
  const [showHospitalSelector, setShowHospitalSelector] = useState(false);

  // --- Live Navigation & Driving Mode State ---
  const [isNavigating, setIsNavigating] = useState(false);
  const [navState, setNavState] = useState('STOPPED'); // 'PLAYING', 'PAUSED', 'COMPLETED', 'STOPPED'
  const [simSpeed, setSimSpeed] = useState(2); // 1x, 2x, 4x
  const [navProgressPct, setNavProgressPct] = useState(0);
  const [currentCoordIndex, setCurrentCoordIndex] = useState(0);
  const [ambulancePos, setAmbulancePos] = useState(null);
  const [ambulanceHeading, setAmbulanceHeading] = useState(0);
  const [vehicleSpeedKmh, setVehicleSpeedKmh] = useState(52);
  const [remainingDistanceKm, setRemainingDistanceKm] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [sirenEnabled, setSirenEnabled] = useState(false);
  const [activeSignals, setActiveSignals] = useState([]);

  // Audio & Animation Refs
  const sirenAudioCtxRef = useRef(null);
  const sirenOscRef = useRef(null);
  const lastAnnouncedStepRef = useRef(-1);

  // Load active VIP movements and initial hospitals
  const loadActiveVIPs = async () => {
    try {
      const vips = await fetchActiveVIPMovements();
      setActiveVipList(vips || []);
    } catch (err) {
      console.warn('Failed to load active VIP list:', err);
    }
  };

  const loadHospitals = async (lat, lng) => {
    try {
      const list = await fetchNearestHospitals(lat, lng);
      setHospitalsList(list || []);
    } catch (err) {
      console.warn('Failed to load hospitals:', err);
    }
  };

  useEffect(() => {
    loadActiveVIPs();
    loadHospitals(startCoords[0], startCoords[1]);
    handleCalculateRoute([23.0734, 72.6266], [23.0534, 72.6025]);

    return () => {
      stopNavigation();
    };
  }, []);

  // Web Speech API Voice Prompt Helper
  const speakInstruction = (text) => {
    if (!voiceEnabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (err) {
      console.warn('Speech synthesis error:', err);
    }
  };

  // Emergency Siren Sound Synthesizer via Web Audio API
  const startSirenAudio = () => {
    try {
      if (!sirenAudioCtxRef.current) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        sirenAudioCtxRef.current = new AudioContext();
      }
      const ctx = sirenAudioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }
      if (sirenOscRef.current) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';

      // Siren sweep modulation
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(650, now);
      osc.frequency.linearRampToValueAtTime(950, now + 0.6);
      osc.frequency.linearRampToValueAtTime(650, now + 1.2);

      // Connect LFO for continuous siren warble
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 1.2;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;

      lfo.connect(osc.frequency);
      lfo.start();

      gain.gain.setValueAtTime(0.08, now);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      sirenOscRef.current = { osc, lfo, gain };
    } catch (err) {
      console.warn('Web Audio siren error:', err);
    }
  };

  const stopSirenAudio = () => {
    try {
      if (sirenOscRef.current) {
        sirenOscRef.current.osc.stop();
        sirenOscRef.current.lfo.stop();
        sirenOscRef.current.osc.disconnect();
        sirenOscRef.current = null;
      }
    } catch (err) {
      // Ignored
    }
  };

  const toggleSiren = () => {
    if (sirenEnabled) {
      stopSirenAudio();
      setSirenEnabled(false);
    } else {
      startSirenAudio();
      setSirenEnabled(true);
    }
  };

  // Geolocation Handler
  const handleGetLiveLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage('Geolocation is not supported by your browser.');
      return;
    }

    setIsLocating(true);
    setErrorMessage(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const coords = [Number(latitude.toFixed(6)), Number(longitude.toFixed(6))];

        setLiveLocation({
          lat: latitude,
          lng: longitude,
          accuracy: Math.round(accuracy),
          timestamp: new Date().toLocaleTimeString(),
        });

        setStartName('📍 My Live Location (GPS)');
        setStartCoords(coords);
        setIsLocating(false);

        // Load nearest hospitals from user's live position
        loadHospitals(latitude, longitude);

        // Auto calculate route
        handleCalculateRoute(coords, destCoords, '📍 My Live Location (GPS)', destName);

        speakInstruction('Live GPS location acquired. Calculating fastest emergency green corridor.');
      },
      (err) => {
        setIsLocating(false);
        console.warn('Geolocation error:', err);
        setErrorMessage('Unable to retrieve your live GPS location. Using preset location.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  // Route Calculation Handler
  const handleCalculateRoute = async (customStart, customDest, customStartName, customDestName) => {
    setIsCalculating(true);
    setErrorMessage(null);

    const sCoords = customStart || startCoords;
    const dCoords = customDest || destCoords;
    const sName = customStartName || startName;
    const dName = customDestName || destName;

    try {
      const res = await calculateAmbulanceRoute(
        { name: sName, lat: sCoords[0], lng: sCoords[1] },
        { name: dName, lat: dCoords[0], lng: dCoords[1] }
      );

      setRouteResult(res);
      if (res.recommendedRoute) {
        setSelectedRouteId(res.recommendedRoute.id);
        setActiveSignals(res.recommendedRoute.signals || []);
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
      loadHospitals(preset.coords[0], preset.coords[1]);
      handleCalculateRoute(preset.coords, destCoords, preset.name, destName);
    } else {
      setDestName(preset.name);
      setDestCoords(preset.coords);
      handleCalculateRoute(startCoords, preset.coords, startName, preset.name);
    }
  };

  const handleSelectLongRoute = (route) => {
    setStartName(route.start.name);
    setStartCoords(route.start.coords);
    setDestName(route.dest.name);
    setDestCoords(route.dest.coords);
    loadHospitals(route.start.coords[0], route.start.coords[1]);
    handleCalculateRoute(route.start.coords, route.dest.coords, route.start.name, route.dest.name);
    speakInstruction(`Long emergency corridor engaged from ${route.start.name} to ${route.dest.name}.`);
  };

  const handleSelectInterDistrictCorridor = (corridor) => {
    setStartName(corridor.start.name);
    setStartCoords(corridor.start.coords);
    setDestName(corridor.dest.name);
    setDestCoords(corridor.dest.coords);
    loadHospitals(corridor.start.coords[0], corridor.start.coords[1]);
    handleCalculateRoute(corridor.start.coords, corridor.dest.coords, corridor.start.name, corridor.dest.name);
    speakInstruction(`Inter-district emergency corridor engaged from ${corridor.start.name} to ${corridor.dest.name}.`);
  };

  const handleSelectHospital = (hospital) => {
    setDestName(hospital.name);
    setDestCoords(hospital.coords);
    setShowHospitalSelector(false);
    handleCalculateRoute(startCoords, hospital.coords, startName, hospital.name);
    speakInstruction(`Emergency destination updated to ${hospital.name}. Green corridor preemption requested.`);
  };

  // Open direct Google Maps Turn-by-Turn Directions in external tab/native mobile app
  const handleOpenGoogleMaps = (customStart, customDest) => {
    const s = customStart || startCoords;
    const d = customDest || destCoords;
    const originStr = encodeURIComponent(`${s[0]},${s[1]}`);
    const destStr = encodeURIComponent(`${d[0]},${d[1]}`);
    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${destStr}&travelmode=driving`;
    window.open(googleMapsUrl, '_blank', 'noopener,noreferrer');
  };

  const activeRoute = routeResult?.allRoutes?.find((r) => r.id === selectedRouteId) || routeResult?.recommendedRoute;

  // ----------------------------------------------------
  // Live Emergency Navigation Engine (Step-by-Step Simulation)
  // ----------------------------------------------------
  const startNavigation = () => {
    if (!activeRoute || !activeRoute.coordinates || activeRoute.coordinates.length < 2) return;

    setIsNavigating(true);
    setNavState('PLAYING');
    setCurrentCoordIndex(0);
    setNavProgressPct(0);
    lastAnnouncedStepRef.current = -1;

    const firstPt = activeRoute.coordinates[0];
    const secondPt = activeRoute.coordinates[1];
    setAmbulancePos(firstPt);
    setAmbulanceHeading(calculateBearing(firstPt[0], firstPt[1], secondPt[0], secondPt[1]));
    setRemainingDistanceKm(activeRoute.distanceKm);
    setRemainingSeconds(Math.round(activeRoute.totalDurationMinutes * 60));
    setCurrentStepIndex(0);

    // Initial voice prompt
    speakInstruction(`Emergency navigation started to ${destName}. Green corridor active. Speed priority engaged.`);

    if (sirenEnabled) {
      startSirenAudio();
    }
  };

  const pauseNavigation = () => {
    setNavState('PAUSED');
  };

  const resumeNavigation = () => {
    setNavState('PLAYING');
  };

  const stopNavigation = () => {
    setIsNavigating(false);
    setNavState('STOPPED');
    setAmbulancePos(null);
    setCurrentCoordIndex(0);
    stopSirenAudio();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  };

  // Simulation Animation Loop
  useEffect(() => {
    if (!isNavigating || navState !== 'PLAYING' || !activeRoute?.coordinates) return;

    const coords = activeRoute.coordinates;
    const totalPoints = coords.length;
    const steps = activeRoute.steps || [];

    const intervalMs = Math.max(120, Math.floor(700 / simSpeed));

    const timer = setInterval(() => {
      setCurrentCoordIndex((prevIndex) => {
        const nextIndex = prevIndex + 1;

        if (nextIndex >= totalPoints) {
          // Reached destination
          setNavState('COMPLETED');
          setNavProgressPct(100);
          setRemainingDistanceKm(0);
          setRemainingSeconds(0);
          speakInstruction(`You have arrived at ${destName}. Emergency trauma protocol standby.`);
          return prevIndex;
        }

        const currentPos = coords[nextIndex];
        const nextPos = coords[Math.min(nextIndex + 1, totalPoints - 1)];

        setAmbulancePos(currentPos);
        setAmbulanceHeading(calculateBearing(currentPos[0], currentPos[1], nextPos[0], nextPos[1]));

        const progress = (nextIndex / (totalPoints - 1)) * 100;
        setNavProgressPct(Number(progress.toFixed(1)));

        const remainingRatio = 1 - nextIndex / (totalPoints - 1);
        setRemainingDistanceKm(Number((activeRoute.distanceKm * remainingRatio).toFixed(2)));
        setRemainingSeconds(Math.round(activeRoute.totalDurationMinutes * 60 * remainingRatio));

        const baseSpeed = 48 + (nextIndex % 5) * 4;
        setVehicleSpeedKmh(Math.min(85, baseSpeed));

        if (steps.length > 0) {
          const stepIndex = Math.min(
            steps.length - 1,
            Math.floor((nextIndex / totalPoints) * steps.length)
          );
          setCurrentStepIndex(stepIndex);

          if (stepIndex !== lastAnnouncedStepRef.current) {
            lastAnnouncedStepRef.current = stepIndex;
            const step = steps[stepIndex];
            if (step) {
              speakInstruction(step.instruction);
            }
          }
        }

        return nextIndex;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [isNavigating, navState, activeRoute, simSpeed, destName]);

  const currentStep = activeRoute?.steps?.[currentStepIndex] || activeRoute?.steps?.[0];

  return (
    <main className="view-container animate-fade-in" style={{ padding: '16px 24px' }}>
      {/* Top Header & Tactical Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h1 className="view-title" style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 20 }}>
            <span style={{ fontSize: 24 }}>🚑</span>
            Gujarat State Ambulance Green Corridor & VIP Bypass Engine
          </h1>
          <p className="view-subtitle" style={{ fontSize: 12, color: '#94A3B8' }}>
            100% On-Road Street Routing • VISWAS Netram Police Integration • Multi-District Emergency Corridors
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Geolocation Button */}
          <button
            className="btn-primary"
            onClick={handleGetLiveLocation}
            disabled={isLocating}
            style={{
              background: liveLocation ? 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)' : 'linear-gradient(135deg, #0D9488 0%, #059669 100%)',
              padding: '7px 12px',
              fontSize: 12,
            }}
            title="Detect current live GPS location"
          >
            <LocateFixed size={14} className={isLocating ? 'spin' : ''} />
            <span>{isLocating ? 'Acquiring GPS...' : liveLocation ? 'GPS Acquired' : 'Use My GPS'}</span>
          </button>

          {/* Hospitals Drawer Button */}
          <button
            className="btn-secondary"
            onClick={() => setShowHospitalSelector(!showHospitalSelector)}
            style={{ padding: '7px 12px', fontSize: 12 }}
          >
            <Zap size={14} />
            <span>Nearest Hospitals ({hospitalsList.length})</span>
          </button>

          {/* VIP Corridor Status */}
          {activeVipList.length > 0 ? (
            <div className="status-indicator warning" style={{ background: 'rgba(225, 29, 72, 0.15)', color: '#F43F5E', border: '1px solid rgba(225, 29, 72, 0.3)' }}>
              <span className="status-dot red"></span>
              {activeVipList.length} VIP Corridor(s) Active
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

      {/* Prominent Live Navigation HUD Banner (When Driving Mode is Engaged) */}
      {isNavigating && (
        <div
          className="card"
          style={{
            background: 'linear-gradient(135deg, rgba(2, 44, 34, 0.95) 0%, rgba(15, 23, 42, 0.95) 100%)',
            border: '2px solid #10B981',
            boxShadow: '0 0 30px rgba(16, 185, 129, 0.25)',
            padding: '16px 20px',
            marginBottom: 16,
            borderRadius: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            {/* Left: Maneuver Icon & Current Instruction */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: 12,
                  background: '#10B981',
                  color: '#022C22',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 0 15px rgba(16, 185, 129, 0.6)',
                }}
              >
                {currentStep?.maneuver?.includes('left') ? (
                  <CornerUpLeft size={30} strokeWidth={2.5} />
                ) : currentStep?.maneuver?.includes('right') ? (
                  <CornerUpRight size={30} strokeWidth={2.5} />
                ) : currentStep?.maneuver === 'arrive' ? (
                  <MapPin size={30} strokeWidth={2.5} />
                ) : (
                  <ArrowUp size={30} strokeWidth={2.5} />
                )}
              </div>

              <div>
                <div style={{ fontSize: 11, color: '#34D399', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 1 }}>
                  NEXT MANEUVER // GREEN WAVE CLEARANCE ACTIVE
                </div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#F8FAFC', marginTop: 2 }}>
                  {currentStep?.instruction || 'Proceed straight along emergency corridor'}
                </div>
                <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 2 }}>
                  Corridor: <b style={{ color: '#E2E8F0' }}>{currentStep?.roadName || 'Direct Arterial'}</b> • Next turn in ~{currentStep?.distanceMeters || 300}m
                </div>
              </div>
            </div>

            {/* Middle: Live Stats Counters */}
            <div style={{ display: 'flex', gap: 20, alignItems: 'center' }}>
              <div style={{ textAlign: 'center', background: 'rgba(0,0,0,0.3)', padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 10, color: '#94A3B8', textTransform: 'uppercase' }}>ETA Remaining</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#10B981' }}>
                  {Math.floor(remainingSeconds / 60)}m {remainingSeconds % 60}s
                </div>
              </div>

              <div style={{ textAlign: 'center', background: 'rgba(0,0,0,0.3)', padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 10, color: '#94A3B8', textTransform: 'uppercase' }}>Distance</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#38BDF8' }}>
                  {remainingDistanceKm} km
                </div>
              </div>

              <div style={{ textAlign: 'center', background: 'rgba(0,0,0,0.3)', padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 10, color: '#94A3B8', textTransform: 'uppercase' }}>Speed</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#F59E0B' }}>
                  {vehicleSpeedKmh} <span style={{ fontSize: 11 }}>km/h</span>
                </div>
              </div>
            </div>

            {/* Right: Simulation Controls */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {navState === 'PLAYING' ? (
                <button className="btn-secondary" onClick={pauseNavigation} style={{ padding: '8px 12px' }}>
                  <Pause size={15} />
                  <span>Pause</span>
                </button>
              ) : (
                <button className="btn-secondary" onClick={resumeNavigation} style={{ padding: '8px 12px', background: 'rgba(16, 185, 129, 0.2)', border: '1px solid #10B981' }}>
                  <Play size={15} />
                  <span>Resume</span>
                </button>
              )}

              {/* Speed multiplier */}
              <button
                className="btn-secondary"
                onClick={() => setSimSpeed(simSpeed === 1 ? 2 : simSpeed === 2 ? 4 : 1)}
                style={{ padding: '8px 10px', fontSize: 12, fontWeight: 700 }}
                title="Simulation Speed"
              >
                <FastForward size={14} />
                <span>{simSpeed}x</span>
              </button>

              {/* Voice toggle */}
              <button
                className="btn-secondary"
                onClick={() => setVoiceEnabled(!voiceEnabled)}
                style={{ padding: '8px 10px', color: voiceEnabled ? '#10B981' : '#94A3B8' }}
                title={voiceEnabled ? 'Voice Guidance Enabled' : 'Voice Muted'}
              >
                {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>

              {/* Siren toggle */}
              <button
                className="btn-secondary"
                onClick={toggleSiren}
                style={{
                  padding: '8px 10px',
                  background: sirenEnabled ? 'rgba(225, 29, 72, 0.25)' : 'rgba(255,255,255,0.05)',
                  border: sirenEnabled ? '1px solid #E11D48' : '1px solid rgba(255,255,255,0.1)',
                  color: sirenEnabled ? '#FDA4AF' : '#94A3B8',
                }}
                title={sirenEnabled ? 'Emergency Siren Sound ON' : 'Emergency Siren Sound OFF'}
              >
                <Radio size={16} className={sirenEnabled ? 'spin' : ''} />
                <span style={{ fontSize: 11 }}>{sirenEnabled ? 'Siren ON' : 'Siren'}</span>
              </button>

              {/* Google Maps Live App Navigation */}
              <button
                className="btn-secondary"
                onClick={() => handleOpenGoogleMaps(ambulancePos || startCoords, destCoords)}
                style={{
                  padding: '8px 12px',
                  background: 'rgba(37, 99, 235, 0.25)',
                  border: '1px solid #3B82F6',
                  color: '#93C5FD',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontWeight: 600,
                }}
                title="Launch Live Navigation in Google Maps"
              >
                <ExternalLink size={14} />
                <span>Google Maps</span>
              </button>

              <button
                className="btn-danger"
                onClick={stopNavigation}
                style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <Square size={14} />
                <span>Exit HUD</span>
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div style={{ marginTop: 12, width: '100%', height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2, overflow: 'hidden' }}>
            <div
              style={{
                width: `${navProgressPct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #10B981, #38BDF8)',
                transition: 'width 0.3s ease',
              }}
            ></div>
          </div>
        </div>
      )}

      {/* Emergency Nearest Hospitals Drawer / Modal */}
      {showHospitalSelector && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            padding: 16,
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.95) 0%, rgba(2, 44, 34, 0.8) 100%)',
            border: '1px solid #0D9488',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, color: '#34D399' }}>
              <Zap size={16} />
              Gujarat Apex Hospitals & Trauma Centers (Ranked by Distance from Origin)
            </h3>
            <button
              onClick={() => setShowHospitalSelector(false)}
              style={{ background: 'transparent', border: 'none', color: '#94A3B8', cursor: 'pointer', fontSize: 12 }}
            >
              ✕ Close
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 }}>
            {hospitalsList.map((hosp) => {
              const isCurrentDest = destName === hosp.name;
              return (
                <div
                  key={hosp.id}
                  onClick={() => handleSelectHospital(hosp)}
                  style={{
                    padding: 12,
                    borderRadius: 8,
                    cursor: 'pointer',
                    background: isCurrentDest ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.03)',
                    border: isCurrentDest ? '1.5px solid #10B981' : '1px solid rgba(255,255,255,0.08)',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: '#F8FAFC' }}>{hosp.name}</div>
                      <div style={{ fontSize: 11, color: '#64748B' }}>{hosp.campus || hosp.address}</div>
                    </div>
                    {hosp.isNearest && (
                      <span style={{ fontSize: 9, background: '#10B981', color: '#022C22', padding: '2px 5px', borderRadius: 3, fontWeight: 800 }}>
                        NEAREST
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 12, marginTop: 8, fontSize: 11, color: '#CBD5E1' }}>
                    <span>📍 <b>{hosp.distanceKm} km</b> away</span>
                    <span>⏱️ ~<b>{hosp.estimatedMinutes} min</b> ETA</span>
                  </div>

                  <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10 }}>
                    <span style={{ color: '#38BDF8', background: 'rgba(56, 189, 248, 0.1)', padding: '2px 6px', borderRadius: 3 }}>
                      🛏️ {hosp.icuBedsAvailable || hosp.bedsAvailable || 80} ICU Beds Available
                    </span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenGoogleMaps(startCoords, hosp.coords);
                        }}
                        title="Open Route to this hospital in Google Maps"
                        style={{
                          background: 'rgba(59, 130, 246, 0.2)',
                          border: '1px solid #3B82F6',
                          color: '#93C5FD',
                          borderRadius: 4,
                          padding: '3px 7px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 3,
                          fontSize: 10,
                          fontWeight: 600,
                        }}
                      >
                        <ExternalLink size={10} />
                        <span>Maps</span>
                      </button>
                      <span style={{ color: '#10B981', fontWeight: 600 }}>Dispatch →</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Prominent VIP Alert Banner (If shortest or standard route is affected) */}
      {routeResult?.vipWarning?.hasWarning && (
        <div 
          className="alert-banner vip-warning-box"
          style={{
            background: 'linear-gradient(90deg, rgba(225, 29, 72, 0.2) 0%, rgba(15, 23, 42, 0.8) 100%)',
            border: '1px solid #E11D48',
            borderRadius: 8,
            padding: '14px 18px',
            marginBottom: 16,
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

      {/* Main Grid: Left Controls & Navigation Directions, Right Interactive Map */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.3fr', gap: 20 }}>
        {/* Left Column: Route Planner Form & Step-by-Step Directions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Dispatch Origin & Destination Card */}
          <div className="card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 6 }}>
              <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                <Zap size={16} color="var(--brand-teal)" />
                Gujarat Emergency Dispatch Parameters
              </h3>

              {liveLocation && (
                <span style={{ fontSize: 10, color: '#38BDF8', background: 'rgba(56, 189, 248, 0.15)', padding: '2px 6px', borderRadius: 4 }}>
                  GPS: ±{liveLocation.accuracy}m
                </span>
              )}
            </div>

            {/* Region & Preset Tabs */}
            <div style={{ display: 'flex', gap: 4, marginBottom: 14, overflowX: 'auto', paddingBottom: 4 }}>
              {[
                { id: 'AHMEDABAD', label: 'Ahmedabad' },
                { id: 'GANDHINAGAR', label: 'Gandhinagar' },
                { id: 'SURAT', label: 'Surat' },
                { id: 'VADODARA', label: 'Vadodara' },
                { id: 'RAJKOT', label: 'Rajkot' },
                { id: 'KUTCH_NORTH', label: 'Kutch / North' },
                { id: 'LONG_ROUTES', label: '🛣️ Long Routes' },
                { id: 'INTER_DISTRICT', label: '⚡ Inter-District' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRegionTab(tab.id)}
                  style={{
                    background: activeRegionTab === tab.id ? '#0284c7' : 'rgba(255,255,255,0.05)',
                    color: activeRegionTab === tab.id ? '#ffffff' : '#94A3B8',
                    border: '1px solid ' + (activeRegionTab === tab.id ? '#38bdf8' : 'rgba(255,255,255,0.08)'),
                    padding: '4px 8px',
                    borderRadius: 4,
                    fontSize: 11,
                    fontWeight: activeRegionTab === tab.id ? 700 : 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* 1. Long Routes Presets Drawer (Requested by User) */}
            {activeRegionTab === 'LONG_ROUTES' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: '#38BDF8', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Route size={13} />
                  <span>Cross-City & Long-Distance Emergency Corridors:</span>
                </div>
                {LONG_ROUTE_PRESETS.map((lr) => (
                  <div
                    key={lr.id}
                    onClick={() => handleSelectLongRoute(lr)}
                    style={{
                      background: 'rgba(2, 132, 199, 0.12)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      borderRadius: 6,
                      padding: '8px 12px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#F8FAFC' }}>
                        {lr.name}
                      </div>
                      <div style={{ fontSize: 10, color: '#94A3B8', marginTop: 2 }}>
                        {lr.subtitle} • ⏱️ ~{lr.estimatedMinutes}
                      </div>
                    </div>
                    <span style={{ fontSize: 11, color: '#38BDF8', fontWeight: 800, whiteSpace: 'nowrap' }}>
                      Dispatch →
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* 2. Special Inter-District Corridors Selector */}
            {activeRegionTab === 'INTER_DISTRICT' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: '#38BDF8', fontWeight: 600 }}>
                  High-Speed State Expressways & Inter-City Emergency Corridors:
                </div>
                {INTER_DISTRICT_CORRIDORS.map((corridor, cIdx) => (
                  <div
                    key={`corridor-${cIdx}`}
                    onClick={() => handleSelectInterDistrictCorridor(corridor)}
                    style={{
                      background: 'rgba(2, 132, 199, 0.1)',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                      borderRadius: 6,
                      padding: '8px 10px',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#F8FAFC' }}>
                        {corridor.name}
                      </div>
                      <div style={{ fontSize: 10, color: '#94A3B8', marginTop: 2 }}>
                        🛣️ {corridor.corridorName} • ~{corridor.distanceEstimate}
                      </div>
                    </div>
                    <span style={{ fontSize: 11, color: '#38BDF8', fontWeight: 700 }}>
                      Engage →
                    </span>
                  </div>
                ))}
              </div>
            )}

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
                {activeRegionTab !== 'INTER_DISTRICT' && activeRegionTab !== 'LONG_ROUTES' && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {(GUJARAT_EMERGENCY_PRESETS[activeRegionTab] || []).slice(4).map((p, idx) => (
                      <button
                        key={`p-start-${idx}`}
                        type="button"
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
                )}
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
                {activeRegionTab !== 'INTER_DISTRICT' && activeRegionTab !== 'LONG_ROUTES' && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {(GUJARAT_EMERGENCY_PRESETS[activeRegionTab] || []).slice(0, 4).map((p, idx) => (
                      <button
                        key={`p-dest-${idx}`}
                        type="button"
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
                )}
              </div>

              {/* Action Buttons: Find Best Route + Start Live Navigation + Navigate with Google Maps */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10, marginTop: 8 }}>
                <button 
                  className="btn-primary" 
                  onClick={() => handleCalculateRoute()}
                  disabled={isCalculating}
                  style={{
                    padding: '12px 14px',
                    fontSize: 12,
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #0D9488 0%, #059669 100%)',
                    boxShadow: '0 4px 15px rgba(13, 148, 136, 0.3)',
                    justifyContent: 'center',
                  }}
                >
                  <Navigation size={15} className={isCalculating ? 'spin' : ''} />
                  <span>{isCalculating ? 'Computing...' : 'Recalculate'}</span>
                </button>

                <button 
                  className="btn-primary" 
                  onClick={isNavigating ? stopNavigation : startNavigation}
                  style={{
                    padding: '12px 14px',
                    fontSize: 12,
                    fontWeight: 700,
                    background: isNavigating 
                      ? 'linear-gradient(135deg, #BE123C 0%, #9F1239 100%)' 
                      : 'linear-gradient(135deg, #0284C7 0%, #0369A1 100%)',
                    boxShadow: '0 4px 15px rgba(2, 132, 199, 0.35)',
                    justifyContent: 'center',
                  }}
                >
                  {isNavigating ? (
                    <>
                      <Square size={15} />
                      <span>Stop Simulation</span>
                    </>
                  ) : (
                    <>
                      <Play size={15} />
                      <span>Live Simulation</span>
                    </>
                  )}
                </button>

                <button
                  className="btn-secondary"
                  onClick={() => handleOpenGoogleMaps()}
                  title="Launch Turn-by-Turn Driving Directions in Google Maps"
                  style={{
                    padding: '12px 14px',
                    fontSize: 12,
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #1E3A8A 0%, #2563EB 100%)',
                    border: '1px solid #3B82F6',
                    color: '#FFFFFF',
                    boxShadow: '0 4px 15px rgba(37, 99, 235, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <ExternalLink size={15} />
                  <span>Google Maps</span>
                </button>
              </div>
            </div>
          </div>

          {/* Turn-by-Turn Maneuvers & Corridor Clearance Steps */}
          {activeRoute && activeRoute.steps && (
            <div className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 6, color: '#38BDF8' }}>
                  <Compass size={15} />
                  Turn-by-Turn Navigation Instructions ({activeRoute.steps.length} Steps)
                </h3>
                <span style={{ fontSize: 11, color: '#10B981' }}>
                  🟢 100% On-Road Green Corridor
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                {activeRoute.steps.map((step, sIdx) => {
                  const isCurrent = isNavigating && currentStepIndex === sIdx;
                  return (
                    <div
                      key={`step-${sIdx}`}
                      onClick={() => speakInstruction(step.instruction)}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 6,
                        background: isCurrent ? 'rgba(16, 185, 129, 0.15)' : 'rgba(255,255,255,0.02)',
                        border: isCurrent ? '1.5px solid #10B981' : '1px solid rgba(255,255,255,0.06)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ color: isCurrent ? '#10B981' : '#94A3B8' }}>
                          {step.maneuver.includes('left') ? (
                            <CornerUpLeft size={16} />
                          ) : step.maneuver.includes('right') ? (
                            <CornerUpRight size={16} />
                          ) : step.maneuver === 'arrive' ? (
                            <MapPin size={16} color="#0284C7" />
                          ) : (
                            <ArrowUp size={16} />
                          )}
                        </div>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: isCurrent ? 700 : 500, color: isCurrent ? '#34D399' : '#E2E8F0' }}>
                            {step.instruction}
                          </div>
                          <div style={{ fontSize: 10, color: '#64748B' }}>
                            {step.roadName} • {step.distanceMeters}m (~{step.durationSeconds}s)
                          </div>
                        </div>
                      </div>

                      {isCurrent && (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#10B981', background: '#022C22', padding: '2px 6px', borderRadius: 4 }}>
                          CURRENT
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Multiple Routes Comparison Cards */}
          {routeResult && routeResult.allRoutes && (
            <div className="card" style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Activity size={16} color="#38BDF8" />
                  Route Options ({routeResult.allRoutes.length})
                </h3>
                <span style={{ fontSize: 11, color: '#94A3B8' }}>
                  Click to switch active corridor
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {routeResult.allRoutes.map((route) => {
                  const isSelected = route.id === selectedRouteId;
                  const isRecommended = route.isRecommended;

                  return (
                    <div
                      key={route.id}
                      onClick={() => {
                        setSelectedRouteId(route.id);
                        setActiveSignals(route.signals || []);
                      }}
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
                              SHORTEST
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenGoogleMaps();
                            }}
                            title="Open this route in Google Maps"
                            style={{
                              background: 'rgba(59, 130, 246, 0.15)',
                              border: '1px solid #3B82F6',
                              color: '#93C5FD',
                              borderRadius: 4,
                              padding: '2px 6px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 3,
                              fontSize: 10,
                              fontWeight: 600,
                            }}
                          >
                            <ExternalLink size={10} />
                            <span>Maps</span>
                          </button>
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
                              (+{route.trafficDelayMinutes}m)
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
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Interactive Map Visualization & Live Signal HUD */}
        <div className="card map-container" style={{ padding: 14, display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
            <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Navigation size={16} color="#0D9488" />
              Live Emergency Corridor & Signal Preemption Map
            </h3>
            <div style={{ display: 'flex', gap: 10, fontSize: 11, flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 10, height: 3, background: '#10B981', display: 'inline-block' }}></span> Route
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#10B981', display: 'inline-block' }}></span> 🚦 Preempted Signals
              </span>
              {liveLocation && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#38BDF8' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#38BDF8', display: 'inline-block' }}></span> GPS
                </span>
              )}
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 520, borderRadius: 8, overflow: 'hidden' }}>
            <MapView 
              height="100%"
              recommendedRoute={activeRoute}
              alternativeRoutes={routeResult?.allRoutes?.filter((r) => r.id !== selectedRouteId) || []}
              vipRoutes={activeVipList}
              startPoint={{ name: startName, coords: startCoords }}
              destPoint={{ name: destName, coords: destCoords }}
              ambulanceLivePosition={ambulancePos}
              ambulanceHeading={ambulanceHeading}
              liveLocationCoords={liveLocation ? [liveLocation.lat, liveLocation.lng] : null}
              liveLocationAccuracy={liveLocation ? liveLocation.accuracy : null}
              trafficSignals={activeSignals}
              followVehicle={isNavigating}
              activeStep={currentStep}
              onSelectPlaceAsStart={(place) => {
                setStartName(place.name);
                setStartCoords(place.coords);
                loadHospitals(place.coords[0], place.coords[1]);
                handleCalculateRoute(place.coords, destCoords, place.name, destName);
              }}
              onSelectPlaceAsDest={(place) => {
                setDestName(place.name);
                setDestCoords(place.coords);
                handleCalculateRoute(startCoords, place.coords, startName, place.name);
              }}
              center={ambulancePos || startCoords}
              zoom={12}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
