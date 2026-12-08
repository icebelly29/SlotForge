import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { format } from 'date-fns';
import { Calendar as CalendarIcon, CheckCircle } from 'react-feather';
import { API_URL } from '../config';
import './Bookings.css';

export default function Bookings() {
  const [resources, setResources] = useState<any[]>([]);
  const [selectedResource, setSelectedResource] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('12:00');
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    fetchResources();
  }, []);

  const fetchResources = async () => {
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      const res = await axios.get(`${API_URL}/resources`, { headers });
      setResources(res.data);
      if (res.data.length > 0) {
        setSelectedResource(res.data[0].id);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage({ text: '', type: '' });
    
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
      
      const startDateTime = new Date(`${date}T${startTime}:00`).toISOString();
      const endDateTime = new Date(`${date}T${endTime}:00`).toISOString();
      
      await axios.post(`${API_URL}/bookings`, {
        resource_id: selectedResource,
        start_time: startDateTime,
        end_time: endDateTime
      }, { headers });
      
      setMessage({ text: 'Booking request submitted successfully!', type: 'success' });
    } catch (error: any) {
      setMessage({ 
        text: error.response?.data?.error || 'Failed to submit booking', 
        type: 'error' 
      });
    }
  };

  return (
    <div className="bookings-page animate-fade-in">
      <header className="page-header">
        <h1 className="heading-lg">Book a Resource</h1>
        <p className="text-muted">Select a machine and time to submit a request.</p>
      </header>

      <div className="booking-layout">
        <div className="glass-panel booking-form-panel">
          <form onSubmit={handleBooking} className="booking-form">
            {message.text && (
              <div className={`message-banner ${message.type}`}>
                {message.type === 'success' && <CheckCircle size={18} />}
                {message.text}
              </div>
            )}
            
            <div className="form-group">
              <label>Select Resource</label>
              <select 
                className="input-field"
                value={selectedResource}
                onChange={e => setSelectedResource(e.target.value)}
                required
              >
                {resources.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.type}) {r.status === 'maintenance' ? '- MAINTENANCE' : ''}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="form-group">
              <label>Date</label>
              <input 
                type="date" 
                className="input-field" 
                value={date}
                min={format(new Date(), 'yyyy-MM-dd')}
                onChange={e => setDate(e.target.value)}
                required
              />
            </div>
            
            <div className="time-group">
              <div className="form-group">
                <label>Start Time</label>
                <input 
                  type="time" 
                  className="input-field" 
                  value={startTime}
                  onChange={e => setStartTime(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>End Time</label>
                <input 
                  type="time" 
                  className="input-field" 
                  value={endTime}
                  onChange={e => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>
            
            <button type="submit" className="btn btn-primary submit-btn">
              <CalendarIcon size={18} /> Request Booking
            </button>
          </form>
        </div>
        
        <div className="glass-panel tips-panel">
          <h2 className="heading-md">Booking Guidelines</h2>
          <ul className="guidelines-list">
            <li><strong>Double Bookings:</strong> Our system prevents overlapping bookings on the same resource. If your requested time conflicts, you will receive an error.</li>
            <li><strong>Approval:</strong> Some resources require admin approval. Your booking will appear as "Pending" until confirmed.</li>
            <li><strong>Training:</strong> Ensure you have the required training before booking specialized equipment.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
