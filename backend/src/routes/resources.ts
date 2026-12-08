import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

const resourceSchema = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  location: z.string().min(1),
  requires_training: z.boolean().optional().default(false),
  status: z.enum(['active', 'maintenance']).optional().default('active'),
});

const patchResourceSchema = resourceSchema.partial();

// Get all resources
router.get('/', async (req, res, next) => {
  try {
    const { type, status } = req.query;
    
    let queryText = 'SELECT * FROM resources WHERE 1=1';
    const params: any[] = [];
    
    if (type) {
      params.push(type);
      queryText += ` AND type = $${params.length}`;
    }
    
    if (status) {
      params.push(status);
      queryText += ` AND status = $${params.length}`;
    }
    
    queryText += ' ORDER BY name ASC';
    
    const result = await query(queryText, params);
    res.json(result.rows);
  } catch (error) {
    next(error);
  }
});

// Create a new resource (admin only)
router.post('/', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const data = resourceSchema.parse(req.body);
    
    const result = await query(
      'INSERT INTO resources (name, type, location, requires_training, status) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [data.name, data.type, data.location, data.requires_training, data.status]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Update a resource (admin only)
router.patch('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const data = patchResourceSchema.parse(req.body);
    const { id } = req.params;
    
    const current = await query('SELECT * FROM resources WHERE id = $1', [id]);
    if (current.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }
    
    const updateData = { ...current.rows[0], ...data };
    
    const result = await query(
      'UPDATE resources SET name = $1, type = $2, location = $3, requires_training = $4, status = $5 WHERE id = $6 RETURNING *',
      [updateData.name, updateData.type, updateData.location, updateData.requires_training, updateData.status, id]
    );
    
    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;
