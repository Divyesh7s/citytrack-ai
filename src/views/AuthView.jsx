import React, { useState } from 'react';
import { Shield, Lock, Mail, User, AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { loginUser, signupUser } from '../services/api';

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
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (isSignUp) {
        if (!name.trim()) throw new Error('Please enter your full name.');
        if (!email.trim()) throw new Error('Please enter your email.');
        if (password.length < 6) throw new Error('Password must be at least 6 characters.');

        const user = await signupUser(name, email, password, role);
        setSuccessMsg('Account created successfully! Logging you in...');
        setTimeout(() => {
          onAuthSuccess(user);
        }, 600);
      } else {
        if (!email.trim()) throw new Error('Please enter your email.');
        if (!password) throw new Error('Please enter your password.');

        const user = await loginUser(email, password);
        onAuthSuccess(user);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoEmail, demoPass) => {
    setError('');
    setSuccessMsg('');
    setLoading(true);
    try {
      const user = await loginUser(demoEmail, demoPass);
      onAuthSuccess(user);
    } catch (err) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      {/* Background ambient accents */}
      <div className="auth-glow glow-1"></div>
      <div className="auth-glow glow-2"></div>

      <div className="auth-card">
        {/* Brand Header */}
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <Shield size={28} color="#FFFFFF" />
          </div>
          <h2>CityTrack AI</h2>
          <p>AI Powered Traffic Intelligence & Smart Surveillance</p>
        </div>

        {/* Tab Selector */}
        <div className="auth-tabs">
          <button 
            type="button"
            className={`auth-tab ${!isSignUp ? 'active' : ''}`} 
            onClick={() => { setIsSignUp(false); setError(''); setSuccessMsg(''); }}
          >
            Sign In
          </button>
          <button 
            type="button"
            className={`auth-tab ${isSignUp ? 'active' : ''}`} 
            onClick={() => { setIsSignUp(true); setError(''); setSuccessMsg(''); }}
          >
            Create Account
          </button>
        </div>

        {/* Feedback Alerts */}
        {error && (
          <div className="auth-alert error">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="auth-alert success">
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Main Auth Form */}
        <form onSubmit={handleSubmit} className="auth-form">
          {isSignUp && (
            <div className="form-group">
              <label>Full Name</label>
              <div className="input-with-icon">
                <User size={16} className="input-icon" />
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
            <label>Email Address</label>
            <div className="input-with-icon">
              <Mail size={16} className="input-icon" />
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
            <label>Password</label>
            <div className="input-with-icon">
              <Lock size={16} className="input-icon" />
              <input 
                type={showPassword ? "text" : "password"} 
                placeholder={isSignUp ? "Minimum 6 characters" : "Enter your password"} 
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
              <label>System Role</label>
              <select 
                className="custom-select full-width" 
                value={role} 
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="Traffic Operator">Traffic Operator</option>
                <option value="Admin">Chief Administrator</option>
                <option value="Analyst">Traffic Analyst</option>
                <option value="Supervisor">Field Supervisor</option>
              </select>
            </div>
          )}

          <button 
            type="submit" 
            className="btn-primary auth-submit-btn" 
            disabled={loading}
          >
            {loading ? (
              <span>Authenticating...</span>
            ) : (
              <>
                <span>{isSignUp ? 'Create Account' : 'Sign In to Dashboard'}</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        {/* Demo Fast Logins */}
        <div className="demo-section">
          <span className="demo-title">⚡ Quick Demo Access:</span>
          <div className="demo-buttons">
            <button 
              type="button" 
              className="demo-btn"
              onClick={() => handleDemoLogin('operator@citytrack.ai', 'password123')}
            >
              <b>Operator</b>
              <small>operator@citytrack.ai</small>
            </button>
            <button 
              type="button" 
              className="demo-btn"
              onClick={() => handleDemoLogin('admin@citytrack.ai', 'admin123')}
            >
              <b>Admin</b>
              <small>admin@citytrack.ai</small>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
