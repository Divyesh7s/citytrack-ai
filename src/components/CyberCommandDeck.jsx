import React, { useState, useEffect } from 'react';
import { 
  Shield, LayoutDashboard, Video, Car, BarChart3, Bell, 
  Network, FileText, Settings, LogOut, Terminal, Volume2, 
  VolumeX, Search, Radio, Wifi, Zap, Activity, Users,
  Navigation, ShieldAlert
} from 'lucide-react';
import { playCyberBeep, toggleCyberSound, isCyberSoundEnabled } from '../utils/cyberAudio';

export default function CyberCommandDeck({ activeView, setActiveView, onLogout, user }) {
  const [time, setTime] = useState('');
  const [utcTime, setUtcTime] = useState('');
  const [soundOn, setSoundOn] = useState(isCyberSoundEnabled());
  const [tickerIndex, setTickerIndex] = useState(0);

  const tickerMessages = [
    '>> [INTERCEPT // CAM-01 SG HIGHWAY] DL7CQ1939 VERIFIED • CONF: 95.0% • VEHICLE: CAR',
    '>> [VIP MOVEMENT // CONVOY] PRIME MINISTER ESCORT ACTIVE • AIRPORT CORRIDOR SECURED',
    '>> [AMBULANCE ROUTE // OPTIMIZER] GREEN CORRIDOR BYPASS ENGAGED • TRAFFIC DIVERSION ACTIVE',
    '>> [BOT-SORT // TRACKER] 14 ACTIVE TRAJECTORIES ACROSS 10 NODES • CMC OPTICAL-FLOW ACTIVE',
    '>> [SURVEILLANCE MATRIX] 10/10 SURVEILLANCE CAMERAS ONLINE • ZERO PACKET LOSS',
    '>> [AI PIPELINE // FASTAPI :8000] YOLOV8 + PADDLEOCR PP-OCRv4 ENGINE SYNCHRONIZED',
    '>> [DATABASE // ATLAS] MONGO ATLAS STREAM INGESTION ACTIVE • REAL-TIME MAPPING READY',
    '>> [ALERT ENGINE] BLACKLIST MONITORING ARMED • THREAT LEVEL: STABLE'
  ];

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString('en-US', { hour12: false }));
      setUtcTime(now.toISOString().substring(11, 19) + ' UTC');
    };
    updateTime();
    const clockInterval = setInterval(updateTime, 1000);
    const tickerInterval = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % tickerMessages.length);
    }, 4500);

    return () => {
      clearInterval(clockInterval);
      clearInterval(tickerInterval);
    };
  }, []);

  const navItems = [
    { id: 'dashboard', code: '01', label: 'OVERVIEW', icon: LayoutDashboard },
    { id: 'ambulance', code: '02', label: 'AMBULANCE ROUTE', icon: Navigation, badge: 'EMERG' },
    { id: 'vip', code: '03', label: 'VIP CONVOYS', icon: ShieldAlert, badge: 'ESCORT' },
    { id: 'missing', code: '04', label: 'MISSING PERSONS', icon: Users, badge: 'FACIAL-AI' },
    { id: 'cameras', code: '05', label: 'OPTICAL CAMS', icon: Video },
    { id: 'tracking', code: '06', label: 'TARGET TRACK', icon: Car },
    { id: 'analytics', code: '07', label: 'TELEMETRY', icon: BarChart3 },
    { id: 'alerts', code: '08', label: 'BREACH ALERTS', icon: Bell, badge: '4' },
    { id: 'network', code: '09', label: 'GRID NODES', icon: Network },
    { id: 'reports', code: '10', label: 'INTEL LOGS', icon: FileText },
    { id: 'settings', code: '11', label: 'SYS CONFIG', icon: Settings },
  ];

  const handleNavClick = (id) => {
    playCyberBeep(1100, 'sine', 0.05);
    setActiveView(id);
  };

  const handleSoundToggle = () => {
    const enabled = toggleCyberSound();
    setSoundOn(enabled);
  };

  return (
    <header className="cyber-command-deck">
      {/* Top Telemetry & Status HUD Bar */}
      <div className="cyber-hud-top">
        <div className="cyber-hud-left">
          <div className="cyber-brand" onClick={() => handleNavClick('dashboard')} style={{ cursor: 'pointer' }}>
            <div className="cyber-brand-logo">
              <Terminal size={18} className="cyber-pulse-cyan" />
            </div>
            <div>
              <div className="cyber-brand-title">
                <span className="cyber-accent-cyan">CTOS</span> // CITYTRACK-AI
              </div>
              <div className="cyber-brand-sub">TACTICAL SURVEILLANCE & TRAFFIC INTELLIGENCE</div>
            </div>
          </div>

          <div className="cyber-defcon-badge">
            <span className="cyber-blink-dot green"></span>
            <span className="cyber-mono">THREAT CON: NORMAL</span>
          </div>

          <button 
            className="cyber-telemetry-badge hide-mobile"
            onClick={() => handleNavClick('missing')}
            style={{ cursor: 'pointer', background: 'rgba(236, 72, 153, 0.12)', borderColor: 'rgba(236, 72, 153, 0.4)' }}
            title="Open Facial Recognition & Missing Persons Tracking"
          >
            <Users size={12} style={{ color: '#ec4899' }} />
            <span className="cyber-mono" style={{ color: '#f472b6' }}>MISSING: 2 SEARCHING</span>
          </button>

          <div className="cyber-telemetry-badge hide-mobile">
            <Radio size={12} className="cyber-accent-green" />
            <span className="cyber-mono">NODES: 10/10 ONLINE</span>
          </div>

          <div className="cyber-telemetry-badge hide-mobile">
            <Zap size={12} className="cyber-accent-cyan" />
            <span className="cyber-mono">AI: YOLOv8+OCR [30 FPS]</span>
          </div>
        </div>

        {/* Live Scrolling Intercept Stream */}
        <div className="cyber-ticker-wrapper hide-mobile">
          <div className="cyber-ticker-content" key={tickerIndex}>
            {tickerMessages[tickerIndex]}
          </div>
        </div>

        <div className="cyber-hud-right">
          <button 
            className={`cyber-icon-btn ${soundOn ? 'active' : ''}`} 
            onClick={handleSoundToggle}
            title={soundOn ? 'Mute Cyber Sound' : 'Enable Cyber Tactile Sound'}
          >
            {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          <div className="cyber-clock-box">
            <div className="cyber-clock-main cyber-mono">{time}</div>
            <div className="cyber-clock-utc cyber-mono">{utcTime}</div>
          </div>

          <div className="cyber-operator-box">
            <div className="cyber-avatar-hex">
              <span>OP</span>
            </div>
            <div className="cyber-operator-info">
              <div className="cyber-operator-name cyber-mono">{user?.name || 'OPERATOR_01'}</div>
              <div className="cyber-operator-role cyber-mono">{user?.role || 'LEVEL-4 CLEARANCE'}</div>
            </div>
          </div>

          <button 
            className="cyber-abort-btn" 
            onClick={() => {
              playCyberBeep(450, 'sawtooth', 0.1);
              onLogout();
            }}
            title="Terminate Terminal Session"
          >
            <LogOut size={14} />
            <span className="cyber-mono">ABORT</span>
          </button>
        </div>
      </div>

      {/* Horizontal Tactical Mission Navigation Bar */}
      <nav className="cyber-nav-deck">
        <div className="cyber-nav-scroll">
          {navItems.map(({ id, code, label, icon: Icon, badge }) => {
            const isActive = activeView === id;
            return (
              <button
                key={id}
                onClick={() => handleNavClick(id)}
                className={`cyber-nav-tab ${isActive ? 'active' : ''}`}
              >
                <div className="cyber-tab-content">
                  <span className="cyber-tab-code cyber-mono">{code}</span>
                  <Icon size={14} className="cyber-tab-icon" />
                  <span className="cyber-tab-label cyber-mono">{label}</span>
                  {badge && <span className="cyber-tab-badge">{badge}</span>}
                </div>
                {isActive && <div className="cyber-tab-laser" />}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
