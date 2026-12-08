# SlotForge

SlotForge is a straightforward machine booking platform designed for fablabs and makerspaces. It lets users reserve time on specific machines, while admins can manage resources and approve requests.

The system uses a PostgreSQL `EXCLUDE` constraint to guarantee at the database level that a resource cannot be double-booked.

## Tech Stack
- **API**: Node.js, Express
- **DB**: PostgreSQL (requires `btree_gist` extension)
- **UI**: React, Vite
- **Deployment**: Docker-ready

## Local Development

### 1. Database
Make sure you have a local Postgres instance running. You'll need to create a database for the project:
```bash
createdb slotforge
```

### 2. Backend
Navigate to the backend directory and set up the environment:
```bash
cd backend
npm install

# Run database migrations
npm run migrate up

# Populate the DB with test data (admin@slotforge.com / admin123)
npm run seed

# Start the API on localhost:5000
npm run dev
```

### 3. Frontend
In a new terminal, spin up the Vite dev server:
```bash
cd frontend
npm install
npm run dev
```

## Running with Docker
If you prefer containers, just use compose from the project root:
```bash
docker-compose up --build
```
*Note: You still need to run migrations (`npm run migrate up`) on the backend container when doing this the first time.*
