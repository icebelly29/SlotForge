/* eslint-disable camelcase */

exports.shorthands = undefined;

exports.up = (pgm) => {
  pgm.createExtension('btree_gist', { ifNotExists: true });
  pgm.createExtension('uuid-ossp', { ifNotExists: true });

  pgm.createTable('users', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('uuid_generate_v4()') },
    name: { type: 'varchar(255)', notNull: true },
    email: { type: 'varchar(255)', notNull: true, unique: true },
    password_hash: { type: 'varchar(255)', notNull: true },
    role: { type: 'varchar(50)', default: 'user' },
    created_at: { type: 'timestamptz', default: pgm.func('current_timestamp') },
  });

  pgm.createTable('resources', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('uuid_generate_v4()') },
    name: { type: 'varchar(255)', notNull: true },
    type: { type: 'varchar(255)', notNull: true },
    location: { type: 'varchar(255)', notNull: true },
    requires_training: { type: 'boolean', default: false },
    status: { type: 'varchar(50)', default: 'active' },
    created_at: { type: 'timestamptz', default: pgm.func('current_timestamp') },
  });

  pgm.createTable('bookings', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('uuid_generate_v4()') },
    user_id: { type: 'uuid', references: '"users"', notNull: true, onDelete: 'CASCADE' },
    resource_id: { type: 'uuid', references: '"resources"', notNull: true, onDelete: 'CASCADE' },
    start_time: { type: 'timestamptz', notNull: true },
    end_time: { type: 'timestamptz', notNull: true },
    status: { type: 'varchar(50)', default: 'pending' },
    created_at: { type: 'timestamptz', default: pgm.func('current_timestamp') },
  });

  // Check constraint for valid time range
  pgm.addConstraint('bookings', 'check_time_order', 'CHECK (start_time < end_time)');

  // Exclusion constraint to prevent overlapping bookings on the same resource
  // ONLY for bookings that are 'pending' or 'confirmed'
  pgm.sql(`
    ALTER TABLE bookings 
    ADD CONSTRAINT prevent_double_booking 
    EXCLUDE USING gist (
      resource_id WITH =, 
      tstzrange(start_time, end_time) WITH &&
    ) 
    WHERE (status IN ('pending', 'confirmed'));
  `);
};

exports.down = (pgm) => {
  pgm.dropTable('bookings');
  pgm.dropTable('resources');
  pgm.dropTable('users');
  pgm.dropExtension('uuid-ossp');
  pgm.dropExtension('btree_gist');
};
