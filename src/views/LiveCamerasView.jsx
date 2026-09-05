import React, { useState, useEffect } from 'react';
import { Upload, Video, Image as ImageIcon, Loader2, Play, CheckCircle2, AlertTriangle, Radio, Film, Scan, Cpu } from 'lucide-react';
import { mockData } from '../data/mockData';
import { fetchCameras, processFrame, processVideo } from '../services/api';
import { playCyberBeep } from '../utils/cyberAudio';

export default function LiveCamerasView() {
  const [cameras, setCameras] = useState(
    mockData.cameras.map((name) => ({ id: name.split(' ')[0], name, status: 'Online' }))
  );
  const [selectedCamera, setSelectedCamera] = useState('C-01 SG Highway');

  // Mode: 'video' | 'image'
  const [testMode, setTestMode] = useState('video');

  // File & Upload State
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Detection Results
  const [imageResult, setImageResult] = useState(null);
  const [videoResult, setVideoResult] = useState(null);

  // Video Tunables
  const [frameSkip, setFrameSkip] = useState(15);
  const [maxFrames, setMaxFrames] = useState(30);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    fetchCameras().then((data) => {
      if (data?.details?.length) {
        setCameras(data.details);
      }
    });
  }, []);

  // Timer while loading
  useEffect(() => {
    let interval = null;
    if (loading) {
      setElapsedSeconds(0);
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      playCyberBeep(900, 'triangle', 0.05);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setImageResult(null);
      setVideoResult(null);
      setError('');
    }
  };

  const handleProcess = async () => {
    if (!selectedFile) return;
    playCyberBeep(1200, 'sine', 0.08);
    setLoading(true);
    setError('');
    setImageResult(null);
    setVideoResult(null);

    try {
      if (testMode === 'image') {
        const response = await processFrame(selectedFile, selectedCamera);
        setImageResult(response);
      } else {
        const response = await processVideo(selectedFile, selectedCamera, frameSkip, maxFrames);
        setVideoResult(response);
      }
      playCyberBeep(1400, 'sine', 0.1);
    } catch (err) {
      console.error('Processing error:', err);
      playCyberBeep(300, 'sawtooth', 0.15);
      setError(err.message || 'Processing failed. Ensure Python AI backend (port 8000) and Node.js server are running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="content-body" style={{ overflowY: 'auto', paddingBottom: '40px' }}>
      <div className="section-top-bar">
        <div>
          <h2>SURVEILLANCE & OPTICAL ANPR MATRIX</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            ENGINE: <span className="cyber-accent-cyan">YOLOv8n + PaddleOCR (PP-OCRv4)</span> • MULTI-OBJECT TRACKER: <span className="cyber-accent-green">BoT-SORT / CMC</span>
          </p>
        </div>

        {/* Mode Switcher */}
        <div style={{ display: 'flex', background: 'rgba(13, 24, 51, 0.8)', padding: '4px', borderRadius: '4px', border: '1px solid var(--border-color)', gap: '4px' }}>
          <button
            onClick={() => { playCyberBeep(1000, 'sine', 0.04); setTestMode('video'); setSelectedFile(null); setPreviewUrl(null); setImageResult(null); setVideoResult(null); setError(''); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '4px',
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              fontWeight: '700',
              background: testMode === 'video' ? 'var(--cyber-cyan)' : 'transparent',
              color: testMode === 'video' ? '#030712' : 'var(--text-muted)',
              transition: 'all 0.2s',
              boxShadow: testMode === 'video' ? '0 0 10px var(--cyber-cyan-glow)' : 'none'
            }}
          >
            <Film size={14} /> VIDEO STREAM TEST
          </button>
          <button
            onClick={() => { playCyberBeep(1000, 'sine', 0.04); setTestMode('image'); setSelectedFile(null); setPreviewUrl(null); setImageResult(null); setVideoResult(null); setError(''); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '4px',
              border: 'none',
              cursor: 'pointer',
              fontFamily: 'var(--font-mono)',
              fontSize: '11px',
              fontWeight: '700',
              background: testMode === 'image' ? 'var(--cyber-cyan)' : 'transparent',
              color: testMode === 'image' ? '#030712' : 'var(--text-muted)',
              transition: 'all 0.2s',
              boxShadow: testMode === 'image' ? '0 0 10px var(--cyber-cyan-glow)' : 'none'
            }}
          >
            <ImageIcon size={14} /> SNAPSHOT FRAME TEST
          </button>
        </div>
      </div>

      {/* Interactive AI Bounding Box & OCR Video/Image Tester */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Scan size={18} className="cyber-accent-cyan" />
            <h3 style={{ margin: 0, fontSize: '14px', fontFamily: 'var(--font-mono)', color: '#ffffff', fontWeight: '800' }}>
              {testMode === 'video' ? 'NEURAL VIDEO STREAM ANPR TESTBENCH' : 'SINGLE FRAME OPTICAL ANPR TESTBENCH'}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600' }}>INTERCEPT NODE:</label>
            <select
              value={selectedCamera}
              onChange={(e) => setSelectedCamera(e.target.value)}
              className="custom-select"
            >
              {cameras.map((c) => (
                <option key={c.id || c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Video options bar */}
        {testMode === 'video' && (
          <div style={{ display: 'flex', gap: '16px', background: 'rgba(13, 24, 51, 0.6)', padding: '10px 16px', borderRadius: '4px', marginBottom: '20px', alignItems: 'center', flexWrap: 'wrap', border: '1px solid var(--border-subtle)' }}>
            <span className="cyber-mono" style={{ fontSize: '11px', fontWeight: '700', color: 'var(--cyber-cyan)' }}>STREAM SAMPLING PARAMETERS:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>SAMPLING RATE:</label>
              <select
                value={frameSkip}
                onChange={(e) => setFrameSkip(Number(e.target.value))}
                className="custom-select"
                style={{ padding: '4px 8px', fontSize: '11px' }}
              >
                <option value={15}>Every 15th Frame (~20-25s CPU - Recommended)</option>
                <option value={10}>Every 10th Frame (~40s CPU)</option>
                <option value={5}>Every 5th Frame (~1.5 min CPU)</option>
                <option value={1}>Every Frame (Deep Inspection, slow on CPU)</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>MAX FRAMES CAP:</label>
              <select
                value={maxFrames}
                onChange={(e) => setMaxFrames(Number(e.target.value))}
                className="custom-select"
                style={{ padding: '4px 8px', fontSize: '11px' }}
              >
                <option value={30}>30 Sampled Frames (Fast ~25s)</option>
                <option value={60}>60 Sampled Frames (~50s)</option>
                <option value={120}>120 Sampled Frames (~1.8 min)</option>
              </select>
            </div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
          
          {/* Left panel: File selection and media preview */}
          <div>
            <div style={{
              border: '1px dashed var(--border-color)',
              borderRadius: '4px',
              padding: '24px',
              textAlign: 'center',
              background: 'rgba(13, 24, 51, 0.4)',
              cursor: 'pointer',
              marginBottom: '16px',
              position: 'relative',
              transition: 'border-color 0.2s'
            }}>
              <input
                type="file"
                accept={testMode === 'video' ? 'video/mp4,video/webm,video/avi,video/quicktime' : 'image/*'}
                id="media-upload"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <label htmlFor="media-upload" style={{ cursor: 'pointer', display: 'block' }}>
                <div style={{ fontSize: '32px', marginBottom: '8px', color: 'var(--cyber-cyan)' }}>
                  {testMode === 'video' ? '🎬' : '📸'}
                </div>
                <span className="cyber-mono" style={{ color: '#ffffff', fontSize: '13px', fontWeight: '700', display: 'block' }}>
                  {selectedFile ? selectedFile.name : `LOAD ${testMode === 'video' ? 'TARGET TRAFFIC VIDEO (.MP4, .AVI)' : 'SURVEILLANCE FRAME IMAGE'}`}
                </span>
                <span className="cyber-mono" style={{ color: 'var(--text-muted)', fontSize: '10px', marginTop: '6px', display: 'block' }}>
                  {testMode === 'video' ? 'Click to inject video stream for multi-object tracking & OCR' : 'Click to select image file for bounding box interception'}
                </span>
              </label>
            </div>

            {/* Media Player / Preview */}
            {previewUrl && (
              <div style={{ position: 'relative', borderRadius: '4px', overflow: 'hidden', background: '#020611', minHeight: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid var(--border-color)' }}>
                {testMode === 'video' ? (
                  <video
                    src={previewUrl}
                    controls
                    style={{ width: '100%', maxHeight: '320px', display: 'block', objectFit: 'contain' }}
                  />
                ) : (
                  <img
                    src={imageResult?.annotated_image || previewUrl}
                    alt="Preview"
                    style={{ width: '100%', maxHeight: '320px', display: 'block', objectFit: 'contain' }}
                  />
                )}
                {imageResult?.annotated_image && (
                  <span className="cyber-mono" style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    background: 'rgba(0, 255, 102, 0.2)',
                    border: '1px solid var(--cyber-green)',
                    color: 'var(--cyber-green)',
                    padding: '4px 8px',
                    fontSize: '10px',
                    fontWeight: '800',
                    borderRadius: '2px',
                    boxShadow: '0 0 10px var(--cyber-green-glow)'
                  }}>
                    YOLOv8 ANNOTATED
                  </span>
                )}
              </div>
            )}

            {error && (
              <div style={{ marginTop: '12px', padding: '10px 14px', background: 'rgba(255, 0, 85, 0.1)', border: '1px solid var(--cyber-pink)', borderRadius: '4px', color: 'var(--cyber-pink)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={16} />
                <span className="cyber-mono">{error}</span>
              </div>
            )}

            <button
              onClick={handleProcess}
              disabled={!selectedFile || loading}
              className="btn-primary"
              style={{
                marginTop: '16px',
                width: '100%',
                padding: '13px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                fontSize: '13px'
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="spin" />
                  <span className="cyber-mono">{testMode === 'video' ? 'PROCESSING STREAM (YOLO + OCR)...' : 'RUNNING DEEP INFERENCE...'}</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span className="cyber-mono">{testMode === 'video' ? 'EXECUTE VIDEO STREAM ANALYSIS' : 'EXECUTE PLATE INTERCEPTION'}</span>
                </>
              )}
            </button>
          </div>

          {/* Right panel: Detection results */}
          <div style={{ background: 'rgba(13, 24, 51, 0.5)', borderRadius: '4px', padding: '20px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
            <h4 className="cyber-mono" style={{ margin: '0 0 14px 0', color: 'var(--cyber-cyan)', fontSize: '13px', fontWeight: '800', letterSpacing: '0.5px' }}>
              TELEMETRY & EXTRACTION DIAGNOSTICS
            </h4>
            
            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: '260px' }}>
                <div style={{ border: '2px solid rgba(0, 240, 255, 0.2)', borderTop: '2px solid var(--cyber-cyan)', borderRadius: '50%', width: '42px', height: '42px', animation: 'spin 0.8s linear infinite', boxShadow: '0 0 15px var(--cyber-cyan-glow)' }} />
                <p className="cyber-mono" style={{ marginTop: '16px', fontSize: '13px', color: '#ffffff', fontWeight: '700' }}>
                  {testMode === 'video' ? 'EXTRACTING FRAMES & RUNNING YOLO + OCR...' : 'INTERCEPTING PLATE IN PYTHON BACKEND...'}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', background: 'rgba(0, 240, 255, 0.1)', padding: '4px 14px', borderRadius: '4px', border: '1px solid var(--border-color)' }}>
                  <span className="cyber-mono" style={{ fontSize: '12px', color: 'var(--cyber-cyan)', fontWeight: '700' }}>⏱️ ELAPSED: {elapsedSeconds}s</span>
                  {testMode === 'video' && <span className="cyber-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>(EST: ~20-30s)</span>}
                </div>
                <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '10px' }}>
                  {testMode === 'video' ? 'Detecting vehicles, localizing plates & extracting characters' : 'YOLO bounding boxes & OCR extraction in progress'}
                </span>
              </div>
            )}

            {!loading && !imageResult && !videoResult && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: '260px', color: 'var(--text-muted)', textAlign: 'center' }}>
                <Cpu size={36} style={{ color: 'var(--cyber-cyan)', opacity: 0.5, marginBottom: '10px' }} />
                <p className="cyber-mono" style={{ margin: 0, fontSize: '12px', fontWeight: '600' }}>
                  SELECT {testMode === 'video' ? 'TRAFFIC FOOTAGE' : 'VEHICLE IMAGE'} TO COMMENCE INTERCEPT.
                </p>
                <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  Detected plates, confidence ratings, and bounding boxes will stream here.
                </span>
              </div>
            )}

            {/* Video Processing Output */}
            {!loading && videoResult && (
              <div style={{ height: '100%', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '16px' }}>
                  <div style={{ background: 'rgba(3, 7, 18, 0.8)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                    <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)', display: 'block' }}>FRAMES</span>
                    <strong className="cyber-mono" style={{ fontSize: '15px', color: '#ffffff' }}>{videoResult.total_frames_processed}</strong>
                  </div>
                  <div style={{ background: 'rgba(3, 7, 18, 0.8)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                    <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)', display: 'block' }}>FPS</span>
                    <strong className="cyber-mono" style={{ fontSize: '15px', color: 'var(--cyber-cyan)' }}>{videoResult.fps}</strong>
                  </div>
                  <div style={{ background: 'rgba(3, 7, 18, 0.8)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                    <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)', display: 'block' }}>TIME</span>
                    <strong className="cyber-mono" style={{ fontSize: '15px', color: '#ffffff' }}>{videoResult.processing_time_sec}s</strong>
                  </div>
                  <div style={{ background: 'rgba(3, 7, 18, 0.8)', padding: '8px', borderRadius: '4px', border: '1px solid var(--border-subtle)', textAlign: 'center' }}>
                    <span className="cyber-mono" style={{ fontSize: '9px', color: 'var(--text-muted)', display: 'block' }}>PLATES</span>
                    <strong className="cyber-mono" style={{ fontSize: '15px', color: 'var(--cyber-green)' }}>{videoResult.unique_plates_count}</strong>
                  </div>
                </div>

                {/* Best Keyframe Annotated Image */}
                {videoResult.annotated_keyframe && (
                  <div style={{ marginBottom: '16px', borderRadius: '4px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                    <div className="cyber-mono" style={{ display: 'block', padding: '6px 10px', background: 'rgba(2, 6, 17, 0.9)', fontSize: '10px', fontWeight: '700', color: 'var(--cyber-cyan)' }}>
                      TARGET KEYFRAME OVERLAY [INTERCEPT RECORD]
                    </div>
                    <img
                      src={videoResult.annotated_keyframe}
                      alt="Keyframe Detection"
                      style={{ width: '100%', maxHeight: '180px', objectFit: 'contain', display: 'block', background: '#020611' }}
                    />
                  </div>
                )}

                {videoResult.unique_plates.length === 0 ? (
                  <div className="cyber-mono" style={{ color: 'var(--cyber-amber)', fontSize: '12px', fontWeight: '600', padding: '12px', background: 'rgba(255, 183, 0, 0.1)', borderRadius: '4px', border: '1px solid var(--cyber-amber)' }}>
                    ⚠️ NO REGISTERED PLATES DISCOVERED IN PROCESSED FRAMES.
                  </div>
                ) : (
                  <div>
                    <h5 className="cyber-mono" style={{ margin: '0 0 8px 0', fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700' }}>
                      IDENTIFIED TARGET PLATES ({videoResult.unique_plates.length})
                    </h5>
                    {videoResult.unique_plates.map((det, idx) => (
                      <div key={idx} style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'rgba(3, 7, 18, 0.8)',
                        padding: '8px 12px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-subtle)',
                        marginBottom: '8px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          {det.plate_crop ? (
                            <img
                              src={det.plate_crop}
                              alt="Crop"
                              style={{ width: '70px', height: '24px', objectFit: 'cover', borderRadius: '2px', border: '1px solid var(--border-color)' }}
                            />
                          ) : (
                            <div className="cyber-mono" style={{ width: '70px', height: '24px', background: 'rgba(13, 24, 51, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '8px', color: 'var(--text-muted)' }}>
                              NO CROP
                            </div>
                          )}
                          <div>
                            <span className="cyber-mono" style={{ fontSize: '14px', fontWeight: '800', color: 'var(--cyber-cyan)', letterSpacing: '1px', display: 'block' }}>
                              {det.plate_text}
                            </span>
                            <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                              {det.vehicle_type.toUpperCase()} ({(det.vehicle_confidence * 100).toFixed(0)}%) • SIGHTINGS: {det.seen_count}
                            </span>
                          </div>
                        </div>
                        <span className="cyber-mono" style={{
                          background: 'rgba(0, 255, 102, 0.1)',
                          color: 'var(--cyber-green)',
                          border: '1px solid var(--cyber-green)',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '10px',
                          fontWeight: '800'
                        }}>
                          {(det.plate_confidence * 100).toFixed(0)}% CONF
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Single Image Snapshot Output */}
            {!loading && imageResult && (
              <div style={{ height: '100%', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ background: 'rgba(3, 7, 18, 0.8)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                    <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block' }}>LATENCY</span>
                    <strong className="cyber-mono" style={{ fontSize: '16px', color: '#ffffff' }}>
                      {imageResult.processing_time_sec}s
                    </strong>
                  </div>
                  <div style={{ background: 'rgba(3, 7, 18, 0.8)', padding: '10px', borderRadius: '4px', border: '1px solid var(--border-subtle)' }}>
                    <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'block' }}>TARGETS</span>
                    <strong className="cyber-mono" style={{ fontSize: '16px', color: 'var(--cyber-cyan)' }}>
                      {imageResult.count}
                    </strong>
                  </div>
                </div>

                {imageResult.detections.length === 0 ? (
                  <div className="cyber-mono" style={{ color: 'var(--cyber-pink)', fontSize: '12px', fontWeight: '700', padding: '10px', background: 'rgba(255, 0, 85, 0.1)', borderRadius: '4px' }}>
                    ⚠️ ZERO LICENSE PLATES INTERCEPTED IN FRAME.
                  </div>
                ) : (
                  <div>
                    <h5 className="cyber-mono" style={{ margin: '0 0 8px 0', fontSize: '10px', color: 'var(--text-muted)', fontWeight: '700' }}>
                      INTERCEPTED TARGETS
                    </h5>
                    {imageResult.detections.map((det, idx) => (
                      <div key={idx} style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                        background: 'rgba(3, 7, 18, 0.8)',
                        padding: '10px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-subtle)',
                        marginBottom: '8px'
                      }}>
                        {det.plate_crop ? (
                          <img
                            src={det.plate_crop}
                            alt="Crop"
                            style={{ width: '80px', height: '28px', objectFit: 'cover', borderRadius: '2px', border: '1px solid var(--border-color)' }}
                          />
                        ) : (
                          <div className="cyber-mono" style={{ width: '80px', height: '28px', background: 'rgba(13, 24, 51, 0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', borderRadius: '2px' }}>
                            NO CROP
                          </div>
                        )}
                        <div>
                          <span className="cyber-mono" style={{
                            fontSize: '15px',
                            fontWeight: '800',
                            color: 'var(--cyber-cyan)',
                            letterSpacing: '1px',
                            display: 'block'
                          }}>
                            {det.plate_text}
                          </span>
                          <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
                            CONF: {(det.plate_confidence * 100).toFixed(0)}% • {det.vehicle_type.toUpperCase()} ({(det.vehicle_confidence * 100).toFixed(0)}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CCTV / Live Camera Stream Info Card */}
      <div className="card" style={{
        background: 'rgba(3, 7, 18, 0.85)',
        borderRadius: '4px',
        padding: '16px 20px',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        border: '1px solid var(--border-color)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: 'rgba(0, 240, 255, 0.1)', border: '1px solid var(--cyber-cyan)', padding: '10px', borderRadius: '4px', color: 'var(--cyber-cyan)' }}>
            <Radio size={22} />
          </div>
          <div>
            <h4 className="cyber-mono" style={{ margin: '0 0 4px 0', fontSize: '13px', color: '#ffffff', fontWeight: '800' }}>
              LIVE CCTV RTSP / IP SURVEILLANCE FEED GATEWAY
            </h4>
            <p className="cyber-mono" style={{ margin: 0, fontSize: '11px', color: 'var(--text-secondary)' }}>
              OpenCV VideoCapture pipeline supports 24/7 RTSP/H.264 streams (<code style={{ color: 'var(--cyber-cyan)' }}>rtsp://192.168.1.100:554/live</code>) for autonomous background plate harvesting.
            </p>
          </div>
        </div>
        <span className="cyber-mono" style={{ background: 'rgba(0, 240, 255, 0.1)', color: 'var(--cyber-cyan)', border: '1px solid var(--cyber-cyan)', padding: '5px 12px', borderRadius: '4px', fontSize: '11px', fontWeight: '700' }}>
          RTSP PROTOCOL READY
        </span>
      </div>

      {/* Active Camera Grid */}
      <div className="section-top-bar" style={{ marginTop: '16px', marginBottom: '12px' }}>
        <h2>GRID NODE SURVEILLANCE FEEDS ({cameras.length})</h2>
      </div>
      
      <div className="camera-grid">
        {cameras.map((camera) => (
          <div key={camera.id || camera.name} className="camera-feed-card">
            <div className="feed-placeholder">
              <span className="cam-badge">{camera.name}</span>
              <span className={`live-dot-pulse ${camera.status !== 'Online' ? 'offline' : ''}`}>{camera.status || 'Online'}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}