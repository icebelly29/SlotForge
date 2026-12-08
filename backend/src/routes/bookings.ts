import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db';
import { authenticate, AuthRequest, requireAdmin } from '../middleware/auth';

const router = Router();

const bookingSchema = z.object({
  resource_id: z.string().uuid(),
  start_time: z.string().datetime(),
  end_time: z.string().datetime(),
});

const statusUpdateSchema = z.object({
  status: z.enum(['confirmed', 'rejected']),
});

// Create a booking
router.post('/', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const data = bookingSchema.parse(req.body);
    const userId = req.user!.id;
    
    // Postgres will throw a 23P01 error if the EXCLUDE constraint is violated
    const result = await query(
      'INSERT INTO bookings (user_id, resource_id, start_time, end_time) VALUES ($1, $2, $3, $4) RETURNING *',
      [userId, data.resource_id, data.start_time, data.end_time]
    );
    
    // Simulate sending email/notification here
    console.log(`[Notification] Booking ${result.rows[0].id} created for user ${userId}`);
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Get user's own bookings
router.get('/me', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const userId = req.user!.id;
    const result = await query(
      `SELECT b.*, r.name as resource_name 
       FROM bookings b 
       JOIN resources r ON b.resource_id = r.id 
       WHERE b.user_id = $1 
       ORDER BY b.start_time DESC`,
      [userId]
    );
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Admin get all bookings (with optional filters)
router.get('/', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { resource_id, date } = req.query;
    
    let queryText = `
      SELECT b.*, u.name as user_name, u.email as user_email, r.name as resource_name 
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN resources r ON b.resource_id = r.id
      WHERE 1=1
    `;
    const params: any[] = [];
    
    if (resource_id) {
      params.push(resource_id);
      queryText += ` AND b.resource_id = $${params.length}`;
    }
    
    if (date) {
      params.push(date);
      // Basic date filter for the start_time (assuming date string like YYYY-MM-DD)
      queryText += ` AND DATE(b.start_time AT TIME ZONE 'UTC') = $${params.length}`;
    }
    
    queryText += ' ORDER BY b.start_time DESC';
    
    const result = await query(queryText, params);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Admin confirm/reject booking
router.patch('/:id/status', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = statusUpdateSchema.parse(req.body);
    
    const result = await query(
      'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *',
      [data.status, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    // Simulate sending email/notification
    console.log(`[Notification] Booking ${id} status changed to ${data.status}`);
    
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// User cancel own booking
router.delete('/:id', authenticate, async (req: AuthRequest, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user!.id;
    
    const current = await query('SELECT * FROM bookings WHERE id = $1', [id]);
    if (current.rows.length === 0) {
      return res.status(404).json({ error: 'Booking not found' });
    }
    
    const booking = current.rows[0];
    if (booking.user_id !== userId) {
      return res.status(403).json({ error: "Forbidden: Cannot cancel another user's booking" });
    }
    
    if (booking.status !== 'pending' && booking.status !== 'confirmed') {
      return res.status(400).json({ error: 'Only pending or confirmed bookings can be cancelled' });
    }
    
    const result = await query(
      'UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *',
      ['cancelled', id]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;
