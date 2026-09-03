import React, { useState } from 'react';
import { Shield, Lock, Mail, User, AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, Terminal, Key } from 'lucide-react';
import { loginUser, signupUser } from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

export default function AuthView({ onAuthSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Traffic Operator');

  const handleSubmit = async (e) => {
    e.preventDefault();
    playCyberBeep(1100, 'sine', 0.06);
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (isSignUp) {
        if (!name.trim()) throw new Error('Please enter your full operator identity.');
        if (!email.trim()) throw new Error('Please enter your clearance email.');
        if (password.length < 6) throw new Error('Security passkey must be at least 6 characters.');

        const user = await signupUser(name, email, password, role);
        setSuccessMsg('Clearance authorized! Initializing encrypted session...');
        playCyberBeep(1400, 'sine', 0.1);
        setTimeout(() => {
          onAuthSuccess(user);
        }, 600);
      } else {
        if (!email.trim()) throw new Error('Please enter your operator email.');
        if (!password) throw new Error('Please enter your security passkey.');

        const user = await loginUser(email, password);
        playCyberBeep(1400, 'sine', 0.1);
        onAuthSuccess(user);
      }
    } catch (err) {
      playCyberBeep(300, 'sawtooth', 0.15);
      setError(err.message || 'Clearance rejected. Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail, demoPass) => {
    playCyberBeep(1100, 'triangle', 0.05);
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const user = await loginUser(demoEmail, demoPass);
      playCyberBeep(1400, 'sine', 0.1);
      onAuthSuccess(user);
    } catch (err) {
      playCyberBeep(300, 'sawtooth', 0.15);
      setError(err.message || 'Demo clearance failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {/* Ambient background glows */}
      <div className="auth-glow glow-1" style={{ background: 'radial-gradient(circle, rgba(0, 240, 255, 0.25), transparent 70%)' }}></div>
      <div className="auth-glow glow-2" style={{ background: 'radial-gradient(circle, rgba(0, 255, 102, 0.2), transparent 70%)' }}></div>

      <div className="auth-card">
        {/* Brand Header */}
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <Terminal size={28} />
          </div>
          <h2>CTOS // CLEARANCE GATEWAY</h2>
          <p>RESTRICTED LEVEL-4 SURVEILLANCE & ANPR MATRIX</p>
        </div>

        {/* Tab Selector */}
        <div className="auth-tabs">
          <button 
            type="button"
            className={`auth-tab ${!isSignUp ? 'active' : ''}`} 
            onClick={() => { playCyberBeep(850, 'sine', 0.03); setIsSignUp(false); setError(''); setSuccessMsg(''); }}
          >
            AUTHENTICATE
          </button>
          <button 
            type="button"
            className={`auth-tab ${isSignUp ? 'active' : ''}`} 
            onClick={() => { playCyberBeep(850, 'sine', 0.03); setIsSignUp(true); setError(''); setSuccessMsg(''); }}
          >
            ENROLL OPERATOR
          </button>
        </div>

        {/* Feedback Alerts */}
        {error && (
          <div className="auth-alert error">
            <AlertCircle size={16} />
            <span className="cyber-mono">{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-alert success">
            <CheckCircle2 size={16} />
            <span className="cyber-mono">{successMsg}</span>
          </div>
        )}

        {/* Main Auth Form */}
        <form onSubmit={handleSubmit} className="auth-form">
          {isSignUp && (
            <div className="form-group">
              <label className="cyber-mono">OPERATOR DESIGNATION</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" style={{ color: 'var(--cyber-cyan)' }} />
                <input 
                  type="text" 
                  placeholder="e.g. Officer John Doe" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)}
                  required 
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="cyber-mono">CLEARANCE EMAIL</label>
            <div className="input-with-icon">
              <Mail size={16} className="input-icon" style={{ color: 'var(--cyber-cyan)' }} />
              <input 
                type="email" 
                placeholder="operator@citytrack.ai" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)}
                required 
              />
            </div>
          </div>

          <div className="form-group">
            <label className="cyber-mono">SECURITY PASSKEY</label>
            <div className="input-with-icon">
              <Key size={16} className="input-icon" style={{ color: 'var(--cyber-cyan)' }} />
              <input 
                type={showPassword ? "text" : "password"} 
                placeholder={isSignUp ? "Minimum 6 characters" : "Enter passkey..."} 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                required 
              />
              <button 
                type="button" 
                className="pwd-toggle" 
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {isSignUp && (
            <div className="form-group">
              <label className="cyber-mono">SECURITY ROLE</label>
              <select 
                className="custom-select" 
                value={role} 
                onChange={(e) => setRole(e.target.value)}
                style={{ width: '100%', padding: '10px' }}
              >
                <option value="Traffic Operator">Traffic Operator (Clearance L4)</option>
                <option value="Admin">Chief Administrator (Root L5)</option>
                <option value="Analyst">Traffic Forensics Analyst</option>
                <option value="Supervisor">Field Tactical Supervisor</option>
              </select>
            </div>
          )}

          <button 
            type="submit" 
            className="auth-submit-btn" 
            disabled={loading}
          >
            {loading ? (
              <span className="cyber-mono">VERIFYING BIOMETRICS & KEYS...</span>
            ) : (
              <>
                <span className="cyber-mono">{isSignUp ? 'ENROLL OPERATOR & ISSUE CREDENTIALS' : 'VERIFY PASSKEY & ACCESS SYSTEM'}</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Demo Fast Logins */}
        <div className="demo-section">
          <span className="demo-title cyber-mono">⚡ QUICK DEMO BYPASS KEYS:</span>
          <div className="demo-buttons">
            <button 
              type="button" 
              className="demo-btn"
              onClick={() => handleDemoLogin('operator@citytrack.ai', 'password123')}
            >
              <b className="cyber-mono">OPERATOR [L4]</b>
              <small className="cyber-mono">operator@citytrack.ai</small>
            </button>
            <button 
              type="button" 
              className="demo-btn"
              onClick={() => handleDemoLogin('admin@citytrack.ai', 'admin123')}
            >
              <b className="cyber-mono">CHIEF ADMIN [ROOT]</b>
              <small className="cyber-mono">admin@citytrack.ai</small>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
