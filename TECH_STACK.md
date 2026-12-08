# SlotForge Tech Stack

This document lists every technology used in SlotForge and explains why it was chosen.

---

## 1. Database Layer

| Technology | Version / Package | Why It Is Used |
| :--- | :--- | :--- |
| **PostgreSQL** | `postgres:15-alpine` (Docker) / v16 (Local) | Reliable relational database with ACID transactions, `timestamptz` timezone-aware timestamps, and rich indexing. |
| **`btree_gist` extension** | Built-in PostgreSQL extension | Enables combining scalar equality (`resource_id WITH =`) and range overlap (`tstzrange(...) WITH &&`) inside a single GiST exclusion constraint to prevent double bookings. |
| **`uuid-ossp` extension** | Built-in PostgreSQL extension | Generates `uuid_generate_v4()` primary keys for `users`, `resources`, and `bookings` so IDs are non-sequential and safe to expose in URLs. |
| **`node-pg-migrate`** | `^9.0.0` | Tracks and applies SQL schema migrations (`backend/migrations/`) in order, keeping local, Docker, and cloud databases in sync. |

---

## 2. Backend API (`backend/`)

| Technology | Version / Package | Why It Is Used |
| :--- | :--- | :--- |
| **Node.js** | v22 (Docker) / v24 (Local) | Fast JavaScript runtime with a mature ecosystem for REST APIs and non-blocking I/O. |
| **TypeScript** | `^7.0.2` | Adds static type checking across routes, middleware, and request payloads, catching bugs before deployment. |
| **Express** | `^5.2.1` | Lightweight web framework for routing (`/auth`, `/resources`, `/bookings`), middleware composition, and centralized error handling. |
| **`pg`** | `^8.23.0` | Official PostgreSQL client for Node.js, using connection pooling (`Pool`) and parameterized SQL queries (`$1, $2...`) to prevent SQL injection. |
| **Zod** | `^4.6.5` | Runtime schema validation for request bodies (emails, UUIDs, ISO datetimes, status enums), paired with TypeScript type safety. |
| **`bcrypt`** | `^6.0.0` | Industry-standard adaptive password hashing (with salt rounds) so plain-text passwords are never stored. |
| **`jsonwebtoken`** | `^9.0.3` | Issues and verifies signed JWT bearer tokens for stateless user and admin authentication. |
| **`helmet`** | `^8.3.0` | Sets secure HTTP response headers automatically (XSS, clickjacking, MIME-sniffing protection). |
| **`cors`** | `^2.8.6` | Controls Cross-Origin Resource Sharing via `CORS_ORIGIN` so the frontend can safely call the API from another domain. |
| **`morgan`** | `^1.12.1` | HTTP request logger for debugging API traffic during development and operations. |
| **`dotenv`** | `^18.0.1` | Loads environment variables (`DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN`) from `.env` files. |
| **`tsx`** | Dev dependency | Runs and watches TypeScript files directly (`tsx watch src/index.ts`, `tsx scripts/seed.ts`) with modern TypeScript support. |
| **Jest & Supertest** | `^30.5.2` / `^7.2.2` | Automated integration testing framework used in `backend/tests/booking-concurrency.test.ts` to verify concurrent booking behavior. |

---

## 3. Frontend UI (`frontend/`)

| Technology | Version / Package | Why It Is Used |
| :--- | :--- | :--- |
| **React** | `^19.2.8` | Component-based UI library for building interactive views (Auth, Dashboard, Bookings) with predictable state updates. |
| **Vite** | `^8.3.0` | Fast development server with Hot Module Replacement (HMR) and an optimized production bundler (`vite build`). |
| **TypeScript** | `~6.0.2` | Enforces type safety across React components and catches unused imports or prop mismatches at build time. |
| **React Router (`react-router-dom`)** | `^7.18.4` | Handles client-side routing (`/auth`, `/`, `/bookings`) and redirects unauthenticated users to login. |
| **Axios** | `^1.20.0` | Promise-based HTTP client for calling the backend API with JSON payloads and `Authorization: Bearer` headers. |
| **`date-fns` & `date-fns-tz`** | `^4.4.0` / `^3.2.0` | Lightweight date formatting (`PP p`) and ISO parsing for displaying booking start/end times cleanly. |
| **`react-feather`** | `^2.0.10` | Clean, minimal SVG icon set (`Clock`, `Box`, `Calendar`, `LogIn`, `LogOut`, `Plus`) with small bundle size. |
| **Oxlint** | `^1.81.0` | Fast linter for catching code quality issues in the frontend. |

---

## 4. Deployment & Infrastructure

| Technology | Config File | Why It Is Used |
| :--- | :--- | :--- |
| **Docker & Docker Compose** | `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile` | Packages PostgreSQL, the Express API, and the Nginx frontend into reproducible containers for one-command self-hosting. |
| **Nginx** | `frontend/nginx.conf` | Serves the compiled static React `dist/` files efficiently, handles SPA fallback (`try_files ... /index.html`), and proxies `/api/` requests to the backend container. |
