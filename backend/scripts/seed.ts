import { pool } from '../src/db';
import bcrypt from 'bcrypt';

async function seed() {
  console.log('Starting seed...');
  
  try {
    // 1. Create admin user
    const passwordHash = await bcrypt.hash('admin123', 10);
    const adminRes = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) 
       VALUES ('Admin User', 'admin@slotforge.com', $1, 'admin') 
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [passwordHash]
    );
    
    if (adminRes.rows.length > 0) {
      console.log('Admin user created (admin@slotforge.com / admin123)');
    } else {
      console.log('Admin user already exists');
    }

    // 2. Create normal user
    const userHash = await bcrypt.hash('user123', 10);
    const userRes = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) 
       VALUES ('Test User', 'user@slotforge.com', $1, 'user') 
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [userHash]
    );

    if (userRes.rows.length > 0) {
      console.log('Test user created (user@slotforge.com / user123)');
    }

    // 3. Create some sample resources
    const resources = [
      { name: 'Prusa i3 MK3S+', type: '3D Printer', location: 'Lab A', requires_training: true },
      { name: 'Epilog Laser Mini', type: 'Laser Cutter', location: 'Lab B', requires_training: true },
      { name: 'Soldering Station 1', type: 'Electronics', location: 'Lab C', requires_training: false }
    ];

    for (const r of resources) {
      await pool.query(
        `INSERT INTO resources (name, type, location, requires_training) 
         VALUES ($1, $2, $3, $4)`,
        [r.name, r.type, r.location, r.requires_training]
      );
    }
    console.log('Sample resources seeded');
    
  } catch (error) {
    console.error('Seed error:', error);
  } finally {
    await pool.end();
    console.log('Seed completed');
  }
}

seed();
