import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, Plus, RefreshCw, AlertTriangle, CheckCircle, 
  Clock, MapPin, Trash2, Edit3, Shield, Power, Eye, X, Calendar, Route
} from 'lucide-react';
import MapView from '../components/MapView';
import { 
  fetchVIPMovements, fetchVIPStats, createVIPMovement, 
  updateVIPMovement, deleteVIPMovement 
} from '../services/api';

export default function VIPMovementManagementView() {
  const [movements, setMovements] = useState([]);
  const [stats, setStats] = useState(null);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedMapVIP, setSelectedMapVIP] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);

  // Form State for Create/Edit
  const [formData, setFormData] = useState({
    name: '',
    vipName: '',
    startLocation: 'Ahmedabad Airport',
    startCoordsLat: 23.0734,
    startCoordsLng: 72.6266,
    destination: 'Raj Bhavan / Gandhinagar',
    destCoordsLat: 23.2156,
    destCoordsLng: 72.6369,
    affectedRoads: 'Airport Road, Indira Bridge, Koba Circle, Gandhinagar Highway',
    status: 'Scheduled',
    priority: 'High',
    startDate: new Date().toISOString().split('T')[0],
    startTime: '10:00',
    endDate: new Date().toISOString().split('T')[0],
    endTime: '12:00',
    emergencyCorridorAllowed: false,
    notes: '',
  });

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [movementsData, statsData] = await Promise.all([
        fetchVIPMovements(activeFilter),
        fetchVIPStats(),
      ]);
      setMovements(movementsData || []);
      setStats(statsData);
    } catch (err) {
      console.error('Error loading VIP data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 12000); // Poll for dynamic updates
    return () => clearInterval(interval);
  }, [activeFilter]);

  const handleOpenCreateModal = () => {
    setEditingItem(null);
    const now = new Date();
    const twoHoursLater = new Date(now.getTime() + 2 * 60 * 60 * 1000);

    setFormData({
      name: '',
      vipName: '',
      startLocation: 'Ahmedabad Airport',
      startCoordsLat: 23.0734,
      startCoordsLng: 72.6266,
      destination: 'Gandhinagar Government Complex',
      destCoordsLat: 23.2156,
      destCoordsLng: 72.6369,
      affectedRoads: 'Airport Road, Indira Bridge, Gandhinagar Highway',
      status: 'Scheduled',
      priority: 'High',
      startDate: now.toISOString().split('T')[0],
      startTime: now.toTimeString().slice(0, 5),
      endDate: twoHoursLater.toISOString().split('T')[0],
      endTime: twoHoursLater.toTimeString().slice(0, 5),
      emergencyCorridorAllowed: false,
      notes: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item) => {
    setEditingItem(item);
    const startD = new Date(item.startDateTime);
    const endD = new Date(item.endDateTime);

    setFormData({
      name: item.name,
      vipName: item.vipName,
      startLocation: item.startLocation,
      startCoordsLat: item.startCoords ? item.startCoords[0] : 23.0734,
      startCoordsLng: item.startCoords ? item.startCoords[1] : 72.6266,
      destination: item.destination,
      destCoordsLat: item.destCoords ? item.destCoords[0] : 23.2156,
      destCoordsLng: item.destCoords ? item.destCoords[1] : 72.6369,
      affectedRoads: Array.isArray(item.affectedRoads) ? item.affectedRoads.join(', ') : (item.affectedRoads || ''),
      status: item.status,
      priority: item.priority,
      startDate: startD.toISOString().split('T')[0],
      startTime: startD.toTimeString().slice(0, 5),
      endDate: endD.toISOString().split('T')[0],
      endTime: endD.toTimeString().slice(0, 5),
      emergencyCorridorAllowed: !!item.emergencyCorridorAllowed,
      notes: item.notes || '',
    });
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.vipName || !formData.startLocation || !formData.destination) {
      alert('Please fill all required fields (Movement Name, VIP Name, Start, and Destination).');
      return;
    }

    const startDateTime = new Date(`${formData.startDate}T${formData.startTime}:00`).toISOString();
    const endDateTime = new Date(`${formData.endDate}T${formData.endTime}:00`).toISOString();

    if (new Date(endDateTime) <= new Date(startDateTime)) {
      alert('End date/time must be after the start date/time.');
      return;
    }

    // Generate corridor waypoints between start and destination
    const startCoord = [Number(formData.startCoordsLat), Number(formData.startCoordsLng)];
    const destCoord = [Number(formData.destCoordsLat), Number(formData.destCoordsLng)];
    const midCoord1 = [
      startCoord[0] + (destCoord[0] - startCoord[0]) * 0.33 + 0.005,
      startCoord[1] + (destCoord[1] - startCoord[1]) * 0.33 - 0.004,
    ];
    const midCoord2 = [
      startCoord[0] + (destCoord[0] - startCoord[0]) * 0.66 - 0.003,
      startCoord[1] + (destCoord[1] - startCoord[1]) * 0.66 + 0.006,
    ];
    const routeCoords = [startCoord, midCoord1, midCoord2, destCoord];

    const payload = {
      name: formData.name,
      vipName: formData.vipName,
      startLocation: formData.startLocation,
      startCoords: startCoord,
      destination: formData.destination,
      destCoords: destCoord,
      affectedRoads: formData.affectedRoads.split(',').map((r) => r.trim()).filter(Boolean),
      routeCoords,
      corridorRadiusMeters: 350,
      startDateTime,
      endDateTime,
      status: formData.status,
      priority: formData.priority,
      emergencyCorridorAllowed: formData.emergencyCorridorAllowed,
      notes: formData.notes,
    };

    try {
      if (editingItem) {
        await updateVIPMovement(editingItem.id || editingItem._id, payload);
        showMessage('VIP Movement updated successfully.');
      } else {
        await createVIPMovement(payload);
        showMessage('New VIP Movement created and scheduled.');
      }
      setIsModalOpen(false);
      loadData();
    } catch (err) {
      alert(err.message || 'Failed to save VIP Movement.');
    }
  };

  const handleToggleStatus = async (item, newStatus) => {
    try {
      await updateVIPMovement(item.id || item._id, { status: newStatus });
      showMessage(`Movement status updated to "${newStatus}".`);
      loadData();
    } catch (err) {
      alert(err.message || 'Status update failed.');
    }
  };

  const handleDelete = async (item) => {
    if (window.confirm(`Are you sure you want to delete VIP movement "${item.name}"?`)) {
      try {
        await deleteVIPMovement(item.id || item._id);
        showMessage('VIP Movement deleted.');
        loadData();
      } catch (err) {
        alert(err.message || 'Delete failed.');
      }
    }
  };

  const showMessage = (msg) => {
    setActionMessage(msg);
    setTimeout(() => setActionMessage(null), 4000);
  };

  const activeMovements = movements.filter((m) => m.status === 'Active');

  return (
    <main className="content-body">
      {/* Header & Controls */}
      <div className="overview-header" style={{ marginBottom: 20 }}>
        <div>
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldAlert color="var(--brand-rose)" size={24} />
            VIP Movement Management
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Security corridor control, dignitary convoy tracking & emergency ambulance bypass coordination
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-secondary" onClick={loadData} title="Refresh data">
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
          <button className="btn-primary" onClick={handleOpenCreateModal}>
            <Plus size={16} />
            <span>Create VIP Movement</span>
          </button>
        </div>
      </div>

      {actionMessage && (
        <div className="alert-banner success" style={{ marginBottom: 16 }}>
          <CheckCircle size={18} />
          <span>{actionMessage}</span>
        </div>
      )}

      {/* KPI Stats Cards */}
      <div className="kpi-grid" style={{ marginBottom: 20 }}>
        <div className="card kpi-card">
          <div className="kpi-icon" style={{ background: 'rgba(225, 29, 72, 0.15)', color: '#E11D48' }}>
            <ShieldAlert size={20} />
          </div>
          <div className="kpi-value">{stats?.activeCount ?? activeMovements.length}</div>
          <div className="kpi-label">Active VIP Movements</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-icon" style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#6366F1' }}>
            <Clock size={20} />
          </div>
          <div className="kpi-value">{stats?.scheduledCount ?? movements.filter(m => m.status === 'Scheduled').length}</div>
          <div className="kpi-label">Scheduled Convoys</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-icon" style={{ background: 'rgba(217, 119, 6, 0.15)', color: '#D97706' }}>
            <Route size={20} />
          </div>
          <div className="kpi-value">{stats?.affectedRoadsCount ?? 4}</div>
          <div className="kpi-label">Affected Road Corridors</div>
        </div>

        <div className="card kpi-card">
          <div className="kpi-icon" style={{ background: 'rgba(13, 148, 136, 0.15)', color: '#0D9488' }}>
            <AlertTriangle size={20} />
          </div>
          <div className="kpi-value">{stats?.ambulanceWarningsCount ?? (activeMovements.length > 0 ? 3 : 0)}</div>
          <div className="kpi-label">Ambulance Warnings Active</div>
        </div>
      </div>

      {/* Main Grid: Left Table & Right Map Preview */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 20 }}>
        {/* VIP Movements Table */}
        <div className="card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              {['ALL', 'Active', 'Scheduled', 'Completed', 'Cancelled'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveFilter(tab)}
                  className={`btn-tab ${activeFilter.toLowerCase() === tab.toLowerCase() ? 'active' : ''}`}
                  style={{
                    padding: '6px 12px',
                    fontSize: 12,
                    borderRadius: 6,
                    border: 'none',
                    background: activeFilter.toLowerCase() === tab.toLowerCase() ? 'var(--brand-rose)' : 'rgba(255,255,255,0.05)',
                    color: '#FFF',
                    cursor: 'pointer'
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Total: {movements.length}
            </span>
          </div>

          {isLoading ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              Loading VIP Movements...
            </div>
          ) : movements.length === 0 ? (
            <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>
              <ShieldAlert size={36} style={{ opacity: 0.3, marginBottom: 8 }} />
              <div>No VIP movements found for filter "{activeFilter}".</div>
            </div>
          ) : (
            <div className="vip-movements-list" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {movements.map((item) => (
                <div 
                  key={item.id || item._id} 
                  className="vip-card"
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: item.status === 'Active' ? '1px solid rgba(225, 29, 72, 0.5)' : '1px solid rgba(255, 255, 255, 0.08)',
                    boxShadow: item.status === 'Active' ? '0 0 15px rgba(225, 29, 72, 0.15)' : 'none',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, color: '#F1F5F9', display: 'flex', alignItems: 'center', gap: 8 }}>
                        {item.name}
                        <span className={`status-tag ${item.status.toLowerCase()}`}>
                          {item.status === 'Active' && <span className="pulse-dot"></span>}
                          {item.status}
                        </span>
                        <span className={`priority-tag ${item.priority.toLowerCase()}`}>
                          {item.priority}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                        VIP / Event: <b style={{ color: '#CBD5E1' }}>{item.vipName}</b>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 6 }}>
                      {item.status === 'Scheduled' && (
                        <button
                          className="btn-action activate"
                          onClick={() => handleToggleStatus(item, 'Active')}
                          title="Activate VIP Security Corridor Now"
                        >
                          <Power size={13} /> Activate
                        </button>
                      )}
                      {item.status === 'Active' && (
                        <button
                          className="btn-action complete"
                          onClick={() => handleToggleStatus(item, 'Completed')}
                          title="Deactivate / Mark Completed"
                        >
                          <CheckCircle size={13} /> Complete
                        </button>
                      )}
                      <button
                        className="btn-icon"
                        onClick={() => handleOpenEditModal(item)}
                        title="Edit VIP Movement"
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        className="btn-icon delete"
                        onClick={() => handleDelete(item)}
                        title="Delete VIP Movement"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12, marginTop: 10, color: '#94A3B8' }}>
                    <div>
                      <MapPin size={13} style={{ display: 'inline', marginRight: 4, color: '#38BDF8' }} />
                      <b>Route:</b> {item.startLocation} ➔ {item.destination}
                    </div>
                    <div>
                      <Clock size={13} style={{ display: 'inline', marginRight: 4, color: '#F59E0B' }} />
                      <b>Time:</b> {new Date(item.startDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} – {new Date(item.endDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>

                  {item.affectedRoads && item.affectedRoads.length > 0 && (
                    <div style={{ marginTop: 8, fontSize: 11, color: '#E2E8F0' }}>
                      <span style={{ color: '#E11D48', fontWeight: 600 }}>Affected Roads: </span>
                      {item.affectedRoads.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Real-time Map Preview */}
        <div className="card map-container" style={{ padding: 14, minHeight: 480 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Shield size={16} color="#E11D48" />
              Active VIP Security Corridors Map
            </h3>
            <span style={{ fontSize: 11, color: '#94A3B8' }}>
              {activeMovements.length} Corridor(s) Active
            </span>
          </div>

          <div style={{ height: 'calc(100% - 40px)', minHeight: 400, borderRadius: 8, overflow: 'hidden' }}>
            <MapView 
              height="100%" 
              vipRoutes={movements.filter(m => m.status === 'Active' || m.status === 'Scheduled')}
            />
          </div>
        </div>
      </div>

      {/* Create / Edit VIP Movement Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: 580 }}>
            <div className="modal-header">
              <h3>{editingItem ? 'Edit VIP Movement' : 'Create New VIP Movement'}</h3>
              <button className="btn-close" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 14 }}>
              <div>
                <label className="form-label">VIP Movement / Convoy Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. State Dignitary Convoy — Airport to Raj Bhavan"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">VIP / Dignitary / Event Name *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Prime Minister Escort"
                    value={formData.vipName}
                    onChange={(e) => setFormData({ ...formData, vipName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Priority / Severity *</label>
                  <select
                    className="form-input"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">Starting Location *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Ahmedabad Airport"
                    value={formData.startLocation}
                    onChange={(e) => setFormData({ ...formData, startLocation: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Destination *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Gandhinagar Raj Bhavan"
                    value={formData.destination}
                    onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="form-label">Affected Roads / Corridors (comma separated)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Airport Road, Indira Bridge, Koba Circle, SG Highway"
                  value={formData.affectedRoads}
                  onChange={(e) => setFormData({ ...formData, affectedRoads: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">Start Date & Time *</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="date"
                      className="form-input"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      required
                    />
                    <input
                      type="time"
                      className="form-input"
                      value={formData.startTime}
                      onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="form-label">Expected End Date & Time *</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="date"
                      className="form-input"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      required
                    />
                    <input
                      type="time"
                      className="form-input"
                      value={formData.endTime}
                      onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="form-label">Initial Status</label>
                  <select
                    className="form-input"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Active">Active (Now)</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 22 }}>
                  <input
                    type="checkbox"
                    id="emergCheck"
                    checked={formData.emergencyCorridorAllowed}
                    onChange={(e) => setFormData({ ...formData, emergencyCorridorAllowed: e.target.checked })}
                  />
                  <label htmlFor="emergCheck" style={{ fontSize: 12, color: '#E2E8F0', cursor: 'pointer' }}>
                    Allow Emergency Green Corridor
                  </label>
                </div>
              </div>

              <div>
                <label className="form-label">Description / Security Notes</label>
                <textarea
                  className="form-input"
                  rows={2}
                  placeholder="Security protocols, police escort details, or bypass instructions..."
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 10 }}>
                <button type="button" className="btn-secondary" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ background: 'var(--brand-rose)' }}>
                  {editingItem ? 'Update Movement' : 'Save & Schedule Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
