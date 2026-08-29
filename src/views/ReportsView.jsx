import React from 'react';

export default function ReportsView() {
  return (
    <section className="content-body">
      <h2>Reports</h2>
      <div className="card">
        <div className="card-header"><b>Traffic intelligence reports</b></div>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          Reports are generated from the same analytics and tracking data shown in the dashboard.
          Export scheduling can be connected here when a reporting endpoint is enabled.
        </p>
      </div>
    </section>
  );
}
