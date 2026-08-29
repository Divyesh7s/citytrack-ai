import React, { useState, useEffect } from 'react';
import { Upload, Loader2 } from 'lucide-react';
import { mockData } from '../data/mockData';
import { fetchCameras, processFrame } from '../services/api';

export default function LiveCamerasView() {
<<<<<<< Updated upstream
  const [cameras, setCameras] = useState(mockData.cameras);
  
  // ANPR Upload State
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [detectionResult, setDetectionResult] = useState(null);
  const [loading, setLoading] = useState(false);
=======
  const [cameras, setCameras] = useState(
    mockData.cameras.map((name) => ({ id: name.split(' ')[0], name, status: 'Online' }))
  );
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
>>>>>>> Stashed changes

  useEffect(() => {
    fetchCameras().then((data) => {
      if (data?.details?.length) {
        setCameras(data.details);
      }
    });
  }, []);

<<<<<<< Updated upstream
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setDetectionResult(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setLoading(true);
    try {
      const result = await processFrame(selectedFile, 'C-01 SG Highway');
      setDetectionResult(result);
    } catch (err) {
      console.error(err);
      alert('AI pipeline error: ' + err.message);
    } finally {
      setLoading(false);
=======
  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    setError('');
  };

  const handleProcess = async () => {
    if (!selectedFile) return;
    setProcessing(true);
    setError('');
    try {
      const response = await processFrame(selectedFile, cameras[0]?.id || 'C-01');
      setResult(response);
    } catch (err) {
      setError(err.message || 'Frame processing failed');
    } finally {
      setProcessing(false);
>>>>>>> Stashed changes
    }
  };

  return (
    <section className="content-body" style={{ overflowY: 'auto', paddingBottom: '40px' }}>
      <div className="section-top-bar">
        <h2>Live Camera & AI Testing</h2>
        <select className="custom-select"><option>All Zones</option></select>
      </div>
<<<<<<< Updated upstream

      {/* Interactive AI Bounding Box & OCR Tester */}
      <div className="card" style={{ 
        background: '#ffffff', 
        borderRadius: '12px', 
        padding: '24px', 
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', 
        marginBottom: '24px' 
      }}>
        <h3 style={{ margin: '0 0 16px 0', fontSize: '18px', color: '#1e293b' }}>
          📷 Live ANPR Tester (YOLOv8 + OCR)
        </h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
          
          {/* Left panel: File selection and preview */}
          <div>
            <div style={{ 
              border: '2px dashed #cbd5e1', 
              borderRadius: '8px', 
              padding: '20px', 
              textAlign: 'center',
              background: '#f8fafc',
              cursor: 'pointer',
              marginBottom: '16px'
            }}>
              <input 
                type="file" 
                accept="image/*" 
                id="file-upload" 
                onChange={handleFileChange}
                style={{ display: 'none' }} 
              />
              <label htmlFor="file-upload" style={{ cursor: 'pointer', display: 'block' }}>
                <div style={{ fontSize: '32px', marginBottom: '8px' }}>📤</div>
                <span style={{ color: '#64748b', fontSize: '14px', fontWeight: '500' }}>
                  {selectedFile ? selectedFile.name : "Select Vehicle Frame Image"}
                </span>
              </label>
            </div>

            {previewUrl && (
              <div style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', background: '#000' }}>
                <img 
                  src={detectionResult?.annotated_image || previewUrl} 
                  alt="Preview" 
                  style={{ width: '100%', display: 'block', maxHeight: '350px', objectFit: 'contain' }} 
                />
                {detectionResult?.annotated_image && (
                  <span style={{ 
                    position: 'absolute', 
                    top: '12px', 
                    right: '12px', 
                    background: '#10b981', 
                    color: '#fff', 
                    padding: '4px 8px', 
                    fontSize: '12px', 
                    fontWeight: '600', 
                    borderRadius: '4px' 
                  }}>
                    YOLO Annotated Output
                  </span>
                )}
              </div>
            )}

            <button
              onClick={handleUpload}
              disabled={!selectedFile || loading}
              style={{
                marginTop: '16px',
                width: '100%',
                background: loading ? '#94a3b8' : '#3b82f6',
                color: '#fff',
                border: 'none',
                padding: '12px',
                borderRadius: '6px',
                fontSize: '14px',
                fontWeight: '600',
                cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'background 0.2s'
              }}
            >
              {loading ? "Running YOLO & OCR Engines..." : "Detect License Plate"}
            </button>
          </div>

          {/* Right panel: Detection results */}
          <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '16px', border: '1px solid #e2e8f0' }}>
            <h4 style={{ margin: '0 0 12px 0', color: '#334155', fontSize: '14px', fontWeight: '600' }}>
              Execution Diagnostics
            </h4>
            
            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '80%' }}>
                <div style={{ border: '3px solid #e2e8f0', borderTop: '3px solid #3b82f6', borderRadius: '50%', width: '32px', height: '32px', animation: 'spin 1s linear infinite' }} />
                <p style={{ marginTop: '12px', fontSize: '13px', color: '#64748b' }}>Uploading frame to Node.js and processing in Python...</p>
              </div>
            )}

            {!loading && !detectionResult && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80%', color: '#94a3b8', fontSize: '13px' }}>
                Upload an image to see raw YOLO boxes and extracted characters.
              </div>
            )}

            {!loading && detectionResult && (
              <div style={{ height: '100%', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div style={{ background: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Speed</span>
                    <strong style={{ fontSize: '18px', color: '#334155' }}>
                      {detectionResult.processing_time_sec}s
                    </strong>
                  </div>
                  <div style={{ background: '#fff', padding: '10px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '11px', color: '#64748b', display: 'block' }}>Detections</span>
                    <strong style={{ fontSize: '18px', color: '#334155' }}>
                      {detectionResult.count}
                    </strong>
                  </div>
                </div>

                {detectionResult.detections.length === 0 ? (
                  <div style={{ color: '#ef4444', fontSize: '13px', fontWeight: '500' }}>
                    ⚠️ No license plates detected in frame.
                  </div>
                ) : (
                  <div>
                    <h5 style={{ margin: '0 0 8px 0', fontSize: '12px', color: '#64748b', textTransform: 'uppercase' }}>
                      Extracted Plates
                    </h5>
                    {detectionResult.detections.map((det, idx) => (
                      <div key={idx} style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '16px',
                        background: '#fff', 
                        padding: '12px', 
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        marginBottom: '8px'
                      }}>
                        {/* Render crop Base64 string directly */}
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
                            fontSize: '18px', 
                            fontWeight: '700', 
                            color: '#1e3a8a', 
                            letterSpacing: '1px',
                            display: 'block'
                          }}>
                            {det.plate_text}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            Conf: {(det.plate_confidence * 100).toFixed(0)}% | {det.vehicle_type} ({(det.vehicle_confidence * 100).toFixed(0)}%)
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

      <div className="section-top-bar" style={{ marginTop: '24px' }}>
        <h3>Camera Network</h3>
      </div>
      
=======
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><b>Process Camera Frame</b><span style={{ color: 'var(--text-muted)', fontSize: 11 }}>ANPR pipeline</span></div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="btn-primary" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> Select image
            <input type="file" accept="image/*" onChange={handleFileChange} hidden />
          </label>
          {selectedFile && <span style={{ fontSize: 12 }}>{selectedFile.name}</span>}
          <button className="btn-primary" onClick={handleProcess} disabled={!selectedFile || processing}>
            {processing ? <><Loader2 size={15} className="spin" /> Processing...</> : 'Run ANPR'}
          </button>
          {error && <span style={{ color: '#DC2626', fontSize: 12 }}>{error}</span>}
        </div>
        {previewUrl && (
          <div style={{ marginTop: 12 }}>
            <img src={previewUrl} alt="Selected camera frame" style={{ maxWidth: 360, maxHeight: 180, borderRadius: 6 }} />
            {result && <div style={{ marginTop: 8, fontSize: 12 }}>Detected vehicles: <b>{result.count}</b></div>}
          </div>
        )}
      </div>
>>>>>>> Stashed changes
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