import React, { useState, useEffect } from 'react';
import { Upload, Video, Image as ImageIcon, Loader2, Play, CheckCircle2, AlertTriangle, Radio, Film } from 'lucide-react';
import { mockData } from '../data/mockData';
import { fetchCameras, processFrame, processVideo } from '../services/api';

export default function LiveCamerasView() {
  const [cameras, setCameras] = useState(
    mockData.cameras.map((name) => ({ id: name.split(' ')[0], name, status: 'Online' }))
  );
  const [selectedCamera, setSelectedCamera] = useState('C-01 SG Highway');

  // Mode: 'image' | 'video'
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
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setImageResult(null);
      setVideoResult(null);
      setError('');
    }
  };

  const handleProcess = async () => {
    if (!selectedFile) return;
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
    } catch (err) {
      console.error('Processing error:', err);
      setError(err.message || 'Processing failed. Ensure Python AI backend (port 8000) and Node.js server are running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="content-body" style={{ overflowY: 'auto', paddingBottom: '40px' }}>
      <div className="section-top-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '24px', fontWeight: '700', color: '#0f172a' }}>Live Camera & Video Analytics</h2>
          <p style={{ margin: '4px 0 0 0', color: '#64748b', fontSize: '13px' }}>
            Run YOLOv8 object detection, vehicle tracking, and PaddleOCR text recognition on live video or captured frames.
          </p>
        </div>

        {/* Mode Switcher */}
        <div style={{ display: 'flex', background: '#f1f5f9', padding: '4px', borderRadius: '8px', gap: '4px' }}>
          <button
            onClick={() => { setTestMode('video'); setSelectedFile(null); setPreviewUrl(null); setImageResult(null); setVideoResult(null); setError(''); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '600',
              background: testMode === 'video' ? '#3b82f6' : 'transparent',
              color: testMode === 'video' ? '#fff' : '#64748b',
              transition: 'all 0.2s'
            }}
          >
            <Film size={15} /> Video Stream Test
          </button>
          <button
            onClick={() => { setTestMode('image'); setSelectedFile(null); setPreviewUrl(null); setImageResult(null); setVideoResult(null); setError(''); }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '6px',
              border: 'none',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '600',
              background: testMode === 'image' ? '#3b82f6' : 'transparent',
              color: testMode === 'image' ? '#fff' : '#64748b',
              transition: 'all 0.2s'
            }}
          >
            <ImageIcon size={15} /> Single Frame Test
          </button>
        </div>
      </div>

      {/* Interactive AI Bounding Box & OCR Video/Image Tester */}
      <div className="card" style={{
        background: '#ffffff',
        borderRadius: '12px',
        padding: '24px',
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
        marginBottom: '24px',
        border: '1px solid #e2e8f0'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '20px' }}>{testMode === 'video' ? '🎥' : '📷'}</span>
            <h3 style={{ margin: 0, fontSize: '17px', color: '#1e293b', fontWeight: '700' }}>
              {testMode === 'video' ? 'Video Stream ANPR & Tracking Tester' : 'Single Frame ANPR Snapshot Tester'}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <label style={{ fontSize: '13px', color: '#64748b', fontWeight: '500' }}>Simulated Camera:</label>
            <select
              value={selectedCamera}
              onChange={(e) => setSelectedCamera(e.target.value)}
              className="custom-select"
              style={{ padding: '6px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              {cameras.map((c) => (
                <option key={c.id || c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Video options bar */}
        {testMode === 'video' && (
          <div style={{ display: 'flex', gap: '16px', background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', marginBottom: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#334155' }}>Video Stream Parameters:</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: '#64748b' }}>Frame Sampling:</label>
              <select
                value={frameSkip}
                onChange={(e) => setFrameSkip(Number(e.target.value))}
                style={{ padding: '5px 8px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#fff' }}
              >
                <option value={15}>Every 15th Frame (~25s on CPU - Recommended for 30s video)</option>
                <option value={10}>Every 10th Frame (~40s on CPU)</option>
                <option value={5}>Every 5th Frame (~1.5 min on CPU)</option>
                <option value={1}>Every Single Frame (Deep analysis, slow on CPU)</option>
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ fontSize: '12px', color: '#64748b' }}>Max Frames Cap:</label>
              <select
                value={maxFrames}
                onChange={(e) => setMaxFrames(Number(e.target.value))}
                style={{ padding: '5px 8px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#fff' }}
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
              border: '2px dashed #cbd5e1',
              borderRadius: '8px',
              padding: '24px',
              textAlign: 'center',
              background: '#f8fafc',
              cursor: 'pointer',
              marginBottom: '16px',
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
                <div style={{ fontSize: '36px', marginBottom: '8px' }}>
                  {testMode === 'video' ? '🎬' : '📸'}
                </div>
                <span style={{ color: '#334155', fontSize: '14px', fontWeight: '600', display: 'block' }}>
                  {selectedFile ? selectedFile.name : `Select ${testMode === 'video' ? 'Traffic Video (.mp4, .avi)' : 'Vehicle Image Frame'}`}
                </span>
                <span style={{ color: '#94a3b8', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                  {testMode === 'video' ? 'Click to browse traffic footage for multi-frame detection' : 'Click to browse or drag and drop an image'}
                </span>
              </label>
            </div>

            {/* Media Player / Preview */}
            {previewUrl && (
              <div style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', background: '#090d16', minHeight: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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
                  <span style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    background: '#10b981',
                    color: '#fff',
                    padding: '4px 8px',
                    fontSize: '11px',
                    fontWeight: '700',
                    borderRadius: '4px'
                  }}>
                    YOLO Annotated
                  </span>
                )}
              </div>
            )}

            {error && (
              <div style={{ marginTop: '12px', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#dc2626', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <button
              onClick={handleProcess}
              disabled={!selectedFile || loading}
              style={{
                marginTop: '16px',
                width: '100%',
                background: loading ? '#94a3b8' : '#2563eb',
                color: '#fff',
                border: 'none',
                padding: '13px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: '600',
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 2px 4px 0 rgb(37 99 235 / 0.2)'
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="spin" />
                  {testMode === 'video' ? 'Analyzing Video Stream (YOLO + OCR)...' : 'Running YOLO & OCR Engines...'}
                </>
              ) : (
                <>
                  <Play size={16} />
                  {testMode === 'video' ? 'Analyze Video Stream' : 'Detect License Plate'}
                </>
              )}
            </button>
          </div>

          {/* Right panel: Detection results */}
          <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '20px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column' }}>
            <h4 style={{ margin: '0 0 14px 0', color: '#1e293b', fontSize: '15px', fontWeight: '700' }}>
              Execution Diagnostics & Detections
            </h4>
            
            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: '260px' }}>
                <div style={{ border: '3px solid #e2e8f0', borderTop: '3px solid #2563eb', borderRadius: '50%', width: '40px', height: '40px', animation: 'spin 1s linear infinite' }} />
                <p style={{ marginTop: '16px', fontSize: '14px', color: '#1e293b', fontWeight: '600' }}>
                  {testMode === 'video' ? 'Analyzing Video Stream with YOLO + PaddleOCR...' : 'Uploading frame and processing in Python...'}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', background: '#eff6ff', padding: '4px 12px', borderRadius: '20px', border: '1px solid #bfdbfe' }}>
                  <span style={{ fontSize: '13px', color: '#1d4ed8', fontWeight: '700' }}>⏱️ Elapsed: {elapsedSeconds}s</span>
                  {testMode === 'video' && <span style={{ fontSize: '12px', color: '#60a5fa' }}>(Estimated: ~20-30s on CPU)</span>}
                </div>
                <span style={{ fontSize: '11px', color: '#94a3b8', marginTop: '10px' }}>
                  {testMode === 'video' ? 'Detecting vehicles, localizing plates, and running deep character recognition...' : 'YOLO bounding boxes & OCR extraction in progress'}
                </span>
              </div>
            )}

            {!loading && !imageResult && !videoResult && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: '260px', color: '#94a3b8', textAlign: 'center' }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>🔍</div>
                <p style={{ margin: 0, fontSize: '13px', fontWeight: '500' }}>
                  Upload a {testMode === 'video' ? 'traffic video' : 'vehicle image'} to inspect detections.
                </p>
                <span style={{ fontSize: '11px', color: '#cbd5e1', marginTop: '4px' }}>
                  Detected plates, confidence scores, and bounding boxes will appear here.
                </span>
              </div>
            )}

            {/* Video Processing Output */}
            {!loading && videoResult && (
              <div style={{ height: '100%', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '16px' }}>
                  <div style={{ background: '#fff', padding: '8px 10px', borderRadius: '6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                    <span style={{ fontSize: '10px', color: '#64748b', display: 'block', textTransform: 'uppercase' }}>Frames</span>
                    <strong style={{ fontSize: '15px', color: '#1e293b' }}>{videoResult.total_frames_processed}</strong>
                  </div>
                  <div style={{ background: '#fff', padding: '8px 10px', borderRadius: '6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                    <span style={{ fontSize: '10px', color: '#64748b', display: 'block', textTransform: 'uppercase' }}>Speed</span>
                    <strong style={{ fontSize: '15px', color: '#1e293b' }}>{videoResult.fps} fps</strong>
                  </div>
                  <div style={{ background: '#fff', padding: '8px 10px', borderRadius: '6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                    <span style={{ fontSize: '10px', color: '#64748b', display: 'block', textTransform: 'uppercase' }}>Time</span>
                    <strong style={{ fontSize: '15px', color: '#1e293b' }}>{videoResult.processing_time_sec}s</strong>
                  </div>
                  <div style={{ background: '#fff', padding: '8px 10px', borderRadius: '6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                    <span style={{ fontSize: '10px', color: '#64748b', display: 'block', textTransform: 'uppercase' }}>Unique Plates</span>
                    <strong style={{ fontSize: '15px', color: '#2563eb' }}>{videoResult.unique_plates_count}</strong>
                  </div>
                </div>

                {/* Best Keyframe Annotated Image */}
                {videoResult.annotated_keyframe && (
                  <div style={{ marginBottom: '16px', borderRadius: '6px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                    <span style={{ display: 'block', padding: '6px 10px', background: '#f1f5f9', fontSize: '11px', fontWeight: '600', color: '#475569' }}>
                      Keyframe Detection Overlay
                    </span>
                    <img
                      src={videoResult.annotated_keyframe}
                      alt="Keyframe Detection"
                      style={{ width: '100%', maxHeight: '180px', objectFit: 'contain', display: 'block', background: '#000' }}
                    />
                  </div>
                )}

                {videoResult.unique_plates.length === 0 ? (
                  <div style={{ color: '#f59e0b', fontSize: '13px', fontWeight: '500', padding: '12px', background: '#fffbeb', borderRadius: '6px' }}>
                    ⚠️ No license plates recognized in the processed video frames.
                  </div>
                ) : (
                  <div>
                    <h5 style={{ margin: '0 0 8px 0', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                      Unique Plates Detected in Video ({videoResult.unique_plates.length})
                    </h5>
                    {videoResult.unique_plates.map((det, idx) => (
                      <div key={idx} style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: '#fff',
                        padding: '10px 12px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        marginBottom: '8px'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          {det.plate_crop ? (
                            <img
                              src={det.plate_crop}
                              alt="Crop"
                              style={{ width: '70px', height: '24px', objectFit: 'cover', borderRadius: '3px', border: '1px solid #cbd5e1' }}
                            />
                          ) : (
                            <div style={{ width: '70px', height: '24px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', color: '#94a3b8' }}>
                              No Crop
                            </div>
                          )}
                          <div>
                            <span style={{ fontSize: '15px', fontWeight: '700', color: '#1e3a8a', letterSpacing: '0.5px', display: 'block' }}>
                              {det.plate_text}
                            </span>
                            <span style={{ fontSize: '11px', color: '#64748b' }}>
                              {det.vehicle_type} ({(det.vehicle_confidence * 100).toFixed(0)}%) • Sightings: {det.seen_count}
                            </span>
                          </div>
                        </div>
                        <span style={{
                          background: '#ecfdf5',
                          color: '#059669',
                          padding: '3px 8px',
                          borderRadius: '4px',
                          fontSize: '11px',
                          fontWeight: '700'
                        }}>
                          {(det.plate_confidence * 100).toFixed(0)}% Conf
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
                  <div style={{ background: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Latency</span>
                    <strong style={{ fontSize: '18px', color: '#334155' }}>
                      {imageResult.processing_time_sec}s
                    </strong>
                  </div>
                  <div style={{ background: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Detections</span>
                    <strong style={{ fontSize: '18px', color: '#334155' }}>
                      {imageResult.count}
                    </strong>
                  </div>
                </div>

                {imageResult.detections.length === 0 ? (
                  <div style={{ color: '#ef4444', fontSize: '13px', fontWeight: '500' }}>
                    ⚠️ No license plates detected in frame.
                  </div>
                ) : (
                  <div>
                    <h5 style={{ margin: '0 0 8px 0', fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: '700' }}>
                      Extracted Plates
                    </h5>
                    {imageResult.detections.map((det, idx) => (
                      <div key={idx} style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px',
                        background: '#fff',
                        padding: '12px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        marginBottom: '8px'
                      }}>
                        {det.plate_crop ? (
                          <img
                            src={det.plate_crop}
                            alt="Crop"
                            style={{ width: '80px', height: '30px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                          />
                        ) : (
                          <div style={{ width: '80px', height: '30px', background: '#cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', borderRadius: '4px' }}>
                            No Crop
                          </div>
                        )}
                        <div>
                          <span style={{
                            fontSize: '16px',
                            fontWeight: '700',
                            color: '#1e3a8a',
                            letterSpacing: '1px',
                            display: 'block'
                          }}>
                            {det.plate_text}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            Conf: {(det.plate_confidence * 100).toFixed(0)}% • {det.vehicle_type} ({(det.vehicle_confidence * 100).toFixed(0)}%)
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
        background: '#0f172a',
        borderRadius: '12px',
        padding: '20px',
        color: '#fff',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{ background: '#1e293b', padding: '12px', borderRadius: '8px', color: '#38bdf8' }}>
            <Radio size={24} />
          </div>
          <div>
            <h4 style={{ margin: '0 0 4px 0', fontSize: '15px', color: '#f8fafc', fontWeight: '700' }}>
              Live CCTV RTSP / IP Camera Integration
            </h4>
            <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
              Connect live city IP cameras using RTSP feeds (e.g., <code style={{ color: '#38bdf8' }}>rtsp://192.168.1.100:554/live</code>) for continuous 24/7 background vehicle tracking.
            </p>
          </div>
        </div>
        <span style={{ background: '#1e293b', color: '#38bdf8', padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '600' }}>
          RTSP Ready
        </span>
      </div>

      {/* Active Camera Grid */}
      <div className="section-top-bar" style={{ marginTop: '24px', marginBottom: '12px' }}>
        <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: '#0f172a' }}>Camera Network Grid ({cameras.length})</h3>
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