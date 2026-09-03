import React from 'react';
import { FileText, Download, ShieldCheck, Terminal, Cpu } from 'lucide-react';
import { playCyberBeep } from '../utils/cyberAudio';

export default function ReportsView() {
  const reports = [
    { name: 'SURVEILLANCE_DAILY_DIGEST_AHMEDABAD.CSV', type: 'TRAFFIC DENSITY / FLOW', size: '2.4 MB', date: 'TODAY 11:30' },
    { name: 'ANPR_INTERCEPT_INCIDENTS_EXPORT.JSON', type: 'PLATE DETECTIONS & CROPS', size: '8.1 MB', date: 'TODAY 10:15' },
    { name: 'BOT_SORT_TRAJECTORY_CHRONOLOGY.BIN', type: 'MULTI-CAMERA TRACKING', size: '14.2 MB', date: 'YESTERDAY' },
    { name: 'CRITICAL_BLACKLIST_ALERT_AUDIT.PDF', type: 'LAW ENFORCEMENT DOSSIER', size: '1.1 MB', date: '01 SEP 2026' }
  ];

  const handleDownload = (name) => {
    playCyberBeep(1200, 'sine', 0.08);
    alert(`[CTOS INTELLIGENCE] Decrypting and generating export package: ${name}`);
  };

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <div>
          <h2>SURVEILLANCE INTEL & AUDIT LOG ARCHIVES</h2>
          <p className="cyber-mono" style={{ color: 'var(--text-secondary)', fontSize: '11px', marginTop: '4px' }}>
            ENCRYPTED TELEMETRY LOGS • HISTORICAL ANPR INTERCEPTS • FORENSIC INCIDENT EXPORTS
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 }}>
        <div className="card">
          <div className="card-header">
            <h3 className="cyber-mono">DECRYPTABLE INTELLIGENCE DOSSIERS</h3>
            <span className="cyber-mono" style={{ fontSize: '10px', color: 'var(--cyber-green)' }}>AES-256 SIGNED</span>
          </div>

          <table className="data-table">
            <thead>
              <tr>
                <th>REPORT IDENTIFIER</th>
                <th>DOSSIER CLASSIFICATION</th>
                <th>SIZE</th>
                <th>TIMESTAMP</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((rep, idx) => (
                <tr key={idx}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FileText size={15} style={{ color: 'var(--cyber-cyan)' }} />
                      <span className="cyber-mono" style={{ fontWeight: 700, color: '#ffffff' }}>{rep.name}</span>
                    </div>
                  </td>
                  <td><span className="tag-status">{rep.type}</span></td>
                  <td><span className="cyber-mono" style={{ color: 'var(--text-muted)' }}>{rep.size}</span></td>
                  <td><span className="cyber-mono" style={{ color: 'var(--text-secondary)' }}>{rep.date}</span></td>
                  <td>
                    <button 
                      className="btn-primary" 
                      style={{ padding: '4px 10px', fontSize: '10px' }}
                      onClick={() => handleDownload(rep.name)}
                    >
                      <Download size={11} style={{ marginRight: 4 }} /> EXPORT
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="cyber-mono">AUDIT INTEGRITY</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="meta-row"><span>CRYPTOGRAPHIC HASH</span> <b style={{ color: 'var(--cyber-cyan)' }}>SHA-256 VERIFIED</b></div>
            <div className="meta-row"><span>DATABASE LOG INGEST</span> <b>MONGODB ATLAS</b></div>
            <div className="meta-row"><span>NEURAL AUDITOR</span> <b>YOLOv8x FORENSICS</b></div>
            <div className="meta-row"><span>TAMPER PROTECTION</span> <b style={{ color: 'var(--cyber-green)' }}>ENABLED // ACTIVE</b></div>

            <div style={{
              marginTop: 10,
              padding: 12,
              background: 'rgba(3, 7, 18, 0.9)',
              borderRadius: 4,
              border: '1px solid var(--border-subtle)',
              fontFamily: 'var(--font-mono)',
              fontSize: '10px',
              color: 'var(--text-secondary)',
              lineHeight: 1.5
            }}>
              [SYS] Automatic forensic snapshots are scheduled every 24 hours. Optical recognition records are cryptographically timestamped before ingestion.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
