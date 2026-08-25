import React, { useState, useEffect } from 'react';
import { mockData } from '../data/mockData';
import { fetchAlerts } from '../services/api';

export default function AlertsView() {
  const [filter, setFilter] = useState('ALL');
  const [alertsList, setAlertsList] = useState(mockData.alerts);

  useEffect(() => {
    fetchAlerts(filter).then((data) => {
      if (data) setAlertsList(data);
    });
  }, [filter]);

  const filteredAlerts = filter === 'ALL' 
    ? alertsList 
    : alertsList.filter(a => a.severity.toLowerCase() === filter.toLowerCase());

  return (
    <section className="content-body">
      <div className="section-top-bar">
        <h2>System Alerts</h2>
        <select className="custom-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="ALL">All Severity</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
        </select>
      </div>
      <div className="card">
        <table className="data-table">
          <thead><tr><th>Time</th><th>Type</th><th>License Plate</th><th>Location</th><th>Camera</th><th>Severity</th></tr></thead>
          <tbody>
            {filteredAlerts.map(a => (
              <tr key={a.id}>
                <td>{a.time}</td><td>{a.type}</td><td><b>{a.plate}</b></td><td>{a.location}</td><td>{a.camera}</td>
                <td><span className={`alert-badge ${a.severity === 'Critical' ? 'red' : 'orange'}`}>{a.severity}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}