import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { format, parseISO } from 'date-fns';
import { Clock, Box, Plus } from 'react-feather';
import { API_URL } from '../config';
import './Dashboard.css';

export default function Dashboard({ user }: { user: any }) {
  const [bookings, setBookings] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [showNewResource, setShowNewResource] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [requiresTraining, setRequiresTraining] = useState(false);
  const [resourceError, setResourceError] = useState('');
  
  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      
      if (user.role === 'admin') {
        const [booksRes, resRes] = await Promise.all([
          axios.get(`${API_URL}/bookings`, { headers }),
          axios.get(`${API_URL}/resources`, { headers })
        ]);
        setBookings(booksRes.data);
        setResources(resRes.data);
      } else {
        const res = await axios.get(`${API_URL}/bookings/me`, { headers });
        setBookings(res.data);
      }
    } catch (error) {
      console.error('Error fetching data', error);
    }
  };

  const cancelBooking = async (id: string) => {
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      await axios.delete(`${API_URL}/bookings/${id}`, { headers });
      fetchData();
    } catch (error) {
      console.error('Error cancelling booking', error);
    }
  };
  
  const updateBookingStatus = async (id: string, status: string) => {
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      await axios.patch(`${API_URL}/bookings/${id}/status`, { status }, { headers });
      fetchData();
    } catch (error) {
      console.error('Error updating status', error);
    }
  };

  const createResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setResourceError('');
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      await axios.post(
        `${API_URL}/resources`,
        {
          name: newName,
          type: newType,
          location: newLocation,
          requires_training: requiresTraining,
        },
        { headers }
      );
      setNewName('');
      setNewType('');
      setNewLocation('');
      setRequiresTraining(false);
      setShowNewResource(false);
      fetchData();
    } catch (error: any) {
      setResourceError(error.response?.data?.error || 'Failed to create resource');
    }
  };

  const getStatusBadge = (status: string) => {
    return <span className={`badge ${status}`}>{status}</span>;
  };

  return (
    <div className="dashboard animate-fade-in">
      <header className="page-header">
        <h1 className="heading-lg">Welcome back, {user.name}</h1>
        <p className="text-muted">Here is an overview of your activity.</p>
      </header>
      
      <div className="dashboard-grid">
        <div className="glass-panel main-panel">
          <div className="panel-header">
            <h2 className="heading-md"><Clock size={20} /> {user.role === 'admin' ? 'Recent Bookings' : 'Your Bookings'}</h2>
          </div>
          <div className="panel-content">
            {bookings.length === 0 ? (
              <p className="text-muted">No bookings found.</p>
            ) : (
              <div className="booking-list">
                {bookings.map(booking => (
                  <div key={booking.id} className="booking-card glass-panel">
                    <div className="booking-info">
                      <h3>{booking.resource_name}</h3>
                      <p className="text-muted">
                        {format(parseISO(booking.start_time), 'PP p')} - {format(parseISO(booking.end_time), 'p')}
                      </p>
                      {user.role === 'admin' && (
                        <p className="text-sm">User: {booking.user_name} ({booking.user_email})</p>
                      )}
                    </div>
                    <div className="booking-actions">
                      {getStatusBadge(booking.status)}
                      
                      {booking.status === 'pending' && user.role === 'admin' && (
                        <div className="admin-actions">
                          <button className="btn btn-primary btn-sm" onClick={() => updateBookingStatus(booking.id, 'confirmed')}>Approve</button>
                          <button className="btn btn-outline btn-sm" onClick={() => updateBookingStatus(booking.id, 'rejected')}>Reject</button>
                        </div>
                      )}
                      
                      {(booking.status === 'pending' || booking.status === 'confirmed') && user.role === 'user' && (
                        <button className="btn btn-outline btn-sm" onClick={() => cancelBooking(booking.id)}>Cancel</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {user.role === 'admin' && (
          <div className="glass-panel side-panel">
            <div className="panel-header">
              <h2 className="heading-md"><Box size={20} /> Resources</h2>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setShowNewResource((prev) => !prev)}
              >
                <Plus size={16} /> {showNewResource ? 'Close' : 'New'}
              </button>
            </div>
            <div className="panel-content">
              {showNewResource && (
                <form onSubmit={createResource} className="glass-panel" style={{ padding: '1rem', marginBottom: '1rem', display: 'grid', gap: '0.75rem' }}>
                  {resourceError && <div className="auth-error">{resourceError}</div>}
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Machine name (e.g. ShopBot PRSalpha)"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Type (e.g. CNC Router)"
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    className="input-field"
                    placeholder="Location (e.g. Heavy Machining Bay)"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    required
                  />
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.9rem' }}>
                    <input
                      type="checkbox"
                      checked={requiresTraining}
                      onChange={(e) => setRequiresTraining(e.target.checked)}
                    />
                    Requires training
                  </label>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Add Resource
                  </button>
                </form>
              )}
              <div className="resource-list">
                {resources.map(resource => (
                  <div key={resource.id} className="resource-item">
                    <div>
                      <h4>{resource.name}</h4>
                      <p className="text-muted text-sm">{resource.type} • {resource.location}</p>
                    </div>
                    {getStatusBadge(resource.status)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
