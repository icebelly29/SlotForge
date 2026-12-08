import request from 'supertest';
import express from 'express';
import bookingRoutes from '../src/routes/bookings';
import { pool } from '../src/db';
import { errorHandler } from '../src/middleware/error';

// We'll mock the auth middleware so we can test the endpoints without dealing with JWTs in tests
jest.mock('../src/middleware/auth', () => ({
  authenticate: (req: any, res: any, next: any) => {
    req.user = { id: req.headers['x-user-id'] || '00000000-0000-0000-0000-000000000000', role: 'user' };
    next();
  },
  requireAdmin: (req: any, res: any, next: any) => next()
}));

const app = express();
app.use(express.json());
app.use('/bookings', bookingRoutes);
app.use(errorHandler);

describe('Booking Concurrency Tests', () => {
  let userId1: string;
  let userId2: string;
  let resourceId: string;

  beforeAll(async () => {
    // Setup users and resource
    const u1 = await pool.query("INSERT INTO users (name, email, password_hash) VALUES ('User 1', 'u1@test.com', 'hash') RETURNING id");
    userId1 = u1.rows[0].id;
    
    const u2 = await pool.query("INSERT INTO users (name, email, password_hash) VALUES ('User 2', 'u2@test.com', 'hash') RETURNING id");
    userId2 = u2.rows[0].id;

    const r = await pool.query("INSERT INTO resources (name, type, location) VALUES ('Test Resource', 'Type', 'Loc') RETURNING id");
    resourceId = r.rows[0].id;
  });

  afterAll(async () => {
    // Cleanup
    await pool.query('DELETE FROM bookings');
    await pool.query('DELETE FROM resources');
    await pool.query('DELETE FROM users');
    await pool.end();
  });

  afterEach(async () => {
    await pool.query('DELETE FROM bookings');
  });

  it('should prevent double booking using EXCLUDE constraint (race condition test)', async () => {
    const startTime = new Date('2026-10-01T10:00:00Z').toISOString();
    const endTime = new Date('2026-10-01T12:00:00Z').toISOString();

    // Fire two requests concurrently
    const req1 = request(app)
      .post('/bookings')
      .set('x-user-id', userId1)
      .send({ resource_id: resourceId, start_time: startTime, end_time: endTime });
      
    const req2 = request(app)
      .post('/bookings')
      .set('x-user-id', userId2)
      .send({ resource_id: resourceId, start_time: startTime, end_time: endTime });

    const [res1, res2] = await Promise.all([req1, req2]);

    // One should succeed (201) and one should fail with 409 Conflict
    const statusCodes = [res1.status, res2.status];
    expect(statusCodes).toContain(201);
    expect(statusCodes).toContain(409);
    
    // Verify only one booking exists
    const bookings = await pool.query('SELECT * FROM bookings WHERE resource_id = $1', [resourceId]);
    expect(bookings.rows.length).toBe(1);
  });
  
  it('should allow overlapping bookings if the existing one is cancelled', async () => {
    const startTime = new Date('2026-10-01T10:00:00Z').toISOString();
    const endTime = new Date('2026-10-01T12:00:00Z').toISOString();

    // 1. Create first booking
    const res1 = await request(app)
      .post('/bookings')
      .set('x-user-id', userId1)
      .send({ resource_id: resourceId, start_time: startTime, end_time: endTime });
    expect(res1.status).toBe(201);
    
    // 2. Cancel it
    await request(app)
      .delete(`/bookings/${res1.body.id}`)
      .set('x-user-id', userId1);
      
    // 3. Create second booking for the exact same time
    const res2 = await request(app)
      .post('/bookings')
      .set('x-user-id', userId2)
      .send({ resource_id: resourceId, start_time: startTime, end_time: endTime });
      
    // This should succeed because the exclusion constraint has a WHERE status IN ('pending', 'confirmed') clause
    expect(res2.status).toBe(201);
  });
});
